"use client";

import type { NativeRouteProps } from "@/components/native/registry";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SafeAreaTool } from "@/components/native/SafeAreaTool";
import { Copy, ClosingToTool, PageFaq } from "@/components/site/Copy";
import { HeroTool, Section, Points, Closing } from "@/components/Layout";
import { inline } from "@/components/Layout";
import { ZONES, PLATFORM_IDS, zoneLabel } from "@/lib/srt-safe-area";
import { uiStringsFor } from "@/lib/ui-strings";

type Block = {
  id: string; title: string; body?: string;
  items?: { title?: string; body?: string }[];
  steps?: { title?: string; body?: string }[];
  example?: { head: string[]; rows: string[][] };
  code?: string;
};

/** Four phone frames with the platforms' covered zones, drawn from the engine's own ZONES table, with a caption box where a 40 px two-line bottom caption sits. */
function ZoneDiagram() {
  return (
    <div className="za-diagram" role="img" aria-label="Four phone frames showing where TikTok, Reels, YouTube Shorts and Story keep their interface: a strip along the top, buttons down the right, and a bar along the bottom, with a bottom caption box inside the covered bar.">
      {PLATFORM_IDS.map((id) => (
        <figure key={id}>
          <svg viewBox="0 0 1080 1920" width="108" height="192" aria-hidden="true">
            <rect x="0" y="0" width="1080" height="1920" fill="var(--surface-alt)" rx="48" />
            {ZONES[id].map((z) => <rect key={z.id} x={z.x} y={z.y} width={z.w} height={z.h} fill="var(--warn)" opacity="0.4"><title>{zoneLabel(z.id)}</title></rect>)}
            <rect x="108" y="1516" width="864" height="84" fill="none" stroke="var(--accent)" strokeWidth="14" strokeDasharray="40 24" />
          </svg>
          <figcaption>{zoneLabel(id)}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** A small table built from the content file; the layout wraps it in its own scrolling frame. */
function Example({ table }: { table: NonNullable<Block["example"]> }) {
  return (
    <table className="za-table">
      <thead><tr>{table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>
        {table.rows.map((r) => <tr key={r[0]}>{r.map((cell, i) => i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>)}</tr>)}
      </tbody>
    </table>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language || "en");
  const sections = (content.sections ?? []) as Block[];
  const toolLabel = content.ctas?.find((c) => c.primary)?.label ?? "Check my captions";
  const closingAction = <ClosingToTool label={toolLabel} />;
  return (
    <div className="ss-shell">
      <a className="ss-skip" href="#checker">{t.skipToContent}</a>
      <SiteHeader config={config} />
      <div className="ss-page">
        <HeroTool id="checker" title={content.h1} intro={content.heroText}>
          <SafeAreaTool t={t} language={config.language || "en"} />
        </HeroTool>
        {sections.map((s) => {
          const table = s.example ? <Example table={s.example} /> : null;
          const code = s.code ? <pre className="za-code"><code>{s.code}</code></pre> : null;
          if (s.steps?.length) {
            return (
              <Section key={s.id} id={s.id} title={s.title} aside={s.id === "how-it-works" ? <ZoneDiagram /> : undefined} band={s.id !== "how-it-works"}>
                <Copy text={s.body} />
                <Points ordered items={s.steps.map((p) => ({ title: p.title, text: p.body }))} />
                {table}
                {code}
              </Section>
            );
          }
          if (s.items?.length) {
            return (
              <Section key={s.id} id={s.id} title={s.title} aside={s.id === "limits" ? undefined : s.id === "platforms" ? <ZoneDiagram /> : undefined} band>
                <Copy text={s.body} />
                {table}
                <Points items={s.items.map((i) => ({ title: i.title, text: i.body }))} />
              </Section>
            );
          }
          return (
            <section key={s.id}>
              <PageFaq content={content} />
              <Closing id={s.id} title={s.title} line={inline(s.body ?? "")} action={closingAction} />
            </section>
          );
        })}
      </div>
      <SiteFooter config={config} />
    </div>
  );
}
