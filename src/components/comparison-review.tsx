import { ArrowUpRight, GitCommitHorizontal, KeyRound, Package } from "lucide-react";
import { Frame, FrameHeader, FramePanel, FrameTitle } from "panelui-web/frame";
import { Badge, type BadgeTone } from "@/components/arc/badge/badge";
import { compareScans, type CheckComparison, type Detection, type FindingComparison } from "@/lib/comparison";
import { demoRepository, demoRepositoryUrl, sourceHref } from "@/lib/demo-pins";
import type { RecordedScan, RedactedDiff } from "@/lib/demo-record";

const detectionTones = {
  "Still detected": "warning",
  "Newly detected": "danger",
  "No longer detected in this commit": "success",
} satisfies Record<Detection, BadgeTone>;

function CommitCard({ label, scan, href }: { label: string; scan: RecordedScan; href: string }) {
  return (
    <li className="commit-card">
      <div className="scan-title">
        <h3>{label}</h3>
        <Badge tone="info" dot>Recorded demo scan</Badge>
      </div>
      <p className="commit-sha"><GitCommitHorizontal aria-hidden="true" size={18} /><code>{scan.sha}</code></p>
      <a className="text-link" href={href}>Open {label}</a>
    </li>
  );
}

function Versions({ side, advisory }: { side: string; advisory?: RecordedScan["advisories"][number] }) {
  if (!advisory) return null;
  return (
    <div className="side-evidence">
      <h5>{side}: affected resolved versions</h5>
      <ul className="resolved-list">
        {advisory.resolved.map((resolved) => (
          <li className="resolved-version" key={`${resolved.entry}@${resolved.version}`}>
            <code>{advisory.package}@{resolved.version}</code>
            <dl className="rule">
              <div><dt>Lockfile entry</dt><dd><code>{resolved.path}</code> → <code>{resolved.entry}</code></dd></div>
              {resolved.workspace && <div><dt>Workspace</dt><dd><code>{resolved.workspace}</code></dd></div>}
              {resolved.dependencyChain && <div><dt>Dependency chain</dt><dd><code>{resolved.dependencyChain.join(" → ")}</code></dd></div>}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Finding({ finding, baselineSha, comparedSha }: { finding: FindingComparison; baselineSha: string; comparedSha: string }) {
  const title = finding.kind === "credential" ? "Possible credential" : (finding.baseline ?? finding.compared)!.advisory;
  const subtitle = finding.kind === "credential" ? (finding.baseline ?? finding.compared)!.rule : finding.package;
  return (
    <li className="finding-comparison">
      <div className="finding-comparison-head">
        <div><h4>{title}</h4><code>{subtitle}</code></div>
        <Badge tone={detectionTones[finding.detection]} dot>{finding.detection}</Badge>
      </div>
      {finding.kind === "credential" ? (
        <>
          {finding.baseline && (
            <div className="side-evidence">
              <h5>Baseline: masked source excerpt</h5>
              <pre><code>{finding.baseline.excerpt}</code></pre>
              <a className="source-link" href={sourceHref(baselineSha, finding.baseline.path, finding.baseline.line)}>
                <code>{finding.baseline.path}:{finding.baseline.line}</code><ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          )}
          {finding.compared && (
            <div className="side-evidence">
              <h5>Compared commit: masked source excerpt</h5>
              <pre><code>{finding.compared.excerpt}</code></pre>
              <a className="source-link" href={sourceHref(comparedSha, finding.compared.path, finding.compared.line)}>
                <code>{finding.compared.path}:{finding.compared.line}</code><ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          )}
        </>
      ) : (
        <>
          <Versions side="Baseline" advisory={finding.baseline} />
          <Versions side="Compared commit" advisory={finding.compared} />
        </>
      )}
    </li>
  );
}

function CheckComparisonRow({
  name, icon: Icon, result, baselineSha, comparedSha,
}: { name: string; icon: typeof KeyRound; result: CheckComparison; baselineSha: string; comparedSha: string }) {
  return (
    <li className="comparison-check">
      <div className="comparison-check-head">
        <Icon className="check-icon" aria-hidden="true" size={18} />
        <h3>{name}</h3>
        {result.comparable
          ? <Badge tone="success" size="sm" dot>Comparable</Badge>
          : <Badge tone="warning" size="sm" dot>Comparison unavailable</Badge>}
      </div>
      {!result.comparable ? (
        <ul className="reason-list">{result.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
      ) : result.findings.length === 0 ? (
        <p className="panel-copy">Both checks completed with zero findings.</p>
      ) : (
        <ul className="finding-comparisons">
          {result.findings.map((finding) => <Finding key={finding.key} finding={finding} baselineSha={baselineSha} comparedSha={comparedSha} />)}
        </ul>
      )}
    </li>
  );
}

export function ComparisonReview({
  baseline, compared, diff, baselineHref, comparedHref,
}: { baseline: RecordedScan; compared: RecordedScan; diff: RedactedDiff; baselineHref: string; comparedHref: string }) {
  const comparison = compareScans(baseline, compared);
  const detections = [comparison.committedSecrets, comparison.npmAdvisories]
    .flatMap((result) => (result.comparable ? result.findings.map((finding) => finding.detection) : []));
  const resolvedCredential = comparison.committedSecrets.comparable
    && comparison.committedSecrets.findings.some((finding) => finding.detection === "No longer detected in this commit");

  return (
    <main className="review page-width">
      <header className="scan-heading">
        <div className="scan-title"><h1>Compare commits</h1></div>
        <dl className="scan-meta">
          <div>
            <dt>Prepared repository</dt>
            <dd><a className="text-link" href={demoRepositoryUrl}>{demoRepository}<ArrowUpRight size={14} aria-hidden="true" /></a></dd>
          </div>
        </dl>
        <ol className="commit-pair" aria-label="Commits in comparison order">
          <CommitCard label="Baseline" scan={baseline} href={baselineHref} />
          <CommitCard label="Compared commit" scan={compared} href={comparedHref} />
        </ol>
      </header>

      <Frame render={<section />} aria-labelledby="diff-title" className="comparison-section">
        <FrameHeader><FrameTitle as="h2" id="diff-title">Redacted diff</FrameTitle></FrameHeader>
        <FramePanel>
          <figure className="diff">
            <figcaption><code>{diff.path}</code></figcaption>
            <pre><code><span className="diff-removed">- {diff.removed}</span>{"\n"}<span className="diff-added">+ {diff.added}</span></code></pre>
          </figure>
        </FramePanel>
      </Frame>

      <section aria-labelledby="comparison-title" className="checks">
        <h2 id="comparison-title">Check comparison</h2>
        <ul className="comparison-checks">
          <CheckComparisonRow name="Committed-secret check" icon={KeyRound} result={comparison.committedSecrets} baselineSha={baseline.sha} comparedSha={compared.sha} />
          <CheckComparisonRow name="npm advisory check" icon={Package} result={comparison.npmAdvisories} baselineSha={baseline.sha} comparedSha={compared.sha} />
        </ul>
      </section>

      <Frame render={<section />} aria-labelledby="meaning-title" className="comparison-section">
        <FrameHeader><FrameTitle as="h2" id="meaning-title">What this result establishes</FrameTitle></FrameHeader>
        <FramePanel>
          <dl className="explanation">
            <div><dt>Detection</dt><dd>
              The recorded scan of the Compared commit {resolvedCredential
                ? "no longer matches the credential rule that matched in the Baseline. "
                : "shows the results above for each comparable check. "}
              Each result describes what the scanners detected under the same rules, coverage, and advisory data. It does not describe the real state of any credential or dependency.
              {detections.includes("Still detected") && " A finding marked Still detected is present in both commits."}
            </dd></div>
            <div><dt>Next action</dt><dd>
              If the Baseline credential is real, removing it from the Compared commit does not make it safe. It stays in the Baseline's history, so revoke or rotate it with its provider.
            </dd></div>
          </dl>
        </FramePanel>
      </Frame>
    </main>
  );
}
