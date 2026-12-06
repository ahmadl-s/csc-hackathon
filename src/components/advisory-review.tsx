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

function ResolvedVersion({ advisory, resolved }: { advisory: Advisory; resolved: Advisory["resolved"][number] }) {
  return (
    <li className="resolved-version">
      <h4><code>{advisory.package}@{resolved.version}</code></h4>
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

  return (
    <div className="review-grid" aria-label="npm advisory review">
      <Frame render={<section />} aria-labelledby="advisory-findings-title">
        <FrameHeader><FrameTitle as="h2" id="advisory-findings-title">npm advisory findings</FrameTitle></FrameHeader>
        <FramePanel>
          {scan.advisories.length === 0 ? (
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

      {scan.advisories.length > 0 && (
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
                    <ResolvedVersion key={`${resolved.entry}@${resolved.version}`} advisory={advisory} resolved={resolved} />
                  ))}
                </ul>
              </div>
            ))}
          </FramePanel>
        </Frame>
      )}

      {scan.advisories.length > 0 && (
        <Frame render={<section />} aria-labelledby="advisory-response-title">
          <FrameHeader><FrameTitle as="h2" id="advisory-response-title">How to respond to the advisory</FrameTitle></FrameHeader>
          <FramePanel>
            <dl className="explanation">
              <div><dt>Impact</dt><dd>The lockfile resolves a package version the advisory lists as affected. Whether that matters depends on whether your code reaches the vulnerable behaviour.</dd></div>
              <div><dt>Next action</dt><dd>{scan.advisories.some((advisory) => advisory.fixedVersion)
                ? "Update each affected package to its patched version, regenerate the lockfile, and rerun the check."
                : "The recorded evidence names no patched version. Check the advisory link for fix guidance before changing the lockfile."}</dd></div>
              <div><dt>Uncertainty</dt><dd>The check reads the lockfile only. Application code usage has not been established, so actual exposure is unconfirmed.</dd></div>
            </dl>
          </FramePanel>
        </Frame>
      )}
    </div>
  );
}
