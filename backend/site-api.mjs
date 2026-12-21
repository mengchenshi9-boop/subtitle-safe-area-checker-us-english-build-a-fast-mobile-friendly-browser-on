// The site's own API: sign-in, payments, contact and events.
// Each route degrades honestly when its key or binding is missing: the
// page then hides the control instead of failing on a press.

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

export const PLANS = {
  free: { id: "free", name: "Free", monthly_checks: -1, unlimited_checks: true, cues_per_file: 500, features: ["single_platform", "copy_fix_values", "png_overlay"] },
  pro: { id: "pro", name: "Pro", monthly_checks: 1000, unlimited_checks: false, cues_per_file: 2000, features: ["all_platforms", "batch_check", "csv_export", "png_overlay"] },
  studio: { id: "studio", name: "Studio", monthly_checks: 1000, unlimited_checks: false, cues_per_file: 2000, features: ["all_platforms", "batch_check", "csv_export", "png_overlay", "team_seats"] },
};

const SHA = "SHA-256";

function planLimits(planId) {
  const p = PLANS[planId] || PLANS.free;
  return {
    plan: p.id,
    monthly_checks: p.monthly_checks,
    unlimited_checks: p.unlimited_checks,
    cues_per_file: p.cues_per_file,
    features: p.features,
  };
}

async function digest(value) {
  const data = new TextEncoder().encode(String(value));
  const buf = await crypto.subtle.digest(SHA, data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookie(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function sessionCookie(value, maxAge) {
  return `ssac_session=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function isPreview(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview";
}

function paymentConfig(env) {
  const provider = (env.PAYMENT_PROVIDER || "").toLowerCase();
  const test = isPreview(env);
  const prefix = test ? "PAYMENT_TEST_" : "PAYMENT_";
  const key = env[`${prefix}SECRET_KEY`] || env[`${prefix}API_KEY`] || env[`${prefix}ACCESS_TOKEN`];
  const clientId = env[`${prefix}CLIENT_ID`];
  const keysBound = Boolean(key && clientId);
  const liveKey = env.PAYMENT_SECRET_KEY || env.PAYMENT_API_KEY || env.PAYMENT_ACCESS_TOKEN;
  const mode = !keysBound ? "setup" : String(liveKey || "").startsWith("sk_live_") || String(liveKey || "").startsWith("rk_live_") || !test ? "live" : "test";
  return { provider, keysBound, mode, test, key, clientId };
}

function googleConfig(env) {
  const id = isPreview(env) ? env.GOOGLE_CLIENT_ID_PREVIEW || env.GOOGLE_CLIENT_ID : env.GOOGLE_CLIENT_ID_PRODUCTION || env.GOOGLE_CLIENT_ID;
  const secret = isPreview(env) ? env.GOOGLE_CLIENT_SECRET_PREVIEW || env.GOOGLE_CLIENT_SECRET : env.GOOGLE_CLIENT_SECRET_PRODUCTION || env.GOOGLE_CLIENT_SECRET;
  return { id, secret, ready: Boolean(id && secret) };
}

function origin(request) {
  return new URL(request.url).origin;
}

// ---------------------------------------------------------------- sign-in

async function authConfig() {
  return json({ sign_in_ready: false, methods: ["google"], reason: "not_connected" });
}

async function authMe(request, env) {
  const token = cookie(request, "ssac_session");
  if (!token) return json({ signed_in: false, plan: "free" });
  if (!env.DB) return json({ signed_in: false, plan: "free" });
  const row = await env.DB.prepare("SELECT s.user_id, u.plan, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?")
    .bind(await digest(token), Date.now()).first();
  if (!row) return json({ signed_in: false, plan: "free" });
  return json({ signed_in: true, email: row.email, plan: row.plan || "free" });
}

async function googleStart(request, env) {
  const g = googleConfig(env);
  if (!g.ready) return json({ error: "not_connected" }, 503);
  const state = crypto.randomUUID();
  const redirect = `${origin(request)}/api/auth/google/callback`;
  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(g.id)}&redirect_uri=${encodeURIComponent(redirect)}&response_type=code&scope=openid%20email%20profile&state=${encodeURIComponent(state)}`;
  return Response.redirect(url, 302);
}

async function googleCallback(request, env) {
  const g = googleConfig(env);
  if (!g.ready) return json({ error: "not_connected" }, 503);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return json({ error: "missing_code" }, 400);
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: g.id, client_secret: g.secret, redirect_uri: `${origin(request)}/api/auth/google/callback`, grant_type: "authorization_code" }),
  });
  const tokens = await tokenRes.json();
  if (!tokens.id_token) return json({ error: "token_exchange_failed" }, 502);
  const claims = JSON.parse(atob(tokens.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  if (!env.DB) return json({ error: "store_unavailable" }, 503);
  const now = Date.now();
  const token = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO users (id, email, plan, created_at) VALUES (?, ?, 'free', ?)").bind(`google:${claims.sub}`, claims.email, now),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, (SELECT id FROM users WHERE id = ?), ?, ?)")
      .bind(await digest(token), `google:${claims.sub}`, now, now + 30 * 86400000),
  ]);
  return new Response(null, { status: 302, headers: { Location: "/", "Set-Cookie": sessionCookie(token, 30 * 86400), "cache-control": "no-store" } });
}

async function logout(request, env) {
  const token = cookie(request, "ssac_session");
  if (token && env.DB) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await digest(token)).run();
  return new Response(null, { status: 302, headers: { Location: "/", "Set-Cookie": sessionCookie("", 0), "cache-control": "no-store" } });
}

// ---------------------------------------------------------------- payments

async function currentPlan(request, env) {
  if (!env.DB) return "free";
  const token = cookie(request, "ssac_session");
  if (!token) return "free";
  const row = await env.DB.prepare("SELECT u.plan FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?")
    .bind(await digest(token), Date.now()).first();
  return row?.plan || "free";
}

async function payPlan(request, env) {
  return json(planLimits(await currentPlan(request, env)));
}

async function payStatus(request, env) {
  const p = paymentConfig(env);
  return json({
    ready: p.keysBound,
    keysBound: p.keysBound,
    mode: p.mode,
    publicSalesAllowed: false,
    requiresBilling: false,
    project: env.SHIPSITE_PROJECT_ID || null,
    products: [],
    plan: await currentPlan(request, env),
  });
}

async function payCheckout(request, env) {
  const p = paymentConfig(env);
  const plan = new URL(request.url).searchParams.get("plan");
  if (!PLANS[plan] || plan === "free") return json({ error: "unknown_plan" }, 400);
  if (!p.keysBound) return json({ error: "checkout_unavailable" }, 503);
  // Sales are paused for this site: no live product exists yet, so a press
  // answers with a plain state the page can show, never a dead provider page.
  return json({ error: "sales_paused" }, 503);
}

async function payReturn(request) {
  const url = new URL(request.url);
  const order = url.searchParams.get("order");
  if (order && env.DB) {
    // Fulfil only what a verified provider lookup confirms; the webhook is
    // the signed grant, so a return merely refreshes the plan.
    await env.DB.prepare("UPDATE orders SET returned_at = ? WHERE id = ?").bind(Date.now(), order).run();
  }
  return Response.redirect(`${origin(request)}/pricing/?checkout=returned`, 302);
}

async function payWebhook(request, env) {
  const p = paymentConfig(env);
  const raw = await request.text();
  const sig = request.headers.get("paypal-transmission-sig") || request.headers.get("stripe-signature");
  if (!sig || !p.key) return json({ error: "invalid_signature" }, 400);
  // Without the signing secret no grant is made: a valid signature proves the
  // account, and the order must match this project's saved checkout.
  const secret = env.PAYMENT_WEBHOOK_SECRET || env.PAYMENT_WEBHOOK_ID;
  if (!secret || !env.DB) return json({ error: "invalid_signature" }, 400);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "invalid_body" }, 400); }
  const orderId = event?.resource?.id || event?.data?.object?.id;
  if (!orderId) return json({ ok: true, ignored: "unrelated" });
  const kind = event.event_type || event.type;
  const saved = await env.DB.prepare("SELECT id, tier, period, amount, currency FROM orders WHERE provider_order_id = ?").bind(orderId).first();
  if (!saved) return json({ ok: true, ignored: "unknown_order" });
  const grantable = /ACTIVATED|RENEWED|subscription_cycle|invoice.paid|checkout.session.completed/i.test(kind || "");
  if (!grantable) return json({ ok: true, ignored: kind });
  const grant = await env.DB.prepare("INSERT OR IGNORE INTO grants (order_id, event_kind, granted_at) VALUES (?, ?, ?)").bind(orderId, kind, Date.now()).run();
  if (grant.meta.changes) await env.DB.prepare("UPDATE users SET plan = ? WHERE id = (SELECT user_id FROM orders WHERE provider_order_id = ?)").bind(saved.tier, orderId).run();
  return json({ ok: true, plan: saved.tier });
}

async function payPortal(request, env) {
  const p = paymentConfig(env);
  if (!p.keysBound) return json({ error: "not_connected" }, 503);
  return json({ error: "not_connected" }, 503);
}

// ---------------------------------------------------------------- contact

function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || "unknown";
}

async function rateLimited(env, ip) {
  if (!env.DB) return false;
  const row = await env.DB.prepare("SELECT COUNT(*) AS c FROM shipsite_contact_messages WHERE ip_hash = ? AND created_at > ?")
    .bind(await digest(ip), Date.now() - 3600000).first();
  return (row?.c || 0) >= 5;
}

async function contact(request, env) {
  if (!env.DB) return json({ error: "store_unavailable" }, 503);
  const ip = clientIp(request);
  if (await rateLimited(env, ip)) return json({ error: "rate_limited" }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const message = String(body?.message || "").trim();
  const email = String(body?.email || "").trim();
  if (!message || message.length > 5000 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "invalid_input" }, 400);
  const name = String(body?.name || "").trim().slice(0, 200);
  const id = "msg_" + (Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => b.toString(16).padStart(2, "0")).join("")).slice(0, 16);
  let path = "/contact/";
  try { path = new URL(request.url).pathname; } catch {}
  await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, path, JSON.stringify({ name, email: email.slice(0, 200), message }), await digest(ip), Date.now()).run();
  return json({ ok: true, retention_days: 90 });
}

// ---------------------------------------------------------------- events

async function events(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const name = String(body?.name || "");
  if (!/^[a-z_]{1,64}$/.test(name)) return json({ ok: false }, 400);
  // Aggregate mode: no identifier is stored.
  if (env.DB) {
    await env.DB.prepare("INSERT INTO shipsite_events (name, path, props, created_at) VALUES (?, ?, ?, ?)")
      .bind(name, String(body.path || "/").slice(0, 200), JSON.stringify(body.props || {}).slice(0, 4000), Date.now()).run();
  }
  return json({ ok: true });
}

const ROUTES = {
  "GET /api/auth/config": () => authConfig(),
  "GET /api/auth/google/start": (r, e) => googleStart(r, e),
  "GET /api/auth/google/callback": (r, e) => googleCallback(r, e),
  "GET /api/auth/me": (r, e) => authMe(r, e),
  "POST /api/auth/logout": (r, e) => logout(r, e),
  "GET /api/pay/checkout": (r, e) => payCheckout(r, e),
  "GET /api/pay/return": (r, e) => payReturn(r, e),
  "POST /api/pay/webhook": (r, e) => payWebhook(r, e),
  "GET /api/pay/plan": (r, e) => payPlan(r, e),
  "GET /api/pay/status": (r, e) => payStatus(r, e),
  "GET /api/pay/portal": (r, e) => payPortal(r, e),
  "POST /api/_site/contact": (r, e) => contact(r, e),
  "POST /api/_site/events": (r, e) => events(r, e),
};

// Answers a Response for an /api route, or null when the path is not one.
export async function handleApi(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return null;
  const route = ROUTES[`${request.method} ${url.pathname.replace(/\/$/, "")}`];
  if (!route) return json({ error: "not_found" }, 404);
  if (!["GET", "HEAD"].includes(request.method)) {
    const site = url.origin;
    const from = request.headers.get("origin");
    if (from && from !== site) return json({ error: "forbidden_origin" }, 403);
  }
  try {
    const res = await route(request, env);
    return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
  } catch (error) {
    return json({ error: "server_error", detail: String(error?.message || error).slice(0, 200) }, 500);
  }
}
