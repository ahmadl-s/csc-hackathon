import { ArrowDownRight, ArrowUpRight, Package } from "lucide-react";
import { Frame, FrameHeader, FramePanel, FrameTitle } from "panelui-web/frame";
import { advisoryHref } from "@/lib/demo-pins";
import type { RecordedScan } from "@/lib/demo-record";

type Advisory = RecordedScan["advisories"][number];

function emptyMessage(check: RecordedScan["checks"]["npmAdvisories"]) {
  return check.status === "Complete"
    ? "The npm advisory check completed with zero findings. No resolved package in the root lockfile matched the pinned advisory."
    : `The npm advisory check did not complete (${check.status}: ${check.reason}). This is not a zero-findings result.`;
}

function ResolvedVersion({ packageName, resolved }: { packageName: string; resolved: Advisory["resolved"][number] }) {
  return (
    <li className="resolved-version">
      <h4><code>{packageName}@{resolved.version}</code></h4>
      <dl className="rule">
        <div><dt>Lockfile entry</dt><dd><code>{resolved.path}</code> → <code>{resolved.entry}</code></dd></div>
        {resolved.workspace && <div><dt>Workspace</dt><dd><code>{resolved.workspace}</code></dd></div>}
        {resolved.dependencyChain && (
          <div><dt>Dependency chain</dt><dd><code>{resolved.dependencyChain.join(" → ")}</code></dd></div>
        )}
      </dl>
    </li>
  );
}

export function AdvisoryReview({ scan }: { scan: RecordedScan }) {
  const check = scan.checks.npmAdvisories;
  const hasAdvisories = scan.advisories.length > 0;

  return (
    <div className="review-grid">
      <Frame render={<section />} aria-labelledby="advisory-findings-title">
        <FrameHeader><FrameTitle as="h2" id="advisory-findings-title">npm advisory findings</FrameTitle></FrameHeader>
        <FramePanel>
          {!hasAdvisories ? (
            <p className="panel-copy">{emptyMessage(check)}</p>
          ) : (
            <ul className="finding-list">
              {scan.advisories.map((advisory) => (
                <li key={advisory.id}>
                  <a href={`#advisory-evidence-${advisory.advisory}`} className="finding-link">
                    <Package size={18} aria-hidden="true" />
                    <span><strong>{advisory.advisory}</strong><small>{advisory.package}</small></span>
                    <ArrowDownRight className="finding-arrow" size={16} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </FramePanel>
      </Frame>

      {hasAdvisories && (
        <Frame render={<section />} aria-labelledby="advisory-evidence-title">
          <FrameHeader><FrameTitle as="h2" id="advisory-evidence-title">Advisory evidence</FrameTitle></FrameHeader>
          <FramePanel>
            {scan.advisories.map((advisory) => (
              <div className="evidence-body" key={advisory.id} id={`advisory-evidence-${advisory.advisory}`}>
                <h3>Vulnerable <code>{advisory.package}</code></h3>
                <dl className="rule">
                  <div><dt>Advisory</dt><dd>
                    <a className="source-link" href={advisoryHref(advisory.advisory)}>
                      <code>{advisory.advisory}</code><ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </dd></div>
                  {advisory.aliases.length > 0 && <div><dt>Aliases</dt><dd><code>{advisory.aliases.join(", ")}</code></dd></div>}
                  {advisory.fixedVersion && <div><dt>Patched version</dt><dd><code>{advisory.fixedVersion}</code></dd></div>}
                </dl>
                <h4 className="resolved-heading">Affected resolved versions</h4>
                <ul className="resolved-list">
                  {advisory.resolved.map((resolved) => (
                    <ResolvedVersion key={`${resolved.entry}@${resolved.version}`} packageName={advisory.package} resolved={resolved} />
                  ))}
                </ul>
              </div>
            ))}
          </FramePanel>
        </Frame>
      )}

      {hasAdvisories && (
        <Frame render={<section />} aria-labelledby="advisory-response-title">
          <FrameHeader><FrameTitle as="h2" id="advisory-response-title">How to respond to the advisory</FrameTitle></FrameHeader>
          <FramePanel>
            <dl className="explanation">
              <div><dt>Impact</dt><dd>The lockfile resolves a minimist version affected by prototype pollution (CVE-2021-44906). If an attacker controls the arguments minimist parses, they could add properties to <code>Object.prototype</code> and change how other code in the process behaves.</dd></div>
              <div><dt>Next action</dt><dd>{scan.advisories.some((advisory) => advisory.fixedVersion)
                ? "Update each affected package to its patched version, regenerate the lockfile, and rerun the check."
                : "The recorded evidence names no patched version. Check the advisory link for fix guidance before changing the lockfile."}</dd></div>
              <div><dt>Uncertainty</dt><dd>The check reads the lockfile only. Application code usage has not been established, so actual exposure is unconfirmed. It depends on whether code passes untrusted input to minimist.</dd></div>
            </dl>
          </FramePanel>
        </Frame>
      )}
    </div>
  );
}
