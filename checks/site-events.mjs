// Isolated regression coverage for the first-party event route and the
// server writers (backend/site-events.mjs). Everything replays against
// in-memory storage on the hosted-version origin; the process never opens a
// network connection, so no preview or production host is ever contacted.
// Run: node checks/site-events.mjs
import { handleApi } from "../backend/site-api.mjs";
import { handleSiteEvents, recordServerEvent } from "../backend/site-events.mjs";

const ORIGIN = "https://prj-5d2e6c43-473-subtitle-safe-a.shipsite-preview.dev";
const ROUTE = ORIGIN + "/api/_site/events";
const TRUSTED_VERSION = "ver_check0001";
const TRUSTED_COMMIT = "38c5adb7dc39dcb9e95a3914097893da4ffa2e29";

// Any fetch attempt fails loudly instead of reaching a real host.
globalThis.fetch = async () => {
  throw new Error("outbound traffic disabled in checks/site-events.mjs");
};

// The D1 subset the event writer uses, over a throwaway in-memory table.
function isolatedD1(legacy = false) {
  const state = {
    table: legacy ? {
      columns: [
        { name: "id", type: "INTEGER", pk: 1 },
        { name: "name", type: "TEXT", pk: 0 },
        { name: "path", type: "TEXT", pk: 0 },
        { name: "props", type: "TEXT", pk: 0 },
        { name: "created_at", type: "INTEGER", pk: 0 },
      ],
      rows: [],
    } : null,
    auto: 0,
  };
  const ids = new Set();
  const column = (name) => state.table?.columns.find((c) => c.name === name);
  return {
    rows: () => (state.table ? state.table.rows : []),
    columns: () => (state.table ? state.table.columns.map((c) => c.name) : []),
    prepare(sql) {
      const s = sql.replace(/\s+/g, " ").trim();
      let params = [];
      const apply = () => {
        if (s.startsWith("PRAGMA table_info")) {
          return { results: state.table ? state.table.columns.map((c) => ({ ...c })) : [] };
        }
        if (s.startsWith("CREATE TABLE IF NOT EXISTS shipsite_events")) {
          if (!state.table) {
            state.table = {
              columns: [
                { name: "id", type: "TEXT", pk: 1 },
                { name: "name", type: "TEXT", pk: 0 },
                { name: "path", type: "TEXT", pk: 0 },
                { name: "props", type: "TEXT", pk: 0 },
                { name: "occurred_at", type: "TEXT", pk: 0 },
                { name: "sid", type: "TEXT", pk: 0 },
              ],
              rows: [],
            };
          }
          return { meta: { changes: 0 } };
        }
        if (s.startsWith("CREATE INDEX IF NOT EXISTS")) return { meta: { changes: 0 } };
        if (s.startsWith("ALTER TABLE shipsite_events ADD COLUMN")) {
          const name = s.slice("ALTER TABLE shipsite_events ADD COLUMN".length).trim().split(/\s+/)[0];
          if (!column(name)) state.table.columns.push({ name, type: "TEXT", pk: 0 });
          return { meta: { changes: 0 } };
        }
        if (s.startsWith("INSERT OR IGNORE INTO shipsite_events")) {
          if (ids.has(params[0])) return { meta: { changes: 0 } };
          ids.add(params[0]);
          state.table.rows.push({ id: params[0], name: params[1], path: params[2], props: params[3], occurred_at: params[4], sid: params[5] });
          return { meta: { changes: 1 } };
        }
        if (s.startsWith("INSERT INTO shipsite_events")) {
          state.auto += 1;
          state.table.rows.push({ id: state.auto, name: params[0], path: params[1], props: params[2], created_at: params[3], occurred_at: params[4], sid: params[5] });
          return { meta: { changes: 1 } };
        }
        throw new Error("unsupported statement: " + s.slice(0, 60));
      };
      return {
        bind(...bound) { params = bound; return this; },
        run: async () => apply(),
        first: async () => null,
        all: async () => apply(),
      };
    },
  };
}

const results = [];
const post = (body, headers = {}) => new Request(ROUTE, {
  method: "POST",
  headers: { "content-type": "application/json", origin: ORIGIN, ...headers },
  body: JSON.stringify(body),
});
const expect = (ok, message) => { if (!ok) throw new Error(message); };
const propsOf = (row) => JSON.parse(row.props);

async function scenario(name, fn) {
  try {
    const detail = await fn();
    console.log(`SITE_EVENTS ${JSON.stringify({ name, ok: true, detail: String(detail ?? "").slice(0, 140) })}`);
    results.push(true);
  } catch (error) {
    console.log(`SITE_EVENTS ${JSON.stringify({ name, ok: false, detail: String(error?.message || error).slice(0, 140) })}`);
    results.push(false);
  }
}

await scenario("same-origin replay stores exactly one probed page_view with the validated trusted marker", async () => {
  const db = isolatedD1();
  const res = await handleApi(post({
    name: "page_view", path: "/", sid: "",
    props: {
      entrance: true, referrer: "chatgpt.com", site_version_id: "ver_kit0001",
      utm_source: "chatgpt.com", utm_medium: "referral", utm_campaign: "launch",
      utm_content: "bl_deadbeef-123", site_commit_sha: "f".repeat(40),
    },
  }, { "x-shipsite-probe": "1" }), { DB: db });
  expect(res.status === 200, "status " + res.status);
  expect(db.rows().length === 1, "rows " + db.rows().length);
  const row = db.rows()[0];
  expect(/^evt_[0-9a-f]{16}$/.test(row.id), "id " + row.id);
  expect(row.sid === "", "sid stored: " + row.sid);
  const props = propsOf(row);
  expect(props.probe === 1, "probe " + JSON.stringify(props.probe));
  expect(props.site_version_id === "ver_kit0001", "kit marker lost: " + JSON.stringify(props.site_version_id));
  expect(!("site_commit_sha" in props), "browser commit claim survived");
  expect(props.utm_content === "bl_deadbeef-123", "placement code lost");
  expect(!JSON.stringify(props).includes("://"), "raw URL stored");
  return "1 row, probe=1, marker preserved, forged commit dropped";
});

await scenario("a replay without any trusted build marker stores no marker", async () => {
  const db = isolatedD1();
  const res = await handleApi(post({ name: "page_view", path: "/", props: { format: "srt" }, sid: "" }), { DB: db });
  expect(res.status === 200, "status " + res.status);
  const props = propsOf(db.rows()[0]);
  expect(!("site_version_id" in props) && !("site_commit_sha" in props), "marker invented: " + JSON.stringify(props));
  return "no marker, nothing inferred";
});

await scenario("trusted commit fallback on checkout_started replaces forged browser markers", async () => {
  const db = isolatedD1();
  const env = { DB: db, SHIPSITE_DEPLOY_COMMIT: TRUSTED_COMMIT };
  const result = await recordServerEvent(env, {
    name: "checkout_started",
    props: {
      plan_id: "pro", offer_id: "pro-intro", order_id: "ord_digest", provider: "stripe",
      site_version_id: "ver_forged_by_browser", site_commit_sha: "a".repeat(40),
    },
  });
  expect(result.ok, "writer refused: " + JSON.stringify(result));
  expect(db.rows().length === 1, "rows " + db.rows().length);
  const row = db.rows()[0];
  expect(/^evs_[0-9a-f]{16}$/.test(row.id), "server id " + row.id);
  const props = propsOf(row);
  expect(props.site_commit_sha === TRUSTED_COMMIT, "commit not the deployment commit");
  expect(!("site_version_id" in props), "forged version survived");
  return "evs_ id, trusted commit only, forged claims dropped";
});

await scenario("env version marker on a server event beats browser claims; no env means omission", async () => {
  const db = isolatedD1();
  const result = await recordServerEvent({ DB: db, SHIPSITE_EVENT_VERSION: TRUSTED_VERSION }, {
    name: "refund", props: { plan: "pro", amount_usd: 9, site_version_id: "ver_forged", site_commit_sha: "b".repeat(40) },
  });
  expect(result.ok, "writer refused");
  const props = propsOf(db.rows()[0]);
  expect(props.site_version_id === TRUSTED_VERSION, "env marker not used");
  expect(!("site_commit_sha" in props), "forged commit survived");
  const db2 = isolatedD1();
  await recordServerEvent({ DB: db2 }, { name: "purchase", props: { plan: "pro", amount_usd: 9 } });
  const bare = propsOf(db2.rows()[0]);
  expect(!("site_version_id" in bare) && !("site_commit_sha" in bare), "marker invented without env");
  expect(/^evs_[0-9a-f]{16}$/.test(db2.rows()[0].id), "id " + db2.rows()[0].id);
  return "env wins, forged dropped, omitted when unavailable";
});

await scenario("page-sent server-only names are refused with 400 and store nothing", async () => {
  const db = isolatedD1();
  const env = { DB: db, SHIPSITE_EVENT_VERSION: TRUSTED_VERSION };
  for (const name of ["checkout_started", "checkout_completed", "checkout_error", "checkout_expired", "payment_failed", "purchase", "refund", "paid_task"]) {
    const res = await handleApi(post({ name, path: "/", props: { probe: 1 }, sid: "" }), env);
    expect(res.status === 400, name + " answered " + res.status);
  }
  expect(db.rows().length === 0, "rows " + db.rows().length);
  return "8 names refused, 0 rows";
});

await scenario("missing event storage answers failure, not success", async () => {
  const res = await handleApi(post({ name: "page_view", path: "/", props: {}, sid: "" }), { SHIPSITE_EVENT_VERSION: TRUSTED_VERSION });
  expect(res.status === 503, "status " + res.status);
  expect((await res.json()).error === "store_unavailable", "body");
  return "503 store_unavailable";
});

await scenario("unauthorized origin is refused", async () => {
  const db = isolatedD1();
  const res = await handleApi(post({ name: "page_view", path: "/", props: {}, sid: "" }, { origin: "https://evil.example" }), { DB: db });
  expect(res.status === 403, "status " + res.status);
  expect(db.rows().length === 0, "rows stored");
  return "403, 0 rows";
});

await scenario("unsafe campaign props, query strings and identifiers are dropped", async () => {
  const db = isolatedD1();
  const res = await handleApi(post({
    name: "page_view",
    path: "/?utm_source=x&code=abc",
    sid: "not-a-visit-id",
    props: {
      utm_source: "https://evil.example/s?x=1",
      utm_medium: { spoofed: true },
      utm_campaign: "has space",
      utm_content: "not-a-placement",
      url: "https://evil.example/full?query=1",
      attempt_id: "abcdef0123456789",
      ref: "0123456789abcdef",
      landing: "/?utm_source=x",
      format: "srt",
    },
  }), { DB: db });
  expect(res.status === 200, "status " + res.status);
  const row = db.rows()[0];
  const props = propsOf(row);
  expect(!("utm_source" in props) && !("utm_medium" in props) && !("utm_campaign" in props) && !("utm_content" in props), "unvalidated campaign value survived");
  expect(!("url" in props) && !("attempt_id" in props) && !("ref" in props) && !("landing" in props), "URL or identifier survived");
  expect(props.format === "srt", "plain short value dropped");
  expect(row.sid === "", "sid stored: " + row.sid);
  expect(row.path === "/", "query path stored: " + row.path);
  return "only validated short scalars survive, sid empty";
});

await scenario("qa-visit header and browser automation both mark numeric probe", async () => {
  const db = isolatedD1();
  await handleApi(post({ name: "export", path: "/", props: { format: "srt" }, sid: "" }, { "x-shipsite-qa-visit": "qa-1" }), { DB: db });
  const db2 = isolatedD1();
  await handleApi(post({ name: "page_view", path: "/", props: { probe: 1 }, sid: "" }), { DB: db2 });
  expect(propsOf(db.rows()[0]).probe === 1, "header probe " + JSON.stringify(propsOf(db.rows()[0]).probe));
  expect(propsOf(db2.rows()[0]).probe === 1, "browser probe claim");
  return "probe=1 numeric on both";
});

await scenario("older integer-id schema gains sid and occurred_at exactly once and keeps rows", async () => {
  const db = isolatedD1(true);
  const res = await handleApi(post({ name: "page_view", path: "/", props: {}, sid: "" }), { DB: db, SHIPSITE_DEPLOY_COMMIT: TRUSTED_COMMIT });
  expect(res.status === 200, "status " + res.status);
  const row = db.rows()[0];
  expect(typeof row.id === "number", "legacy id replaced");
  expect(Boolean(row.occurred_at) && row.sid === "", "columns misfilled");
  expect(db.columns().includes("sid") && db.columns().includes("occurred_at"), "columns missing");
  expect(db.columns().includes("created_at"), "legacy column dropped");
  return "sid+occurred_at added once, legacy row intact";
});

await scenario("malformed bodies, bad names and helper misuse are refused without storing", async () => {
  const db = isolatedD1();
  const env = { DB: db };
  const raw = (body) => new Request(ROUTE, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body });
  expect((await handleApi(raw("not json"), env)).status === 400, "bad json");
  expect((await handleApi(post({ name: "Bad-Name", path: "/", props: {}, sid: "" }), env)).status === 400, "bad name");
  expect((await handleApi(post({ name: "a", path: "/", props: {}, sid: "" }), env)).status === 400, "short name");
  expect((await recordServerEvent(env, { name: "page_view", props: {} })).ok === false, "server helper took a browser name");
  expect((await handleSiteEvents(new Request(ROUTE, { method: "GET" }), env)).status === 405, "GET answered");
  expect(db.rows().length === 0, "rows " + db.rows().length);
  return "400/405, helper refuses non-server names, 0 rows";
});

const failed = results.filter((ok) => !ok).length;
console.log(`SITE_EVENTS_SUMMARY ${JSON.stringify({ total: results.length, failed })}`);
process.exit(failed ? 1 : 0);
