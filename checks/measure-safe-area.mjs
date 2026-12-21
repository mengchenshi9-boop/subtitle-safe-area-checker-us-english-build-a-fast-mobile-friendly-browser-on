// Recomputes the checker's safe-area geometry independently of lib/srt-safe-area.ts
// and compares it with what the deployed page shows for the same inputs.
import { chromium } from "playwright";

const URL_ = process.env.SHIPSITE_URL;
// The approved geometry: box 864 wide, centred in 1080; height round(1.3 × font size).
const W = 1080, BOX = 864;
const ZONES = {
  tiktok: [[0, 0, 1080, 180], [780, 260, 300, 760], [72, 1640, 800, 260], [940, 1480, 140, 200]],
  reels: [[0, 0, 1080, 347], [860, 980, 220, 560], [0, 1550, 1080, 370]],
  shorts: [[0, 0, 1080, 160], [800, 1020, 280, 520], [0, 1535, 1080, 385]],
  story: [[0, 0, 1080, 300], [840, 300, 240, 560], [0, 1500, 1080, 420]],
};
const hits = (x, y, w, h, z) => x < z[0] + z[2] && x + w > z[0] && y < z[1] + z[3] && y + h > z[1];
function covered(platform, position, font) {
  const h = Math.round(1.3 * font), x = (W - BOX) / 2;
  const y = position === "bottom" ? 1600 - h : position === "top" ? 300 : (1920 - h) / 2;
  return ZONES[platform].filter((z) => hits(x, y, BOX, h, z)).length;
}
// centre position, 36 px: 1508–1555 – clears reels (1550)? no: overlaps by 5. story 1500: overlaps.
const cases = [
  ["tiktok", "bottom", 36, 1], ["tiktok", "top", 36, 1], ["tiktok", "center", 36, 1],
  ["story", "bottom", 36, 1], ["reels", "center", 36, 1], ["shorts", "top", 36, 0], ["shorts", "center", 60, 0],
];
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(URL_ + "/", { waitUntil: "load" });
const file = page.locator('input[type="file"][data-tool-input="ssacf"]');
await file.setInputFiles({ name: "m.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:01,000 --> 00:00:04,000\nOne clear caption line here\n") });
let bad = 0;
for (const [p, pos, f, want] of cases) {
  await page.locator("#ssacp").selectOption(p);
  await page.locator("#ssacpos").selectOption(pos);
  await page.locator("#ssacfs").fill(String(f));
  await page.waitForTimeout(300);
  const text = (await page.locator("[data-tool-output]").innerText()).replace(/\s+/g, " ");
  const m = text.match(/(\d+) covered/i);
  const got = m ? Number(m[1]) : -1;
  const ok = got === want || (want === 0 && /clear|safe/i.test(text) && !/covered/i.test(text));
  if (!ok) bad++;
  console.log(`MEASURE ${JSON.stringify({ name: `${p} ${pos} ${f}px covered zones`, ok, value: got, unit: "zones", detail: `want ${want}; page: ${text.slice(0, 90)}` })}`);
}
await browser.close();
process.exit(bad ? 1 : 0);
