import type { ReactNode } from "react";
import Link from "next/link";

/** Approved copy with its markdown links ([text](href)) kept live. */
export function Copy({ text }: { text?: string }) {
  if (!text) return null;
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const href = m[2];
    parts.push(href.startsWith("/") ? <Link key={k++} href={href}>{m[1]}</Link> : <a key={k++} href={href} rel="noopener noreferrer">{m[1]}</a>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <p>{parts}</p>;
}

export function ClosingToTool({ label }: { label: string }) {
  return <Link className="ss-button ss-button-primary" href="#checker">{label}</Link>;
}

export function PageFaq({ content, id = "faq", title = "Questions" }: { content: { faq?: { question: string; answer: string }[] }; id?: string; title?: string }) {
  const items = content.faq ?? [];
  if (!items.length) return null;
  return (
    <section className="ss-section ss-lines" aria-labelledby={`${id}-title`} id={id}>
      <div className="ss-container">
        <div className="ss-head"><h2 id={`${id}-title`}>{title}</h2></div>
        <div className="ss-faq">
          {items.map((f, i) => (
            <details key={i} className="ss-faq-item">
              <summary>{f.question}</summary>
              <div className="ss-faq-answer"><Copy text={f.answer} /></div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
