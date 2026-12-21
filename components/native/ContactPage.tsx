"use client";

import { useState, type FormEvent } from "react";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy, PageFaq } from "@/components/site/Copy";
import { Section, Points } from "@/components/Layout";
import { uiStringsFor, formatMessage, namesList } from "@/lib/ui-strings";
import styles from "./Contact.module.css";

export default function ContactPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language || "en");
  const sections = (content.sections ?? []) as { id: string; title: string; body?: string; items?: { title?: string; body?: string }[] }[];
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
    async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setStatus(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(data)) });
      const json = await res.json().catch(() => ({}));
      if (res.ok) { setStatus(t.contactSent); form.reset(); }
      else setStatus(json?.error === "invalid_input" ? t.contactInvalid : t.contactFailed);
    } catch { setStatus(t.contactFailed); }
    setPending(false);
  }
  return (
    <div className="ss-shell">
      <a className="ss-skip" href="#main">{t.skipToContent}</a>
      <SiteHeader config={config} />
      <main id="main">
        <header className="ss-section ss-lines ss-band article-head">
          <div className="ss-container">
            <h1>{content.h1}</h1>
            <Copy text={content.heroText} />
            <p className={styles.retention}>{t.contactRetention}</p>
          </div>
        </header>
        <Section id="form" title={t.contactFormTitle}>
          <form className={styles.form} data-shipsite-contact onSubmit={submit}>
            <label className={styles.label} htmlFor="contact-kind">{t.contactKindLabel}</label>
            <select id="contact-kind" name="kind" className={styles.control}>
              {namesList(t, "contactKindList").map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <label className={styles.label} htmlFor="contact-email">{t.contactEmail}</label>
            <input id="contact-email" className={styles.control} type="email" name="email" required autoComplete="email" />
            <label className={styles.label} htmlFor="contact-message">{t.contactMessage}</label>
            <textarea id="contact-message" className={styles.control} name="message" rows={7} required minLength={10} />
            <button className="ss-button ss-button-primary" type="submit" disabled={pending} aria-busy={pending}>{pending ? t.contactSending : t.contactSend}</button>
            <p data-shipsite-status role="status" aria-live="polite">{status}</p>
          </form>
        </Section>
        {sections.map((s, i) => (
          <Section key={s.id} id={s.id} title={s.title} band={i % 2 === 0}>
            <Copy text={s.body} />
            {s.items?.length ? <Points items={s.items.map((it) => ({ title: it.title, text: it.body }))} /> : null}
          </Section>
        ))}
        <PageFaq content={content} />
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
