import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

export default function CookiesPage(props: NativeRouteProps) {
  return <ArticlePage {...props} faqTitle="Cookie questions" />;
}
