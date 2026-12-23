import Link from "next/link";
import type { NativeRouteProps } from "@/components/native/registry";
import { ArticlePage } from "@/components/site/ArticlePage";
import { ZoneFrames } from "@/components/native/ZoneFigures";

/** /guides/safe-zone-update-recheck/: a guide in the methodology page's family (same ArticlePage, header and footer). */
export default function GuideUpdateRecheckPage(props: NativeRouteProps) {
  const figures = {
    "what-an-update-moves": <ZoneFrames />,
    "is-your-old-export-still-valid": (
      <table className="za-table">
        <caption>Two dates decide whether an old export still holds</caption>
        <thead>
          <tr>
            <th scope="col">Compare</th>
            <th scope="col">Where you find it</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Your export</th>
            <td>The date on your saved list or overlay download</td>
          </tr>
          <tr>
            <th scope="row">The zone table</th>
            <td>Its last confirmed date, on the methodology page</td>
          </tr>
        </tbody>
      </table>
    ),
    "which-fixes-to-redo": (
      <table className="za-table">
        <caption>What to run again after an app update</caption>
        <thead>
          <tr>
            <th scope="col">From your last check</th>
            <th scope="col">Recheck it by</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Your SRT file</th>
            <td>Opening it in the checker again</td>
          </tr>
          <tr>
            <th scope="row">The move list</th>
            <td>Keeping only the cues still flagged</td>
          </tr>
          <tr>
            <th scope="row">The overlay PNG</th>
            <td>Downloading a fresh one</td>
          </tr>
        </tbody>
      </table>
    ),
  };
  return (
    <ArticlePage
      {...props}
      faqTitle="Safe zone update questions"
      figures={figures}
      closing={
        <>
          <Link className="ss-button ss-button-primary" href="/">Check your SRT</Link>
          <Link className="ss-button ss-button-secondary" href="/guides/safe-zone-checker-methodology/">Read the methodology</Link>
          <Link className="ss-button ss-button-secondary" href="/about/">About the checker</Link>
        </>
      }
    />
  );
}
