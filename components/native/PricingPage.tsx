"use client";

import { useState } from "react";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy, PageFaq } from "@/components/site/Copy";
import { Section, Closing, inline } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";

type Item = { title?: string; body?: string };
type Block = { id: string; title: string; body?: string; items?: Item[]; table?: { head?: string[]; columns?: string[]; rows?: { cells: (string | Item)[] }[]; caption?: string } };
type Period = "monthly" | "yearly";

const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Pro and Studio prices as the pricing contract sells them: $3 and $9 a month, $29 and $89 a year (billed yearly). */
const PLAN_PRICES: Record<string, { monthly: number; yearly: number; billed: number }> = {
  pro: { monthly: 3, yearly: 29, billed: 29 },
  studio: { monthly: 9, yearly: 89, billed: 89 },
};
const PERIOD_LABEL: Record<Period, string> = { monthly: "monthly", yearly: "yearly" };

function PlanCard({ id, name, body, period, price, billed, dataHidden, comingSoon, selling }: { id: string; name: string; body: string; period: Period; price: number; billed?: number; dataHidden?: boolean; comingSoon: string; selling: boolean }) {
  return (
    <article className="ss-plan" id={`plan-${id}-${period}`} data-plan={id} data-period={period} aria-hidden={dataHidden || undefined}>
      <h3 className="ss-plan-name">{name}</h3>
      {!selling ? <p className="ss-plan-soon">{comingSoon}</p> : null}
      <p className="ss-plan-price"><span className="ss-plan-amount">{money(price)}</span><span className="ss-plan-per">/ {PERIOD_LABEL[period]}</span></p>
      <p className="ss-plan-terms">{period === "yearly" && billed != null ? `billed yearly: ${money(billed)} a year` : period === "monthly" ? "billed monthly" : ""}</p>
      <p className="ss-plan-desc">{body}</p>
    </article>
  );
}

export default function PricingPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language || "en");
  const [period, setPeriod] = useState<Period>("monthly");
  const sections = (content.sections ?? []) as Block[];
  const plansSection = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const example = sections.find((s) => s.id === "example");
  const exampleHead = example?.table?.columns ?? [];
  const exampleRows = example?.table?.rows ?? [];
  const rest = sections.filter((s) => s.id !== "plans" && s.id !== "comparison" && s.id !== "trust" && s.id !== "example");
  const tail = sections.filter((s) => s.id === "trust");
  const selling = Boolean(config.publicSalesAllowed);
  const planItems = plansSection?.items ?? [];
  const free = planItems.find((i) => /free/i.test(i.title ?? ""));
  const paid = planItems.filter((i) => PLAN_PRICES[(i.title ?? "").toLowerCase()]);
  const head = comparison?.table?.head ?? comparison?.table?.columns ?? [];
  const rows = comparison?.table?.rows ?? [];
  return (
    <div className="ss-shell">
      <a className="ss-skip" href="#main">{t.skipToContent}</a>
      <SiteHeader config={config} />
      <main id="main">
        <header className="ss-section ss-band article-head">
          <div className="ss-container">
            <h1 className="text-display">{content.h1}</h1>
            <Copy text={content.heroText} />
            {!selling ? <p className="ss-note">{t.pricingSalesPaused}</p> : null}
          </div>
        </header>
        <Section id="plans" title={plansSection?.title ?? t.pricingPlansTitle}>
          <div className="pricing-toggle" role="group" aria-label={t.billingPeriod}>
            <button type="button" className="pricing-toggle-btn" data-period="monthly" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>{t.payMonthly}</button>
            <button type="button" className="pricing-toggle-btn" data-period="yearly" aria-pressed={period === "yearly"} onClick={() => setPeriod("yearly")}>{t.payYearly}</button>
          </div>
          <div className="ss-plans" data-period={period}>
            {free ? (
              <article className="ss-plan" data-plan="free" data-period="monthly">
                <h3 className="ss-plan-name">{free.title}</h3>
                <p className="ss-plan-price"><span className="ss-plan-amount">$0</span><span className="ss-plan-per">/ month</span></p>
                <p className="ss-plan-terms">no account needed</p>
                <p className="ss-plan-desc">{inline(free.body ?? "")}</p>
              </article>
            ) : null}
            {paid.map((p) => {
              const id = (p.title ?? "").toLowerCase().replace(/,.*/, "").trim();
              const prices = PLAN_PRICES[id];
              return (["monthly", "yearly"] as Period[]).map((per) => (
                <PlanCard key={`${id}-${per}`} id={id} name={id[0].toUpperCase() + id.slice(1)} body={(p.body ?? "").replace(/^\$[0-9.]+ a month\.?\s*/, "")} period={per} price={prices[per]} billed={prices.billed} dataHidden={per !== period} comingSoon={t.comingSoon} selling={selling} />
              ));
            })}
          </div>
          <p className="ss-note">{plansSection?.body}</p>
        </Section>
        {example ? (
          <Section id="example" title={example.title}>
            <Copy text={example.body} />
            <div className="ss-example">
              {example.items?.length ? (
                <ul className="ss-points">
                  {example.items.map((it, k) => <li key={k}><span><strong>{it.title}</strong>{it.body ? <> — {inline(it.body)}</> : null}</span></li>)}
                </ul>
              ) : null}
              <figure className="ss-example-frame" aria-label={example.table?.caption ?? example.title}>
                <div className="ss-example-phone">
                  <span className="ss-example-caption">This is the first caption line</span>
                </div>
                <figcaption>00:00:01,000 · move left 32 px</figcaption>
              </figure>
            </div>
            {exampleRows.length ? (
              <div className="ss-scroll">
                <table className="ss-table">
                  {example.table?.caption ? <caption>{example.table.caption}</caption> : null}
                  <thead><tr>{exampleHead.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
                  <tbody>
                    {exampleRows.map((r, i) => <tr key={i}>{r.cells.map((c, k) => <th key={k} scope={k === 0 ? "row" : undefined}>{typeof c === "string" ? inline(c) : c.title}</th>)}</tr>)}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Section>
        ) : null}
        {comparison ? (
          <Section id="comparison" title={comparison.title} band>
            <div className="ss-scroll">
              <table className="ss-table">
                <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r, i) => <tr key={i}>{r.cells.map((c, k) => <th key={k} scope={k === 0 ? "row" : undefined}>{typeof c === "string" ? inline(c) : <>{c.title}{c.body ? <> {inline(c.body)}</> : null}</>}</th>)}</tr>)}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}
        {rest.map((s, i) => (
          <Section key={s.id} id={s.id === "faq" ? "plan-questions-intro" : s.id} title={s.title} band={i % 2 === 1}>
            <Copy text={s.body} />
            {s.items?.length ? <ul className="ss-points">{s.items.map((it, k) => <li key={k}><strong>{it.title}</strong>{it.body ? <> — {inline(it.body)}</> : null}</li>)}</ul> : null}
          </Section>
        ))}
        <PageFaq content={content} title={t.pricingFaqTitle} />
        {tail.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            <Copy text={s.body} />
          </Section>
        ))}
        <Closing id="closing" title={t.closingTitle} line={t.closingLine} action={<a className="ss-button ss-button-primary" href="/">{t.closingBack}</a>} />
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
