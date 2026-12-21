import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

export default function TermsPage(props: NativeRouteProps) {
  return <ArticlePage {...props} faqTitle="Terms questions" />;
}
