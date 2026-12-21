# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-21 · 免费版不限次、不注册、单平台检查；Pro 的 1000 次/月与 2000 条/文件只写在定价页。首页任何区块都不要再写免费额度数字。 — why: 首页草稿曾自造「120 checks a month」，与方案批准的「免费版 $0 不限次」矛盾，全站事实表也只给了付费档数字。 (from run_9aa6b22c-ade-design)
- 2026-12-21 · 安全区几何已定：字幕框 864 宽居中，高 round(1.3×字号)，Bottom 底边 y1600、Top 顶边 y300；四平台遮挡区数值写在 tool_specs 的 jtbd 里，验收用 move left 32 px / move up 50 px / move down 47 px。 — why: 设计和开发必须按同一组数值算越界，否则验收样例对不上。 (from run_9aa6b22c-ade-design)
- 2026-12-21 · Refund policy: monthly/yearly Pro and Studio subscriptions refundable within 14 days of initial purchase or a renewal charge via the contact page form; no refund after 14 days but cancel anytime and keep access to period — why: The coordinator set this so /refund/ copy can be frozen truthfully; the owner has not stated refund rules. (from dijiang:turn_40de88edfbe84e889282)

## Open issues
- 2026-12-21 · This site's worker had no D1 database binding: events, sessions, orders and grants were silently dropped (store_unavailable) and public sales were not allowed. A structural patch adding the DB binding plus the entrance p — why: Future runs must confirm the database binding before judging traffic or sales; unreadable records mean unknown, never zero. (from dijiang:turn_87934b68fac947109efc)
- 2026-12-21 · Production events are not stored: the Worker has no DB binding and the owner's Cloudflare account is at its 10-database D1 limit, so no database could be created for this site. Once the owner frees a slot: create this si — why: `wrangler d1 create` answered "You have reached the maximum number of D1 databases for your account" on the repair of 2026-12-21; no existing database belongs to this site and borrowing one is forbidden. (from run_956f9763-574)
- 2026-12-21 · The contact form and sign-in cannot store anything yet: the site has no D1 database because the owner's Cloudflare account is at its 10-database limit. — why: `wrangler d1 create` answered "d1 create database limit reached"; until the owner frees a slot, create the DB, bind it as DB in wrangler.toml and apply migrations/0001_init.sql. (from run_a793045e-ac2)

## Lessons
_(none yet)_
