// Subtitle Safe Area Checker: pure engine. No DOM, no React: the page renders what it computes.
// Geometry (owner decision, 2026-12-21): frame 1080x1920; the caption box is 864 px wide, centred
// (x 108..972), its height is round(1.3 × font size). Bottom: its bottom edge at y1600. Top: its top
// edge at y300. Centre: centred on the frame's midline.

export type Platform = "tiktok" | "reels" | "shorts" | "story";
export type Position = "bottom" | "center" | "top";

export type Zone = { id: string; x: number; y: number; w: number; h: number };

export const FRAME = { width: 1080, height: 1920 } as const;
export const BOX_WIDTH = 864;
export const FONT_MIN = 16;
export const FONT_MAX = 72;

/** Where each platform's own interface sits, in 1080x1920 pixels. */
export const ZONES: Record<Platform, Zone[]> = {
  tiktok: [
    { id: "top-bar", x: 0, y: 0, w: 1080, h: 180 },
    { id: "side-actions", x: 780, y: 260, w: 300, h: 760 },
    { id: "caption-bar", x: 72, y: 1640, w: 800, h: 260 },
    { id: "sound-disc", x: 940, y: 1480, w: 140, h: 200 },
  ],
  reels: [
    { id: "top-bar", x: 0, y: 0, w: 1080, h: 347 },
    { id: "side-actions", x: 860, y: 980, w: 220, h: 560 },
    { id: "bottom-bar", x: 0, y: 1550, w: 1080, h: 370 },
  ],
  shorts: [
    { id: "top-bar", x: 0, y: 0, w: 1080, h: 160 },
    { id: "side-actions", x: 800, y: 1020, w: 280, h: 520 },
    { id: "bottom-bar", x: 0, y: 1535, w: 1080, h: 385 },
  ],
  story: [
    { id: "top-bar", x: 0, y: 0, w: 1080, h: 300 },
    { id: "reply-bar", x: 840, y: 300, w: 240, h: 560 },
    { id: "bottom-bar", x: 0, y: 1500, w: 1080, h: 420 },
  ],
};

export const PLATFORM_IDS: Platform[] = ["tiktok", "reels", "shorts", "story"];
export const POSITION_IDS: Position[] = ["bottom", "center", "top"];

export type Cue = { index: number; start: number; end: number; startText: string; endText: string; lines: string[] };

const pad = (n: number, w: number) => String(n).padStart(w, "0");

function stamp(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const f = Math.round(ms % 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(f, 3)}`;
}

/** SRT time: HH:MM:SS,mmm (a dot or one- to three-digit fraction accepted); MM:SS,mmm too. */
export function parseTimecode(raw: string): number | null {
  const text = raw.trim();
  let m = /^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/.exec(text);
  if (m) return (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000 + Number(m[4].padEnd(3, "0"));
  m = /^(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/.exec(text);
  if (m) return (+m[1] * 60 + +m[2]) * 1000 + Number(m[3].padEnd(3, "0"));
  return null;
}

/** Reads an SRT: BOM, CRLF and a missing index line are tolerated. Throws Error("invalid") when no cue can be read. */
export function parseSrt(text: string): Cue[] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const blocks = clean.split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    if (!lines.length) continue;
    const arrow = lines.findIndex((l) => l.includes("-->"));
    if (arrow < 0) continue;
    const [a, b] = lines[arrow].split("-->");
    const start = parseTimecode(a);
    const endMatch = /^\s*(\d{1,2}:\d{1,2}:\d{1,2}[,.]\d{1,3})/.exec(b ?? "");
    const end = parseTimecode(endMatch ? endMatch[1] : "");
    if (start === null || end === null) continue;
    const body = lines.slice(arrow + 1).map((l) => l.replace(/<[^>]+>/g, "").trim());
    if (!body.length) continue;
    cues.push({ index: cues.length + 1, start, end, startText: stamp(start), endText: stamp(end), lines: body });
  }
  if (!cues.length) throw new Error("invalid");
  return cues;
}

export type Box = { x: number; y: number; w: number; h: number };

export function captionBox(position: Position, fontSize: number, lines: number): Box {
  const h = Math.round(1.3 * fontSize * Math.max(1, lines));
  const x = (FRAME.width - BOX_WIDTH) / 2;
  if (position === "bottom") return { x, y: 1600 - h, w: BOX_WIDTH, h };
  if (position === "top") return { x, y: 300, w: BOX_WIDTH, h };
  return { x, y: Math.round(FRAME.height / 2 - h / 2), w: BOX_WIDTH, h };
}

const overlap = (a: Box, b: Zone) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export type Fix = { dx: number; dy: number; text: string };

/** The smallest shift, in whole pixels, that takes the box clear of every zone it touches (0,0 when already clear). */
export function suggestFix(box: Box, zones: Zone[]): Fix {
  const hit = zones.filter((z) => overlap(box, z) > 0);
  if (!hit.length) return { dx: 0, dy: 0, text: "" };
  const clear = (dx: number, dy: number) => {
    const moved = { x: box.x + dx, y: box.y + dy, w: box.w, h: box.h };
    return hit.every((z) => overlap(moved, z) === 0) && moved.x >= 0 && moved.y >= 0 && moved.x + moved.w <= FRAME.width && moved.y + moved.h <= FRAME.height;
  };
  let best: { dx: number; dy: number } | null = null;
  for (let n = 1; n <= 600; n++) {
    for (const [dx, dy] of [[0, -n], [0, n], [-n, 0], [n, 0]] as const) {
      if (clear(dx, dy)) {
        best = { dx, dy };
        break;
      }
    }
    if (best) break;
  }
  if (!best) return { dx: 0, dy: 0, text: "none" };
  const text = best.dy < 0 ? `move up ${-best.dy} px` : best.dy > 0 ? `move down ${best.dy} px` : best.dx < 0 ? `move left ${-best.dx} px` : `move right ${best.dx} px`;
  return { ...best, text };
}

export type CueReport = { cue: Cue; box: Box; zones: Zone[]; fix: Fix };

export type Check = {
  platform: Platform;
  position: Position;
  fontSize: number;
  cues: number;
  covered: number;
  rows: CueReport[];
  /** Every cue in file order, clear ones too: the corrected SRT export is written from these. */
  allRows: CueReport[];
  zones: Zone[];
};

export function check(cues: Cue[], platform: Platform, position: Position, fontSize: number): Check {
  const zones = ZONES[platform] ?? ZONES.tiktok;
  const size = Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(Number(fontSize) || 36)));
  const rows = cues.map((cue) => {
    const box = captionBox(position, size, cue.lines.length);
    const hit = zones.filter((z) => overlap(box, z) > 0);
    return { cue, box, zones: hit, fix: hit.length ? suggestFix(box, hit) : { dx: 0, dy: 0, text: "" } };
  });
  const coveredRows = rows.filter((r) => r.zones.length);
  return { platform, position, fontSize: size, cues: cues.length, covered: coveredRows.length, rows: coveredRows, allRows: rows, zones };
}

export const zoneLabel = (id: string) => id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/** Plain-text report a visitor can paste into their editor's notes. */
export function reportText(check: Check): string {
  const head = `${check.covered} covered of ${check.cues} cues on ${check.platform} at ${check.position}, ${check.fontSize} px`;
  if (!check.covered) return head;
  return [head, ...check.rows.map((r) => `${r.cue.startText}–${r.cue.endText}  ${r.cue.lines.join(" ").slice(0, 60)}  ${r.zones.map((z) => zoneLabel(z.id)).join(", ")}: ${r.fix.text}`)].join("\n");
}

/** Split a fix's text ("move left 32 px") into its direction and pixels, so pages can word it in their own language. */
export function fixParts(text: string): { dir: "Left" | "Right" | "Up" | "Down"; px: number } | null {
  const m = /^move (left|right|up|down) (\d+) px$/.exec(text);
  return m ? { dir: (m[1][0].toUpperCase() + m[1].slice(1)) as "Left" | "Right" | "Up" | "Down", px: Number(m[2]) } : null;
}

/**
 * The corrected SRT: every covered cue keeps its number and timing and gains SubRip override tags
 * ({\an2}{\pos(x,y)}, the SSA-style tags VLC, mpV, ffmpeg's subtitles filter and players built on libass
 * read in .srt files) that pin its caption box to the suggested position. Cues that were clear are written
 * unchanged. `lines` are the cue's original text lines.
 */
export function exportFixedSrt(check: Check): string {
  const lines: string[] = [];
  check.allRows.forEach((r, i) => {
    const moved = { x: r.box.x + (r.fix.dx ?? 0), y: r.box.y + (r.fix.dy ?? 0), w: r.box.w, h: r.box.h };
    const tag = r.zones.length && ((r.fix.dx ?? 0) || (r.fix.dy ?? 0))
      ? r.fix.dy < 0
        ? `{\\an8}{\\pos(${Math.round(moved.x + moved.w / 2)},${Math.round(moved.y)})}`
        : r.fix.dy > 0
          ? `{\\an2}{\\pos(${Math.round(moved.x + moved.w / 2)},${Math.round(moved.y + moved.h)})}`
          : r.fix.dx < 0
            ? `{\\an4}{\\pos(${Math.round(moved.x)},${Math.round(moved.y + moved.h / 2)})}`
            : `{\\an6}{\\pos(${Math.round(moved.x + moved.w)},${Math.round(moved.y + moved.h / 2)})}`
      : "";
    lines.push(String(i + 1), `${r.cue.startText} --> ${r.cue.endText}`, ...(tag ? [`${tag}${r.cue.lines[0]}`, ...r.cue.lines.slice(1)] : r.cue.lines), "");
  });
  return lines.join("\n").trimEnd() + "\n";
}
