import { FRAME, PLATFORM_IDS, ZONES, zoneLabel } from "@/lib/srt-safe-area";

const PLATFORM_NAMES: Record<string, string> = { tiktok: "TikTok", reels: "Instagram Reels", shorts: "YouTube Shorts", story: "Story" };

/** The methodology page's figure: each platform's zones read straight from the engine's ZONES table. */
export function ZoneTable() {
  const rows = PLATFORM_IDS.flatMap((id) =>
    ZONES[id].map((z) => [
      PLATFORM_NAMES[id],
      zoneLabel(z.id),
      `x ${z.x}, y ${z.y}`,
      `${z.w} x ${z.h}`,
      z.y + z.h >= FRAME.height ? "to the bottom edge" : z.x + z.w >= FRAME.width ? "to the right edge" : z.y === 0 ? "from the top edge" : "inside the frame",
    ]),
  );
  return (
    <table className="za-table" data-zone-table>
      <thead>
        <tr>
          <th scope="col">Platform</th>
          <th scope="col">Zone</th>
          <th scope="col">Top-left corner</th>
          <th scope="col">Size (px)</th>
          <th scope="col">Reaches</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((cell, c) => (c === 0 ? <th key={c} scope="row">{cell}</th> : <td key={c}>{cell}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Four frames at a tenth size: zones shaded, the default bottom caption box (36 px, two lines) outlined. */
export function ZoneFrames() {
  return (
    <div className="za-diagram" role="img" aria-label="Four phone frames showing where TikTok, Instagram Reels, YouTube Shorts and Story keep their interface: a strip along the top, buttons down the right, and a bar along the bottom, with a default bottom caption box inside the covered bar.">
      {PLATFORM_IDS.map((id) => (
        <figure key={id}>
          <svg viewBox="0 0 1080 1920" width="108" height="192" aria-hidden="true">
            <rect x="0" y="0" width="1080" height="1920" fill="var(--surface-alt)" rx="48" />
            {ZONES[id].map((z) => (
              <rect key={z.id} x={z.x} y={z.y} width={z.w} height={z.h} fill="var(--warn)" opacity="0.4">
                <title>{zoneLabel(z.id)}</title>
              </rect>
            ))}
            <rect x="108" y="1506" width="864" height="94" fill="none" stroke="var(--accent)" strokeWidth="14" strokeDasharray="40 24" />
          </svg>
          <figcaption>{PLATFORM_NAMES[id]}</figcaption>
        </figure>
      ))}
    </div>
  );
}
