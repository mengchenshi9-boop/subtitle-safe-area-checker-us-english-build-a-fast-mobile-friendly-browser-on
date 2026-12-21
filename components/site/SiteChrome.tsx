"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand, Footer, Header } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

export type NavLink = { label: string; href: string };
export type FooterGroup = { title: string; links: NavLink[] };
type RawLink = { label?: string; href: string };
type RawGroup = { title?: string; links?: RawLink[] };
export type SiteChromeConfig = { nav?: RawLink[] | null; footerGroups?: RawGroup[] | null; brandName?: string | null; brandLogo?: string | null; footerNote?: string | null; language?: string | null; publicSalesAllowed?: boolean };
const linksOf = (list?: RawLink[] | null, fallback = ""): NavLink[] => (list ?? []).filter((l) => l && l.href).map((l) => ({ label: l.label ?? fallback, href: l.href }));
const groupsOf = (groups?: RawGroup[] | null): FooterGroup[] => (groups ?? []).filter((g) => g && g.links?.length).map((g) => ({ title: g.title ?? "", links: linksOf(g.links) }));

const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" width="28" height="28">
    <rect x="7" y="2" width="18" height="28" rx="4" fill="#16211c" stroke="#ffd23f" strokeWidth="2" />
    <rect x="10" y="21" width="12" height="5" rx="1" fill="#ffd23f" />
  </svg>
);

function navLinks(links: NavLink[], pathname: string) {
  return links.map((link) => (
    <a key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined}>{link.label}</a>
  ));
}

export function SiteHeader(p: { config: SiteConfig; currentPath?: string } | SiteChromeConfig) {
  const raw = ("config" in p ? p.config : p) as SiteChromeConfig;
  const { brandName, brandLogo } = raw; const language = raw.language ?? "en";
  const nav = linksOf(raw.nav);
  const t = uiStringsFor(language);
  const brandNode = <Brand name={brandName} logo={brandLogo ? <img className="brand-logo" src={brandLogo} alt="" width={28} height={28} /> : <Logo />} />;
  const pathname = usePathname().replace(/\/$/, "") + "/";
  return (
    <Header
      brand={brandNode}
      links={navLinks(nav, pathname)}
      menuLabel={t.menuLabel}
    />
  );
}

export function SiteFooter(p: { config: SiteConfig } | SiteChromeConfig) {
  const raw = ("config" in p ? p.config : p) as SiteChromeConfig;
  const footerNote = raw.footerNote ?? ""; const language = raw.language ?? "en";
  const footerGroups = groupsOf(raw.footerGroups);
  const t = uiStringsFor(language);
  const smallNode = <>{footerNote}</>;
  return (
    <Footer smallprint={smallNode}>
      <div className="ss-footer-groups">{footerGroups.map((group) => (
        <nav key={group.title} aria-label={group.title}>
          <p className="ss-footer-title">{group.title}</p>
          {group.links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
        </nav>
      ))}</div>
    </Footer>
  );
}

export function SkipLink({ language = "en" }: { language?: string }) {
  const t = uiStringsFor(language);
  return <a className="ss-skip" href="#main">{t.skipToContent}</a>;
}

export function PageShell({ config, children }: { config: SiteChromeConfig & { language?: string }; children: ReactNode }) {
  const common = { ...config, language: config.language ?? "en" };
  return (
    <div className="ss-shell">
      <SkipLink language={common.language} />
      <SiteHeader {...common} />
      <main id="main">{children}</main>
      <SiteFooter {...common} />
    </div>
  );
}

export function SiteFooterConfig(p: { config: SiteChromeConfig }) { return SiteFooter(p.config); }
