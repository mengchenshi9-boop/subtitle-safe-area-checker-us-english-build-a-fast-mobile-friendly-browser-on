// Retention job: contact messages and aggregate events are kept 90 days.
export async function scheduled(_event, env) {
  if (!env.DB) return;
  const cutoff = Date.now() - 90 * 86400000;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM contact_messages WHERE created_at < ?").bind(cutoff),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(Date.now()),
  ]);
}
