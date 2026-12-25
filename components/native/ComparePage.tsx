import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

/** /safe-zone-checkers-compared/: the comparison page, in the methodology guide's family (same ArticlePage, header and footer). */
export default function ComparePage(props: NativeRouteProps) {
  return (
    <ArticlePage
      {...props}
      faqTitle="Comparison questions"
      closing={<><Link className="ss-button ss-button-primary" href="/">Check your SRT</Link><Link className="ss-button ss-button-secondary" href="/updates/">Safe zone updates</Link></>}
    />
  );
}
