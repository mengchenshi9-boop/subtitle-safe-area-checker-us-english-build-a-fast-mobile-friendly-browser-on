import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";

export default function PrivacyPage(props: NativeRouteProps) {
  return <ArticlePage {...props} faqTitle="Privacy questions" />;
}
