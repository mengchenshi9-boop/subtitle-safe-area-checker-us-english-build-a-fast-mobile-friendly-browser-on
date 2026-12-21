import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

export default function GuideMethodologyPage(props: NativeRouteProps) {
  return (
    <ArticlePage
      {...props}
      faqTitle="Methodology questions"
      closing={<Link className="ss-button ss-button-primary" href="/">Open the checker</Link>}
    />
  );
}
