import type { ReactNode } from "react";
import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy, ClosingToTool, PageFaq } from "@/components/site/Copy";
import { Section, Points, Closing, Faq } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { inline } from "@/components/Layout";

type Block = { id: string; title: string; body?: string; items?: { title?: string; body?: string }[]; steps?: { title?: string; body?: string }[] };

/** A page whose sections are reading blocks: heading, prose, optional points; one closing action back to the tool. */
export function ArticlePage({ content, config, lead, faqTitle, closingLabel = "Check my captions", extra, closing, figures, actions }: NativeRouteProps & { lead?: string; faqTitle?: string; closingLabel?: string; extra?: ReactNode; closing?: ReactNode; /** A figure or table placed inside the section whose id is the key. */ figures?: Record<string, ReactNode>; /** The page's own call-to-action buttons, under its lead. */ actions?: { label: string; href: string; primary?: boolean }[] }) {
  const t = uiStringsFor(config.language || "en");
  const sections = (content.sections ?? []) as Block[];
  const closingAction = closing ?? <ClosingToTool label={closingLabel} />;
  const last = sections[sections.length - 1];
  return (
    <div className="ss-shell">
      <a className="ss-skip" href="#main">{t.skipToContent}</a>
      <SiteHeader config={config} />
      <div className="ss-page">
        <header className="ss-section ss-lines ss-band article-head">
          <div className="ss-container">
            <h1>{content.h1}</h1>
            <Copy text={lead ?? content.heroText} />
            {actions?.length ? (
              <div className="ss-closing-action">
                {actions.map((a) => (
                  <Link key={a.href} className={`ss-button ${a.primary ? "ss-button-primary" : "ss-button-secondary"}`} href={a.href}>{a.label}</Link>
                ))}
              </div>
            ) : null}
          </div>
        </header>
        {extra}
        {sections.slice(0, -1).map((s, i) => (
          <Section key={s.id} id={s.id} title={s.title} band={i % 2 === 1}>
            <Copy text={s.body} />
            {s.items?.length ? <Points items={s.items.map((it) => ({ title: it.title, text: it.body }))} /> : null}
            {figures?.[s.id]}
          </Section>
        ))}
        <PageFaq content={content} title={faqTitle} />
        {last ? <Closing id={last.id} title={last.title} line={inline(last.body ?? "")} action={closingAction} /> : null}
      </div>
      <SiteFooter config={config} />
    </div>
  );
}

export { Faq };
