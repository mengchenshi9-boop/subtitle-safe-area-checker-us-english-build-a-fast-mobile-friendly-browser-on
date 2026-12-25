import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

/** /updates/: the safe zone update log, in the methodology guide's family (same ArticlePage, header and footer). */
export default function UpdatesPage(props: NativeRouteProps) {
  return (
    <ArticlePage
      {...props}
      faqTitle="Update questions"
      actions={props.content.ctas}
      closing={<Link className="ss-button ss-button-primary" href="/">Re-check your SRT now</Link>}
    />
  );
}
