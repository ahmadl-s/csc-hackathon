import { ArrowRight, GitCommitHorizontal, KeyRound, Package } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { baselineHref } from "@/lib/demo-pins";

export default function LandingPage() {
  return (
    <>
      <header className="site-header"><div className="page-width"><Brand /></div></header>
      <main className="page-width landing">
        <div className="landing-copy">
          <h1>Read a security finding.<br />Decide what to do.</h1>
          <p>Start with a recorded scan of a prepared repository. Inspect the evidence for a possible credential and learn which action comes first.</p>
          <Button asChild><Link href={baselineHref} prefetch={false}>Open Baseline <ArrowRight aria-hidden="true" /></Link></Button>
          <p className="entry-note">No sign-in required</p>
        </div>
        <section className="landing-preview" aria-labelledby="preview-title">
          <div className="preview-header"><GitCommitHorizontal size={18} aria-hidden="true" /> Recorded demo scan</div>
          <h2 id="preview-title">What you’ll review</h2>
          <div className="preview-item">
            <KeyRound size={19} aria-hidden="true" />
            <div><h3>Possible credential</h3><p>A scanner rule and a masked line of source.</p></div>
          </div>
          <div className="preview-item">
            <Package size={19} aria-hidden="true" />
            <div><h3>npm advisory check</h3><p>The outcome of matching locked dependencies against advisory data.</p></div>
          </div>
        </section>
      </main>
    </>
  );
}
