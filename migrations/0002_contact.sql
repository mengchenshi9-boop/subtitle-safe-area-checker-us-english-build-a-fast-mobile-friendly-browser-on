-- Contact messages as the site's contact form stores them: one row a visitor sends.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shipsite_contact_ip_time ON shipsite_contact_messages (ip_hash, created_at);
