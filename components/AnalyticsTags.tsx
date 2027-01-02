"use client";

import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

// The vendors' own globals. No other address is named here: every src below is
// one of the vendor bootstraps the plan allows.
type TagWindow = Window & {
  dataLayer: unknown[];
  gtag: (...args: unknown[]) => void;
  clarity?: (() => void) & { q?: unknown[][] };
  __shipsiteAnalytics?: boolean;
};

function load(src: string, attrs: Record<string, string> = {}) {
  if ([...document.head.querySelectorAll("script[src]")].some((s) => s.getAttribute("src") === src)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

function loadTags(tags: NonNullable<typeof siteConfig.analyticsTags>) {
  const w = window as unknown as TagWindow;
  if (w.__shipsiteAnalytics) return;
  w.__shipsiteAnalytics = true;

  const { ga4, clarity, gtm, cloudflare, plausible } = tags;
  if (ga4) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function (...args: unknown[]) { w.dataLayer.push(args); };
    w.gtag("js", new Date());
    w.gtag("config", ga4);
    load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
  }
  if (clarity) {
    w.clarity = w.clarity || function (...args: unknown[]) { (w.clarity!.q = w.clarity!.q || []).push(args); };
    load(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
  }
  if (gtm) {
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    load(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
  }
  if (cloudflare) {
    load("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: cloudflare }) });
  }
  const src = plausible?.src;
  if (src) {
    try {
      if (new URL(src).protocol === "https:") load(src, plausible?.domain ? { "data-domain": plausible.domain } : {});
    } catch { /* invalid URL: skipped */ }
  }
}

// The one recorded production host (Shipsite's production record). Exact
// match on purpose, never a wildcard: the loaders may run only here, so
// hosted previews (shipsite-preview.dev, *-preview workers.dev), local dev
// servers and every other origin stay synthetic even when they serve a
// production-marked bundle.
const PRODUCTION_HOST = "subtitle-safe-area-checker-us-english-bui.mengchenshi9.workers.dev";

/** Renders nothing; only the production build on the recorded production host appends the analytics tags from siteConfig.analyticsTags. */
export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (window.location.hostname !== PRODUCTION_HOST) return;
    if (!siteConfig.analyticsTags) return;
    loadTags(siteConfig.analyticsTags);
  }, []);
  return null;
}
