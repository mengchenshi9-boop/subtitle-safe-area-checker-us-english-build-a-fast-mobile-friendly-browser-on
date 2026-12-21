// The site's tables, created on first use (idempotent: every statement is IF NOT EXISTS).
// The same statements are in migrations/*.sql; the Worker runs them once per isolate
// before its first read or write, so a fresh or newly bound database works without a manual step.
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  created_at INTEGER NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  session_hash TEXT,
  project TEXT NOT NULL,
  test_store TEXT,
  tier TEXT NOT NULL,
  period TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  returned_at INTEGER
)`,
  `CREATE INDEX IF NOT EXISTS orders_provider ON orders (provider_order_id)`,
  `CREATE TABLE IF NOT EXISTS grants (
  order_id TEXT NOT NULL,
  event_kind TEXT NOT NULL,
  granted_at INTEGER NOT NULL,
  PRIMARY KEY (order_id, event_kind)
)`,
  `CREATE TABLE IF NOT EXISTS refunds (
  refund_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  tier TEXT,
  amount_usd REAL,
  created_at INTEGER NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other',
  message TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS contact_ip_time ON contact_messages (ip_hash, created_at)`,
  `CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  created_at INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS shipsite_events_time ON shipsite_events (created_at)`,
  `CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS shipsite_contact_ip_time ON shipsite_contact_messages (ip_hash, created_at)`,
];

const ready = new WeakMap();

/** Resolves once the database behind env.DB has every table; never throws into a request. */
export function ensureSchema(env) {
  const db = env?.DB;
  if (!db || typeof db.batch !== "function") return Promise.resolve(false);
  let done = ready.get(db);
  if (!done) {
    done = db.batch(STATEMENTS.map((sql) => db.prepare(sql)))
      .then(() => true, () => false)
      .then((ok) => { if (!ok) ready.delete(db); return ok; });
    ready.set(db, done);
  }
  return done;
}

