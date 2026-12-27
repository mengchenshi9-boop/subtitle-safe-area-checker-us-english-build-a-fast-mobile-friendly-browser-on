"use client";

import { useState } from "react";

const original = "How to pack a tent in five minutes";
const timing = "1\n00:00:01,000 --> 00:00:04,000\n";

export function TentFrame() {
  const [line, setLine] = useState(original);
  return <figure className="ss-figure ss-set">
    <div className="ss-cards" data-columns="2">
      <div className="ss-flow">
        <h3>Editable SRT cue</h3>
        <pre>{timing}</pre>
        <label htmlFor="tent-line">Caption text</label>
        <input id="tent-line" value={line} maxLength={34} onChange={e => setLine(e.target.value)} />
        <a download="tent.srt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(timing + line + "\n\n")}`} hidden={!line.trim()}>Download tent.srt</a>
        {line === original ? <p>Original cue · TikTok · Bottom · 36 px<br/><a href="/#checker">00:00:01,000 · move left 32 px</a></p> : <button type="button" className="ss-button ss-button-secondary" onClick={() => setLine(original)}>Restore original cue</button>}
        <p>Editing the line changes the illustration and download only. Run the file in the checker for a new result.</p>
      </div>
      <div>
        <h3>Illustrative frame at 00:00:01,000</h3>
        <svg viewBox="0 0 1080 1920" width="243" role="img" aria-label={`Original campsite illustration before any move. Caption: ${line}`}>
          <rect width="1080" height="1920" fill="#f8d9ad"/>
          <circle cx="730" cy="550" r="190" fill="#ff8255"/>
          <path fill="#487678" d="M0 830L360 430 820 900 1080 720V1920H0Z"/>
          <path fill="#183941" d="M0 940L300 1090 1080 800V1920H0Z"/>
          <path fill="#f5a23d" d="M100 1360L395 880 790 920 1010 1320Z"/>
          <path fill="#e96a35" d="M100 1360L395 880 680 1335Z"/>
          <path fill="#122935" d="M240 1352L395 960 520 1340Z"/>
          <rect x="940" y="1480" width="140" height="200" fill="#92372a" stroke="#ffc397" strokeWidth="6"/>
          <rect x="108" y="1553" width="864" height="47" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="10 7"/>
          <text x="540" y="1589" fontFamily="sans-serif" fontSize="36" fill="white" textAnchor="middle">{line}</text>
        </svg>
      </div>
    </div>
    <figcaption>Rendered locally, not an actual platform upload. The dashed line marks the estimated caption box. The shaded block marks the modeled sound disc zone.</figcaption>
  </figure>;
}
