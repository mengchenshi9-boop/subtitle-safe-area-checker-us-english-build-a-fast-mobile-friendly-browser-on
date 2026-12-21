import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

export default function RefundPage(props: NativeRouteProps) {
  return <ArticlePage {...props} faqTitle="Refund questions" />;
}
