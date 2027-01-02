// One first-party event writer for this site (owner-accounts.md, "Events").
// POST /api/_site/events and every server writer share this module: one name
// check, one props sanitizer, one marker rule, one storage shape.
//
// Storage is the D1 bound as DB, table shipsite_events, in the measurement
// kit's contract shape (id TEXT PRIMARY KEY, name, path, props, occurred_at,
// sid). This site has no such binding yet — the owner's Cloudflare account is
// at its D1 limit and borrowing another database is forbidden — so the route
// answers 503 store_unavailable instead of a silent ok: rows that cannot be
// read mean unknown, never zero. No binding is invented here; Shipsite
// confirms the authorized production binding at release.
//
// First-party markers come only from the trusted deployment: a validated
// site_version_id from env.SHIPSITE_EVENT_VERSION, or — failing that — the
// deployment's immutable 40-hex lowercase commit from
// env.SHIPSITE_DEPLOY_COMMIT as props.site_commit_sha, or no marker at all.
// Browser version and commit claims are ignored by every writer; nothing is
// inferred from a time, a branch or the request.
//
// checkout_started, checkout_completed, checkout_error, checkout_expired,
// payment_failed, purchase, refund and paid_task are server-only: written by
// the server at the moment they happen (checkout_started only after the
// provider checkout was created, purchase and refund only after
// verification) with an "evs_" id of 16 lowercase hex characters. The page
// route refuses those names with 400 and stores nothing — a payment the page
// reported is no payment.
import siteConfigJson from "../lib/site-config.json" with { type: "json" };

const TABLE = "shipsite_events";
const NAME = /^[a-z][a-z0-9_]{1,39}$/;
const SID = /^[0-9a-f]{16}$/;
const VERSION_ID = /^ver_[a-zA-Z0-9_.-]{1,124}$/;
const COMMIT_SHA = /^[0-9a-f]{40}$/;
const PROP_KEY = /^[a-z][a-z0-9_]{0,39}$/;
const CAMPAIGN_TAG = /^[a-z0-9][a-z0-9_.-]{0,79}$/;
const PLACEMENT = /^bl_[0-9a-f]{8}-[0-9a-f]{3}$/;
const MAX_PROPS = 16;

export const SERVER_ONLY_EVENTS = new Set([
  "checkout_started", "checkout_completed", "checkout_error", "checkout_expired",
  "payment_failed", "purchase", "refund", "paid_task",
]);

// Mirror lib/shipsite-measure-mode.js (runtimePrivacy.analytics): the same
// config the browser kit reads, so the server stores identifiers only for a
// site that measures by session. This site measures "aggregate": no sid, no
// attempt id, no checkout reference, no landing page — nothing that links.
const measurementMode = (() => {
  const policy = siteConfigJson?.runtimePrivacy;
  if (policy?.analytics === "none") return "none";
  if (policy?.analytics === "session" && policy.requiresConsent === true) return "session";
  return "aggregate";
})();

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const hex = (bytes) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");

// The trusted deployment's marker, or nothing. Never a browser claim.
function trustedMarker(env) {
  const version = env?.SHIPSITE_EVENT_VERSION;
  if (typeof version === "string" && VERSION_ID.test(version)) return { site_version_id: version };
  const commit = env?.SHIPSITE_DEPLOY_COMMIT;
  if (typeof commit === "string" && COMMIT_SHA.test(commit)) return { site_commit_sha: commit };
  return null;
}

// The page path only: never a URL, a query string or a fragment.
function safePath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 200) return "/";
  return /[\s?#]/.test(value) ? "/" : value;
}

// A few short values only. Campaign labels survive only when they validate
// (utm_content must be a Shipsite placement code); anything that could carry
// a raw URL, a query string or an identifier is dropped.
function sanitizeProps(props, request) {
  const clean = {};
  const source = props && typeof props === "object" && !Array.isArray(props) ? props : {};
  for (const [field, value] of Object.entries(source)) {
    if (Object.keys(clean).length >= MAX_PROPS) break;
    if (field === "__proto__" || field === "constructor" || field === "prototype") continue;
    // Versions, commits and sid are decided here, not by the page.
    if (field === "site_version_id" || field === "site_commit_sha" || field === "sid" || field === "probe") continue;
    if (!PROP_KEY.test(field)) continue;
    if (field === "utm_content") {
      if (typeof value === "string" && PLACEMENT.test(value)) clean[field] = value;
      continue;
    }
    if (field.startsWith("utm_")) {
      if (typeof value === "string" && CAMPAIGN_TAG.test(value)) clean[field] = value.toLowerCase();
      continue;
    }
    if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) {
      clean[field] = value;
      continue;
    }
    if (typeof value === "string" && value.length <= 200 && !/[\u0000-\u001f\u007f]/.test(value) &&
        !value.includes("://") && !/[?&]/.test(value)) {
      clean[field] = value;
    }
  }
  // Shipsite's probe header or the kit's automation claim: always the number
  // 1, or the field is absent.
  const claimed = source.probe;
  const marked = request?.headers?.get?.("x-shipsite-probe") || request?.headers?.get?.("x-shipsite-qa-visit") ||
    claimed === 1 || claimed === true || (typeof claimed === "string" && /^(1|true)$/i.test(claimed.trim()));
  if (marked) clean.probe = 1;
  if (measurementMode !== "session") {
    for (const field of ["attempt_id", "ref", "sfr", "landing"]) delete clean[field];
  }
  return clean;
}

const readyDb = new WeakMap();

// The contract table on a fresh database; on an older schema (the integer-id
// shape migrations/0001_init.sql declares) the contract's columns are added
// exactly once with ALTER TABLE, and history is never rewritten or dropped.
async function ensureEventsTable(db) {
  let pending = readyDb.get(db);
  if (!pending) {
    pending = (async () => {
      const info = await db.prepare(`PRAGMA table_info(${TABLE})`).all().catch(() => ({ results: [] }));
      const columns = (info?.results ?? []).map((row) => String(row?.name || ""));
      if (!columns.length) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS ${TABLE} (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          path TEXT NOT NULL,
          props TEXT NOT NULL,
          occurred_at TEXT NOT NULL,
          sid TEXT NOT NULL DEFAULT ''
        )`).run();
        await db.prepare(`CREATE INDEX IF NOT EXISTS ${TABLE}_occurred ON ${TABLE} (occurred_at)`).run();
        return { textId: true };
      }
      for (const column of ["sid", "occurred_at"]) {
        if (!columns.includes(column)) {
          await db.prepare(`ALTER TABLE ${TABLE} ADD COLUMN ${column} TEXT`).run().catch(() => {});
        }
      }
      const shape = await db.prepare(`PRAGMA table_info(${TABLE})`).all().catch(() => ({ results: [] }));
      const id = (shape?.results ?? []).find((row) => String(row?.name || "") === "id");
      return { textId: /TEXT|CHAR|CLOB/i.test(String(id?.type || "")) };
    })().catch((error) => { readyDb.delete(db); throw error; });
    readyDb.set(db, pending);
  }
  return pending;
}

async function storeEvent(db, textId, row) {
  if (textId) {
    // The generated id is the dedupe key: a replayed row lands once.
    await db.prepare(`INSERT OR IGNORE INTO ${TABLE} (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(row.id, row.name, row.path, row.props, row.occurred_at, row.sid).run();
    return;
  }
  // An older integer-id table still accepts rows (SQLite assigns the id)
  // and keeps its NOT NULL created_at filled.
  await db.prepare(`INSERT INTO ${TABLE} (name, path, props, created_at, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(row.name, row.path, row.props, Date.now(), row.occurred_at, row.sid).run();
}

/**
 * The one event helper, called at the moment each event happens.
 * - Browser events arrive through handleSiteEvents (the measurement kit's
 *   single {name, path, props, sid}).
 * - Server writers call recordServerEvent(env, { name, props, request }) at
 *   the lifecycle point itself; the x-shipsite-probe header of the writer's
 *   own request marks the row. Storage that is unavailable returns a
 *   failure, never success.
 */
async function recordEvent(env, { name, path, props, sid, server, request }) {
  const refused = (error, status) => ({ ok: false, error, status });
  if (typeof name !== "string" || !NAME.test(name)) return refused("invalid_name", 400);
  if (server !== SERVER_ONLY_EVENTS.has(name)) return refused("server_only_event", 400);
  if (!env?.DB) return refused("store_unavailable", 503);
  let shape;
  try { shape = await ensureEventsTable(env.DB); }
  catch { return refused("store_unavailable", 503); }
  const clean = sanitizeProps(props, request ?? null);
  if (server) {
    const marker = trustedMarker(env);
    if (marker) Object.assign(clean, marker);
  } else {
    // A page may keep the kit's validated version marker; a commit claim is
    // never a browser field.
    const claimed = typeof props?.site_version_id === "string" && VERSION_ID.test(props.site_version_id)
      ? props.site_version_id : null;
    if (claimed) clean.site_version_id = claimed;
  }
  const storedSid = measurementMode === "session" && typeof sid === "string" && SID.test(sid) ? sid : "";
  const row = {
    id: (server ? "evs_" : "evt_") + hex(8),
    name,
    path: safePath(path),
    props: JSON.stringify(clean),
    occurred_at: new Date().toISOString(),
    sid: storedSid,
  };
  try { await storeEvent(env.DB, shape.textId, row); }
  catch { return refused("store_unavailable", 503); }
  return { ok: true };
}

/** The server writers' entry: server-only names only, an evs_ id, and the
 * trusted deployment marker in place of any browser claim. */
export function recordServerEvent(env, event) {
  return recordEvent(env, { ...event, sid: "", server: true });
}

/** POST /api/_site/events: the measurement kit's {name, path, props, sid}. */
export async function handleSiteEvents(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_body" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "invalid_body" }, 400);
  const name = typeof body.name === "string" ? body.name : "";
  if (!NAME.test(name)) return json({ error: "invalid_name" }, 400);
  // A browser can send anything: server-only names are refused with 400 and
  // nothing is stored.
  if (SERVER_ONLY_EVENTS.has(name)) return json({ error: "server_only_event" }, 400);
  if (measurementMode === "none") return json({ ok: true, stored: false });
  const result = await recordEvent(env, {
    name, path: body.path, props: body.props, sid: body.sid, server: false, request,
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  return json({ ok: true });
}
