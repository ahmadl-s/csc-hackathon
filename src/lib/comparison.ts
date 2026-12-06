import type { RecordedScan } from "./demo-record";

export type Detection = "Still detected" | "Newly detected" | "No longer detected in this commit";

type Credential = RecordedScan["credentials"][number];
type Advisory = RecordedScan["advisories"][number];
type Check = RecordedScan["checks"][keyof RecordedScan["checks"]];

export type FindingComparison =
  | { kind: "credential"; key: string; detection: Detection; baseline?: Credential; compared?: Credential }
  | { kind: "advisory"; key: string; package: string; detection: Detection; baseline?: Advisory; compared?: Advisory };

export type CheckComparison =
  | { comparable: true; findings: FindingComparison[] }
  | { comparable: false; reasons: string[] };

export type Comparison = Record<keyof RecordedScan["checks"], CheckComparison>;

function detection(baseline: unknown, compared: unknown): Detection {
  return baseline && compared ? "Still detected" : compared ? "Newly detected" : "No longer detected in this commit";
}

const describe = (side: string, check: Check) =>
  check.status === "Complete" ? null : `${side} check did not complete (${check.status}: ${check.reason}).`;

/** Reasons the two checks cannot be compared. An empty list means they are comparable. */
function incomparableReasons(baseline: Check, compared: Check) {
  const reasons = [describe("Baseline", baseline), describe("Compared commit", compared)].filter((reason) => reason !== null);
  if (reasons.length > 0) return reasons;

  if (baseline.scanner !== compared.scanner || baseline.version !== compared.version) {
    reasons.push(`The scanner differs (${baseline.scanner} ${baseline.version} and ${compared.scanner} ${compared.version}).`);
  }
  if (baseline.rulesSha256 !== compared.rulesSha256) reasons.push("The scanner rules differ.");
  if (baseline.coverage !== compared.coverage) reasons.push("The coverage differs.");
  if ("advisorySnapshot" in baseline && "advisorySnapshot" in compared && baseline.advisorySnapshot !== compared.advisorySnapshot) {
    reasons.push("The advisory data differs.");
  }
  return reasons;
}

const identifiers = (advisory: Advisory) => [advisory.advisory, ...advisory.aliases];
const sameAdvisory = (a: Advisory, b: Advisory) =>
  a.package === b.package && identifiers(a).some((identifier) => identifiers(b).includes(identifier));

function compareCredentials(baseline: RecordedScan, compared: RecordedScan): FindingComparison[] {
  const findings: FindingComparison[] = baseline.credentials.map((credential) => {
    const match = compared.credentials.find(({ id }) => id === credential.id);
    return { kind: "credential", key: credential.id, detection: detection(credential, match), baseline: credential, compared: match };
  });
  for (const credential of compared.credentials) {
    if (!baseline.credentials.some(({ id }) => id === credential.id)) {
      findings.push({ kind: "credential", key: credential.id, detection: "Newly detected", compared: credential });
    }
  }
  return findings;
}

function compareAdvisories(baseline: RecordedScan, compared: RecordedScan): FindingComparison[] {
  const findings: FindingComparison[] = baseline.advisories.map((advisory) => {
    const match = compared.advisories.find((candidate) => sameAdvisory(advisory, candidate));
    return { kind: "advisory", key: advisory.id, package: advisory.package, detection: detection(advisory, match), baseline: advisory, compared: match };
  });
  for (const advisory of compared.advisories) {
    if (!baseline.advisories.some((candidate) => sameAdvisory(candidate, advisory))) {
      findings.push({ kind: "advisory", key: advisory.id, package: advisory.package, detection: "Newly detected", compared: advisory });
    }
  }
  return findings;
}

function checkComparison(baseline: Check, compared: Check, findings: () => FindingComparison[]): CheckComparison {
  const reasons = incomparableReasons(baseline, compared);
  return reasons.length > 0 ? { comparable: false, reasons } : { comparable: true, findings: findings() };
}

export function compareScans(baseline: RecordedScan, compared: RecordedScan): Comparison {
  return {
    committedSecrets: checkComparison(baseline.checks.committedSecrets, compared.checks.committedSecrets,
      () => compareCredentials(baseline, compared)),
    npmAdvisories: checkComparison(baseline.checks.npmAdvisories, compared.checks.npmAdvisories,
      () => compareAdvisories(baseline, compared)),
  };
}
