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
export type SiteChromeConfig = SiteConfig;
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

export function SiteHeader({ config }: { config: SiteConfig; currentPath?: string }) {
  const brandName = config.brandName;
  const brandLogo = config.brandLogo;
  const language = config.language ?? "en";
  const nav = linksOf(config.nav);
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

export function SiteFooter({ config }: { config: SiteConfig }) {
  const footerNote = config.footerNote ?? ""; const language = config.language ?? "en";
  const footerGroups = groupsOf(config.footerGroups);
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

export function PageShell({ config, children }: { config: SiteConfig; children: ReactNode }) {
  return (
    <div className="ss-shell">
      <SkipLink language={config.language ?? "en"} />
      <SiteHeader config={config} />
      <main id="main">{children}</main>
      <SiteFooter config={config} />
    </div>
  );
}
