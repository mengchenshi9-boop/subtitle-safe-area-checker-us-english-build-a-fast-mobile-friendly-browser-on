"use client";

import { useState } from "react";
import { check, parseSrt, zoneLabel } from "@/lib/srt-safe-area";

const original = `1
00:00:01,200 --> 00:00:03,800
Wet the filter first.

2
00:00:24,500 --> 00:00:28,000
Pour in small circles.
Stop at 250 grams.`;

function replay(text: string) {
  try {
    const cues = parseSrt(text);
    if (cues.length !== 2 || text.trim().split(/\n{2,}/).length !== 2 ||
      cues.some(c => c.end <= c.start || c.lines.some(line => !line || line.includes("-->")))) return null;
    return check(cues, "tiktok", "bottom", 36);
  } catch {
    return null;
  }
}

export default function UpdateSample() {
  const [text, setText] = useState(original);
  const result = replay(text);
  return (
    <div className="ssc-form">
      <label htmlFor="coffee-srt">Editable SRT · TikTok · Bottom · 36 px</label>
      <p id="sample-help">Edit either cue to update the result here in your browser. Keep two timed blocks. The walkthrough below uses the original.</p>
      <textarea id="coffee-srt" rows={9} spellCheck={false} aria-describedby="sample-help" aria-invalid={!result} value={text} onChange={e => setText(e.target.value)} />
      <button type="button" className="ss-button ss-button-secondary" disabled={text === original} onClick={() => setText(original)}>Restore original SRT</button>
      <div role="status" aria-atomic="true">
        {result ? <>
          <strong>{text === original ? "Original" : "Edited"} · {result.covered} covered of {result.cues} cues</strong>
          <div className="ss-scroll">
            <table className="ss-table">
              <caption>Estimated overlap and suggested move</caption>
              <thead><tr><th scope="col">Start – end</th><th scope="col">Box height</th><th scope="col">Result</th></tr></thead>
              <tbody>{result.allRows.map(({cue, box, zones, fix}) => (
                <tr key={cue.index}><th scope="row">{cue.startText} – {cue.endText}</th><td>{box.h} px</td><td>{zones.length ? `${zones.map(z => zoneLabel(z.id)).join(", ")}: ${fix.text === "none" ? "no move found" : fix.text}` : "Clear"}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </> : <p>Sample not checked. Separate two cues with a blank line. Give each a start time, an arrow (--&gt;), a later end time and a line of text.</p>}
      </div>
    </div>
  );
}
