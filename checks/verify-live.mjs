// Real-use check for Subtitle Safe Area Checker, run against SHIPSITE_URL.
import { chromium, webkit } from "playwright";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";

const URL_ = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER === "webkit" ? "webkit" : "chromium";
const PAGES = ["/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"];
const SRT = [
  "1",
  "00:00:00,500 --> 00:00:03,000",
  "This caption sits low on the frame",
  "and the platform's buttons cover it.",
  "",
  "2",
  "00:00:03,200 --> 00:00:06,000",
  "This one is clear of every zone.",
  "",
].join("\n");
const LONG = Array.from({ length: 300 }, (_, i) =>
  `${i + 1}\n00:${String(Math.floor(i / 10) % 60).padStart(2, "0")}:${String((i * 3) % 60).padStart(2, "0")},000 --> 00:${String(Math.floor(i / 10) % 60).padStart(2, "0")}:${String((i * 3 + 2) % 60).padStart(2, "0")},000\nLine ${i + 1} of a long caption file that goes past the free tier.`
).join("\n\n");

mkdirSync(".cache/fixtures", { recursive: true });
writeFileSync(".cache/fixtures/live-sample.srt", SRT);
writeFileSync(".cache/fixtures/live-long.srt", LONG);

const controls = [];
const consoleErrors = [];
const failedRequests = [];
const overflow = [];
const downloads = [];
let share = { ok: null };
let allOk = true;
const note = (name, ok, detail) => {
  controls.push({ name, ok, detail: String(detail).slice(0, 140) });
  if (!ok) allOk = false;
};

function watch(page) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !t.includes("[Report Only]") && !t.includes("report-only")) consoleErrors.push(t.slice(0, 160));
  });
  page.on("requestfailed", (r) => failedRequests.push(`${r.method()} ${r.url().slice(0, 100)}`));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(URL_)) failedRequests.push(`${r.status()} ${r.url().slice(0, 100)}`);
  });
}

async function outText(page) {
  const out = page.locator("[data-operation=\"tool-spec\"]");
  await out.waitFor({ state: "attached" });
  return (await out.innerText()).replace(/\s+/g, " ");
}

async function runTool(page, tag) {
  const file = page.locator('input[type="file"][data-tool-input="ssacf"]');
  await file.waitFor({ state: "attached" });
  const start = page.getByRole("button", { name: /check captions/i }).first();
  await page.locator("#ssacp").selectOption("tiktok");
  await page.locator("#ssacpos").selectOption("bottom");
  await page.locator("#ssacfs").fill("36");
  await file.setInputFiles(".cache/fixtures/live-sample.srt");
  await start.click();
  await page.locator('[data-tool-output][data-state="result"]').waitFor({ timeout: 15000 });
  let text = await outText(page);
  note(tag + " file → result", /2 covered of 2 cues on TikTok at Bottom/.test(text) && /move left 32 px/i.test(text), text.slice(0, 110));

  const settle = (re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector("[data-operation=\"tool-spec\"]")?.textContent ?? ""), re.source, { timeout: 10000 }).then(() => true).catch(() => false);
  await page.locator("#ssacp").selectOption("reels");
  note(tag + " reels bottom → move up 50", await settle(/move up 50 px/) && /2 covered of 2 cues on Instagram Reels at Bottom/.test(await outText(page)), (await outText(page)).slice(0, 110));
  await page.locator("#ssacpos").selectOption("top");
  note(tag + " reels top → move down 47", await settle(/move down 47 px/) && /2 covered of 2 cues on Instagram Reels at Top/.test(await outText(page)), (await outText(page)).slice(0, 110));
  await page.locator("#ssacp").selectOption("tiktok");
  await page.locator("#ssacpos").selectOption("bottom");
  await page.locator("#ssacpos").selectOption("center");
  note(tag + " position center → 2 covered (sound disc)", await settle(/2 covered of 2 cues on TikTok at Center/) && /move left 32 px/i.test(await outText(page)), (await outText(page)).slice(0, 110));

  await page.locator("#ssacp").selectOption("shorts");
  await page.locator("#ssacpos").selectOption("top");
  note(tag + " platform shorts top → 0 covered", await settle(/0 covered of 2 cues on YouTube Shorts at Top/), (await outText(page)).slice(0, 110));
  for (const p of ["reels", "shorts", "tiktok"]) {
    await page.locator("#ssacp").selectOption(p);
    note(tag + " platform " + p, await settle(new RegExp("covered of 2 cues on " + ({ reels: "Instagram Reels", shorts: "YouTube Shorts", tiktok: "TikTok" })[p])), (await outText(page)).slice(0, 110));
  }
  await page.locator("#ssacpos").selectOption("center");
  await page.locator("#ssacfs").fill("60");
  note(tag + " font size 60 → re-measured", await settle(/60 px/) && /covered of 2/.test(await outText(page)), (await outText(page)).slice(0, 110));
  await page.locator("#ssacfs").fill("36");

  // A visitor-sized file: 300 cues.
  await file.setInputFiles(".cache/fixtures/live-long.srt");
  await start.click();
  note(tag + " 300-cue file", await settle(/covered of 300 cues/), (await outText(page)).slice(0, 110));

  // Downloads: the fix list and the PNG overlay.
  for (const name of [/download fix text/i, /download png/i]) {
    const btn = page.getByRole("link", { name }).or(page.getByRole("button", { name })).first();
    const wait = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
    await btn.click();
    const dl = await wait;
    let bytes = 0, head = "";
    if (dl) { const p = await dl.path(); const buf = readFileSync(p); bytes = buf.length; head = buf.subarray(0, 4).toString("latin1"); }
    const isPng = /png/i.test(name.source);
    downloads.push({ name: isPng ? "png" : "fix-text", ok: !!dl && bytes > 0 && (isPng ? head === "\x89PNG" : true), type: isPng ? head.replace("\x89", "") : "text", bytes });
  }
  // Copy list.
  const copy = page.getByRole("button", { name: /copy list/i }).first();
  if (await copy.count()) { await copy.click(); await page.waitForTimeout(300); note(`${tag} copy list answers`, /copied|could not copy/i.test(await page.locator("[data-capability]").innerText()), (await page.locator("[data-capability]").innerText()).replace(/\s+/g, " ").slice(-80)); }

  // Invalid file: an honest error next to the control.
  writeFileSync(".cache/fixtures/bad.srt", "not a subtitle file at all");
  await file.setInputFiles(".cache/fixtures/bad.srt");
  await start.click().catch(() => {});
  await page.waitForFunction(() => /could not|no cues|unreadable|not a|invalid/i.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {});
  const capText = (await page.locator("[data-capability]").innerText()).replace(/\s+/g, " ");
  note(`${tag} invalid file message`, await page.evaluate(() => { const o = document.querySelector("[data-operation=\"tool-spec\"]"); return o?.getAttribute("data-state") === "error" && !!document.querySelector('[role="alert"]'); }), capText.slice(0, 110));
}

async function geometry(page, tag) {
  const r = await page.evaluate(() => {
    const q = (s) => document.querySelector(s)?.getBoundingClientRect();
    const cap = q("[data-capability]");
    const head = q("header");
    return { sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight, capBottom: cap?.bottom, headBottom: head?.bottom, top: cap?.top, capH: cap?.height };
  });
  note(`${tag} no overflow`, r.sw <= r.iw, `${r.sw}/${r.iw}`);
  overflow.push(...(r.sw > r.iw ? [tag] : []));
  return r;
}

const browser = await (BROWSER === "webkit" ? webkit : chromium).launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
watch(page);

// Tool, desktop
await page.goto(URL_ + "/", { waitUntil: "load" });
let g = await geometry(page, "home 1440");
note("home tool on first screen 1440", g.capBottom <= 900 && g.capH >= (g.ih - g.headBottom) * 0.35, `cap ${Math.round(g.top)}–${Math.round(g.capBottom)} h${Math.round(g.capH)}`);
await runTool(page, "desktop");
// Pricing toggle
await page.goto(URL_ + "/pricing/", { waitUntil: "load" });
const annual = page.getByRole("button", { name: /annual|yearly/i }).first();
if (await annual.count()) {
  const before = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  await annual.click();
  await page.waitForTimeout(400);
  const after = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  note("pricing period toggle", before !== after && /month|year/i.test(after), `${before.length}→${after.length}`);
} else note("pricing period toggle", false, "no toggle");
// Contact form
await page.goto(URL_ + "/contact/", { waitUntil: "load" });
const form = page.locator("form[data-shipsite-contact]");
await form.locator('textarea[name="message"]').fill("Verify-live check: does the checker handle ASS files?");
await form.locator('input[type="email"][name="email"]').fill("qa@example.com");
await form.locator('button[type="submit"],button:not([type])').first().click();
const status = page.locator("[data-shipsite-status]");
await page.waitForFunction(() => (document.querySelector("[data-shipsite-status]")?.textContent ?? "").trim().length > 3, null, { timeout: 15000 }).catch(() => {});
note("contact form status", (await status.innerText()).trim().length > 3, (await status.innerText()).trim().slice(0, 120));

// Every page: links + overflow
for (const p of PAGES) {
  await page.goto(URL_ + p, { waitUntil: "load" });
  await geometry(page, p);
  const h1 = await page.locator("h1").first().innerText().catch(() => "");
  note(`${p} h1`, h1.trim().length > 0, h1.trim().slice(0, 60));
}

// Phone
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await mctx.addInitScript(() => { delete Navigator.prototype.gpu; });
const m = await mctx.newPage();
watch(m);
await m.goto(URL_ + "/", { waitUntil: "load" });
g = await geometry(m, "home 390");
note("home tool on first screen 390", g.capBottom <= 844, `cap bottom ${Math.round(g.capBottom)}`);
await runTool(m, "phone");
const menuBtn = m.locator('header button[aria-expanded],header button[aria-label*="enu" i]').first();
if (await menuBtn.count()) {
  await menuBtn.click();
  await m.waitForTimeout(300);
  note("phone menu opens", (await m.locator("header").innerText()).replace(/\s+/g, " ").length > 40, "menu text visible");
} else note("phone menu opens", true, "one short row");

await browser.close();
const ok = allOk && consoleErrors.length === 0 && failedRequests.length === 0 && overflow.length === 0;
console.log(`VERIFY_LIVE ${JSON.stringify({ controls, downloads, share, consoleErrors, failedRequests, overflow })}`);
process.exit(ok ? 0 : 1);
