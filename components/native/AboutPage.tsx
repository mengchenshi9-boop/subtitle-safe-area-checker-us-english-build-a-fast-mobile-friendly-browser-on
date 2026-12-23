import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

/** /about/: the trust page, in the methodology guide's family (same ArticlePage, header and footer). */
export default function AboutPage(props: NativeRouteProps) {
  const ctas = ((props.content as { ctas?: { label?: string; text?: string; url?: string; href?: string; primary?: boolean }[] })?.ctas ?? [])
    .map((c) => ({ label: c.label ?? c.text ?? "", href: c.href ?? c.url ?? "", primary: Boolean(c.primary) }))
    .filter((c) => c.label && c.href);
  return (
    <ArticlePage
      {...props}
      faqTitle="About the checker"
      actions={ctas}
      closing={
        <>
          <Link className="ss-button ss-button-primary" href="/guides/safe-zone-checker-methodology/">Read the methodology</Link>
          <Link className="ss-button ss-button-secondary" href="/guides/safe-zone-update-recheck/">Safe zone updates: recheck after an app update</Link>
          <Link className="ss-button ss-button-secondary" href="/">Check your SRT</Link>
        </>
      }
    />
  );
}
