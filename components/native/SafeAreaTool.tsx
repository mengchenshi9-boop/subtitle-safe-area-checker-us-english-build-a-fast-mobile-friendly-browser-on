"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Dropzone, Field, Fields, PrimaryAction, ToolFrame } from "@/components/Layout";
import { formatMessage, namesList, type UiStrings } from "@/lib/ui-strings";
import { check, parseSrt, fixParts, exportFixedSrt, ZONES, type Check, type Cue, type Platform, type Position } from "@/lib/srt-safe-area";

type Status = "idle" | "working" | "result" | "error";

export function SafeAreaTool({ t, language }: { t: UiStrings; language: string }) {
  const [fileName, setFileName] = useState("");
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [position, setPosition] = useState<Position>("bottom");
  const [fontSize, setFontSize] = useState(36);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const platforms = namesList(t, "platformNames");
  const positions = namesList(t, "positionNames");
  const zoneNames: Record<string, string> = {
    "top-bar": t.zoneTopBar,
    "side-actions": t.zoneSideActions,
    "caption-bar": t.zoneCaptionBar,
    "sound-disc": t.zoneSoundDisc,
    "bottom-bar": t.zoneBottomBar,
    "reply-bar": t.zoneReplyBar,
  };
  const fixLabel = (fix: { text: string }) => { const p = fixParts(fix.text); return !p ? t.noFix : formatMessage(t[`fix${p.dir}`], { n: p.px }); };
  const report = (c: Check) => [formatMessage(t.summary, { covered: c.covered, cues: c.cues, platform: platformName(c.platform), position: c.position, size: c.fontSize }), ...c.rows.filter((r) => r.fix.text !== "none").map((r) => `${r.cue.startText}–${r.cue.endText}  ${r.cue.lines.join(" ").slice(0, 60)}  ${r.zones.map((z) => zoneNames[z.id] ?? z.id).join(", ")}: ${fixLabel(r.fix)}`)].join("\n");
  const platformName = (id: string) => platforms[["tiktok", "reels", "shorts", "story"].indexOf(id)] ?? id;
  const positionName = (id: string) => positions[["bottom", "center", "top"].indexOf(id)] ?? id;

  const result: Check | null = useMemo(() => (cues ? check(cues, platform, position, fontSize) : null), [cues, platform, position, fontSize]);

  useEffect(() => {
    if (!cues) return;
    const out = document.querySelector("[data-tool-output]");
    if (out && status === "result") out.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [cues, status]);

  async function readFile(file: File | undefined) {
    if (!file) return;
    setNote(null);
    setCues(null);
    setStatus("working");
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseSrt(text);
      setFileName(file.name);
      setCues(parsed);
      setStatus("result");
    } catch (err) {
      setFileName(file.name);
      setStatus("error");
      setError(t.fileInvalid);
    }
  }

  const onFile = (event: ChangeEvent<HTMLInputElement>) => void readFile(event.target.files?.[0]);
  const [over, setOver] = useState(false);
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    void readFile(event.dataTransfer.files?.[0]);
  };

  const summary = result ? formatMessage(t.summary, { covered: result.covered, cues: result.cues, platform: platformName(result.platform), position: positionName(result.position), size: result.fontSize }) : "";
  const idleHint = result ? null : summary;

  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function copyList() {
    if (!result) return;
    navigator.clipboard?.writeText(report(result)).then(
      () => setNote(t.copied),
      () => setNote(t.copyFailed),
    );
  }

  function downloadSrt() {
    if (!result) return;
    download(new Blob([exportFixedSrt(result)], { type: "application/x-subrip;charset=utf-8" }), `${fileName.replace(/\.srt$/i, "") || "captions"}-safe.srt`);
  }

  function downloadText() {
    if (result) download(new Blob([report(result)], { type: "text/plain;charset=utf-8" }), `${fileName.replace(/\.srt$/i, "") || "captions"}-fix.txt`);
  }

  function downloadPng() {
    if (!result) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 1080, 1920);
    for (const zone of result.zones) {
      ctx.fillStyle = "rgba(255,59,48,0.38)";
      ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 44px sans-serif";
      ctx.fillText(zoneNames[zone.id] ?? zone.id, zone.x + 24, zone.y + 60);
    }
    for (const row of result.rows) {
      ctx.fillStyle = "rgba(255,210,63,0.9)";
      ctx.strokeStyle = "#10241D";
      ctx.lineWidth = 6;
      ctx.fillRect(row.box.x, row.box.y, row.box.w, row.box.h);
      ctx.strokeRect(row.box.x, row.box.y, row.box.w, row.box.h);
      ctx.fillStyle = "#10241D";
      ctx.font = `${result.fontSize}px sans-serif`;
      ctx.textAlign = "center";
      row.cue.lines.forEach((line, i) => ctx.fillText(line, 540, row.box.y + result.fontSize * (i + 0.9)));
      ctx.textAlign = "left";
    }
    canvas.toBlob((blob) => blob && download(blob, `${fileName.replace(/\.srt$/i, "") || "captions"}-${result.platform}-overlay.png`), "image/png");
  }

  const busy = status === "working";
  const state: ToolFrameProps["state"] = status === "idle" ? "idle" : status === "error" ? "error" : status === "working" ? "working" : "result";

  return (
    <div data-capability="srt-safe-area-check" data-operation="tool-spec" data-state={state} data-error={status === "error" ? "invalid_file" : undefined}>
      <ToolFrame id="checker" label={t.toolLabel} state={state} error={status === "error" ? "invalid_file" : undefined}
        input={
          <form className="ssac-form" noValidate onSubmit={(e) => { e.preventDefault(); void readFile(fileRef.current?.files?.[0]); }}>
            <div className="ssac-drop-wrap" data-primary-upload="" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); onDrop(e); }}>
            <Dropzone className="ssac-drop" over={over}
              file={<input ref={fileRef} type="file" accept=".srt,text/plain" data-tool-input="ssacf" aria-label={t.chooseFile} onChange={onFile} />}
              choose={t.chooseFile}>
              <p className="ssac-file-title">{t.fileTitle}</p>
              <p className="ssac-file-hint">{t.fileHint}</p>
            </Dropzone></div>
            {status === "error" && error ? <p className="ssac-error" role="alert">{error}</p> : null}
            <Fields columns={3}>
              <Field label={t.platform} htmlFor="ssacp">
                <select id="ssacp" data-tool-input="ssacp" value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
                  {(["tiktok", "reels", "shorts", "story"] as Platform[]).map((id, i) => <option key={id} value={id}>{platforms[i] ?? id}</option>)}
                </select>
              </Field>
              <Field label={t.position} htmlFor="ssacpos">
                <select id="ssacpos" data-tool-input="ssacpos" value={position} onChange={(e) => setPosition(e.target.value as Position)}>
                  {(["bottom", "center", "top"] as Position[]).map((id, i) => <option key={id} value={id}>{positions[i] ?? id}</option>)}
                </select>
              </Field>
              <Field label={t.fontSize} htmlFor="ssacfs">
                <input id="ssacfs" type="number" inputMode="numeric" min={16} max={72} step={1} placeholder="36" data-tool-input="ssacfs" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} />
              </Field>
            </Fields>
            <PrimaryAction type="submit" aria-busy={busy || undefined} disabled={busy} onClick={() => { if (!cues && !fileName) void readFile(fileRef.current?.files?.[0]); }}>
              {busy ? t.reading : t.check}
            </PrimaryAction>
          </form>
        }
        result={
          <div className="ssac-result">
          <div className="ssac-out-wrap">
            <svg className="ssac-frame" viewBox="0 0 1080 1920" role="img" aria-label={formatMessage(t.frameAlt, { platform: platformName(result ? result.platform : platform) })}>
              {(result ? result.zones : ZONES[platform]).map((z) => <rect key={z.id} className="ssac-zone" x={z.x} y={z.y} width={z.w} height={z.h} />)}
              {result ? result.rows.slice(0, 60).map((row) => <rect key={row.cue.index} className={"ssac-box" + (row.fix.text === "none" ? "" : " is-covered")} x={row.box.x} y={row.box.y} width={row.box.w} height={row.box.h} />) : null}
            </svg>
            <div className="ssac-out" data-tool-output="report" data-state={status === "error" ? "error" : result ? "result" : "idle"} aria-live="polite">
              {result ? <p className="ssac-summary">{summary}</p> : <p className="ssac-legend">{formatMessage(t.legendZones, { platform: platformName(platform) })}.</p>}
            </div>
          </div>
          {result ? (
          <div className="ssac-report">
            {result.rows.length ? (
              <table className="ssac-table">
                <thead><tr><th>{t.colTime}</th><th>{t.colCue}</th><th>{t.colZone}</th><th>{t.colFix}</th></tr></thead>
                <tbody>
                  {result.rows.map((row) => (
                    <tr key={row.cue.index}>
                      <td>{row.cue.startText}</td>
                      <td>{row.cue.lines.join(" ")}</td>
                      <td>{row.zones.map((z) => zoneNames[z.id] ?? z.id).join(", ")}</td>
                      <td>{fixLabel(row.fix)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p>{formatMessage(t.allClear, { platform: platformName(result.platform) })}</p>}
            <div className="ssac-actions">
              <button type="button" className="ss-button ss-button-secondary" onClick={copyList}>{t.copyList}</button>
              <button type="button" className="ss-button" onClick={downloadSrt} disabled={!result}>{t.downloadSrt}</button>
              <button type="button" onClick={downloadText}>{t.downloadText}</button>
              <button type="button" className="ss-button ss-button-secondary" onClick={downloadPng}>{t.downloadPng}</button>
              {note ? <p className="ssac-note" role="status">{note}</p> : null}
              <p className="ssac-feedback">
                <a href="/contact/">{t.feedbackInvite}</a>
              </p>
            </div>
          </div>
          ) : null}
          </div>
        }>
      </ToolFrame>

    </div>
  );
}

type ToolFrameProps = { state?: "idle" | "working" | "success" | "result" | "error" };
