import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";
import { Section } from "@/components/Layout";
import { Copy } from "@/components/site/Copy";
import { TentFrame } from "./TentFrame";

type Comparison = { id: string; title: string; body: string; items: { title: string; body: string }[] };

export default function ComparePage({ route, content, config }: NativeRouteProps) {
  const sections = content.sections as Comparison[];
  return <ArticlePage route={route} config={config} content={{ ...content, sections: [] }} extra={<>
    {sections.map((s, i) => (
      <Section key={s.id} id={s.id} title={s.title} band={i === 1} className="ss-set">
        <Copy text={s.body} />
        {s.id === "table" && <TentFrame />}
        <div className="ss-cards" data-columns="2">
          {s.items.map(item => <div className="ss-flow" key={item.title}>
            <h3>{item.title}</h3>
            <Copy text={item.body} />
          </div>)}
        </div>
        {i === sections.length - 1 && <div className="ss-closing-action">
          <Link className="ss-button ss-button-primary" href="/">Check your SRT</Link>
          <Link className="ss-button ss-button-secondary" href="/updates/">Safe zone updates</Link>
        </div>}
      </Section>
    ))}
  </>} />;
}
