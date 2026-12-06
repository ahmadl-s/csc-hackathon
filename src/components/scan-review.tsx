import { ArrowDownRight, ArrowUpRight, GitCommitHorizontal, KeyRound, Package } from "lucide-react";
import { Frame, FrameHeader, FramePanel, FrameTitle } from "panelui-web/frame";
import { AdvisoryReview } from "@/components/advisory-review";
import { CredentialWalkthrough } from "@/components/credential-walkthrough";
import { Alert } from "@/components/arc/alert/alert";
import { Badge, type BadgeTone } from "@/components/arc/badge/badge";
import { compareHref, demoRepository, demoRepositoryUrl, sourceHref } from "@/lib/demo-pins";
import type { RecordedScan } from "@/lib/demo-record";

const outcomeTones = { Complete: "success", Skipped: "warning", Failed: "danger" } satisfies Record<string, BadgeTone>;

function CheckOutcome({
  name, check, count, scope, icon: Icon,
}: {
  name: string;
  check: RecordedScan["checks"][keyof RecordedScan["checks"]];
  count: number;
  scope: string;
  icon: typeof KeyRound;
}) {
  return (
    <li className="check-row">
      <Icon className="check-icon" aria-hidden="true" size={18} />
      <div>
        <h3>{name}</h3>
        <p>{check.scanner} {check.version}</p>
        <p>{scope}</p>
        <p>{check.status === "Complete" ? `${count} ${count === 1 ? "finding" : "findings"}` : check.reason}</p>
      </div>
      <Badge tone={outcomeTones[check.status]} size="sm" dot>{check.status}</Badge>
    </li>
  );
}

export function ScanReview({ scan }: { scan: RecordedScan }) {
  const credential = scan.credentials[0];

  return (
    <main className="review page-width">
      <header className="scan-heading">
        <div className="scan-title">
          <h1>{scan.role === "baseline" ? "Baseline" : "Compared commit"}</h1>
          <Badge tone="info" dot>Recorded demo scan</Badge>
        </div>
        <dl className="scan-meta">
          <div>
            <dt>Prepared repository</dt>
            <dd><a className="text-link" href={demoRepositoryUrl}>{demoRepository}<ArrowUpRight size={14} aria-hidden="true" /></a></dd>
          </div>
          <div>
            <dt>Pinned commit SHA</dt>
            <dd className="commit-sha"><GitCommitHorizontal aria-hidden="true" size={18} /><code>{scan.sha}</code></dd>
          </div>
        </dl>
        <a className="text-link compare-link" href={compareHref}>Compare Baseline with the fix commit</a>
      </header>

      {credential && (
        <section aria-labelledby="practice-title" className="practice">
          <h2 id="practice-title">Practise the response</h2>
          <p>Walk through the evidence and decide what to do first. The evidence and recommended action stay on this page afterwards.</p>
          <CredentialWalkthrough />
        </section>
      )}

      <section aria-labelledby="checks-title" className="checks">
        <h2 id="checks-title">Check outcomes</h2>
        <ul className="check-grid">
          <CheckOutcome
            name="Committed-secret check"
            icon={KeyRound}
            check={scan.checks.committedSecrets}
            count={scan.credentials.length}
            scope="Tracked files in the prepared snapshot"
          />
          <CheckOutcome
            name="npm advisory check"
            icon={Package}
            check={scan.checks.npmAdvisories}
            count={scan.advisories.length}
            scope="Root npm lockfile and one pinned advisory"
          />
        </ul>
        {Object.values(scan.checks).every((check) => check.status !== "Complete") && <Alert className="coverage-alert" tone="warning" title="No checks completed" />}
      </section>

      <div className="review-grid">
        <Frame render={<section />} aria-labelledby="findings-title">
          <FrameHeader><FrameTitle as="h2" id="findings-title">Credential findings</FrameTitle></FrameHeader>
          <FramePanel>
            {credential ? (
              <a href="#credential-evidence" className="finding-link">
                <KeyRound size={18} aria-hidden="true" />
                <span><strong>Possible credential</strong><small>{credential.path}</small></span>
                <ArrowDownRight className="finding-arrow" size={16} aria-hidden="true" />
              </a>
            ) : (
              <p className="panel-copy">{scan.checks.committedSecrets.status === "Complete"
                ? "No possible credentials detected."
                : "The committed-secret check has no findings to show."}</p>
            )}
          </FramePanel>
        </Frame>

        {credential && (
          <Frame render={<section />} aria-labelledby="evidence-title" id="credential-evidence">
            <FrameHeader><FrameTitle as="h2" id="evidence-title">Finding evidence</FrameTitle></FrameHeader>
            <FramePanel>
              <div className="evidence-body">
                <h3>Possible credential</h3>
                <dl className="rule"><dt>Scanner rule</dt><dd><code>{credential.rule}</code></dd></dl>
                <figure className="excerpt" id="credential-excerpt">
                  <figcaption>Masked source excerpt</figcaption>
                  <pre><code>{credential.excerpt}</code></pre>
                </figure>
                <a className="source-link" href={sourceHref(scan.sha, credential.path, credential.line)}>
                  <code>{credential.path}:{credential.line}</code><ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
            </FramePanel>
          </Frame>
        )}

        {credential && (
          <Frame render={<section />} aria-labelledby="response-title" id="how-to-respond">
            <FrameHeader><FrameTitle as="h2" id="response-title">How to respond</FrameTitle></FrameHeader>
            <FramePanel>
              <dl className="explanation">
                <div><dt>Impact</dt><dd>A valid exposed token could give someone the same service access as the application.</dd></div>
                <div><dt>Next action</dt><dd>If the credential is real, revoke or rotate it with its provider first. Then remove the hard-coded value and load the replacement at runtime.</dd></div>
                <div><dt>Uncertainty</dt><dd>The match identifies a credential pattern. Its validity and permissions remain unknown. This recorded fixture is nonfunctional.</dd></div>
              </dl>
            </FramePanel>
          </Frame>
        )}
      </div>

      <AdvisoryReview scan={scan} />
    </main>
  );
}
