import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";
import { ZoneFrames, ZoneTable } from "@/components/native/ZoneFigures";

export default function GuideMethodologyPage(props: NativeRouteProps) {
  return (
    <ArticlePage
      {...props}
      faqTitle="Methodology questions"
      figures={{ "how-zones-were-derived": <><ZoneFrames /><ZoneTable /></> }}
      closing={<><Link className="ss-button ss-button-primary" href="/">Check your SRT</Link><Link className="ss-button ss-button-secondary" href="/safe-zone-checkers-compared/">Compare the checkers</Link><Link className="ss-button ss-button-secondary" href="/updates/">Safe zone updates</Link></>}
    />
  );
}
