import { z } from "zod";

import pins from "../../db/fixtures/pins.json" with { type: "json" };

const repository = `${pins.owner}/${pins.repository}`;
const credentialEvidence = pins.credential;
const npmEvidence = pins.advisory;

const sha = z.string().regex(/^[0-9a-f]{40}$/);
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const outcome = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("Complete") }),
  z.strictObject({
    status: z.enum(["Skipped", "Failed"]),
    reason: z.enum(["Source unavailable", "Lockfile unavailable", "Scanner could not complete"]),
  }),
]);

function scannerMetadata(check: { scanner: string }) {
  return z.strictObject({
    scanner: z.literal(check.scanner),
    // Version and coverage vary between scans so that a mismatch is reported as incomparable instead of rejected.
    version: z.string().min(1).max(40),
    rulesSha256: sha256,
    coverage: z.string().min(1).max(200),
  });
}

const gitleaks = scannerMetadata(pins.checks.committedSecrets);
const osv = scannerMetadata(pins.checks.npmAdvisories).extend({
  advisorySnapshot: z.templateLiteral([npmEvidence.advisory, ":sha256:", sha256]),
});

function checkSchema<T extends z.ZodRawShape>(metadata: z.ZodObject<T>) {
  return z.discriminatedUnion("status", [
    outcome.options[0].extend(metadata.shape),
    outcome.options[1].extend(metadata.shape),
  ]);
}

const credential = z.strictObject({
  id: z.literal(credentialEvidence.id),
  rule: z.literal(credentialEvidence.rule),
  path: z.literal(credentialEvidence.path),
  line: z.number().int().positive(),
  excerpt: z.literal(credentialEvidence.excerpt),
});

const resolvedVersion = z.string().regex(/^\d+\.\d+\.\d+$/);
const lockfileEntry = new RegExp(`^(?:[a-z0-9._-]+/)*node_modules/${npmEvidence.package}$`);

// The advisory's identity stays pinned; only the per-version lockfile evidence varies.
const advisory = z.strictObject({
  id: z.literal(npmEvidence.id),
  package: z.literal(npmEvidence.package),
  advisory: z.literal(npmEvidence.advisory),
  aliases: z.tuple([z.literal(npmEvidence.alias)]),
  fixedVersion: z.literal(npmEvidence.fixedVersion).optional(),
  resolved: z.array(z.strictObject({
    version: resolvedVersion,
    path: z.literal(npmEvidence.lockfile),
    entry: z.string().max(200).regex(lockfileEntry),
    workspace: z.string().max(100).regex(/^[a-z0-9._-]+(?:\/[a-z0-9._-]+)*$/).optional(),
    dependencyChain: z.array(z.string().max(100).regex(/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/)).min(2).max(20).optional(),
  })).min(1).max(20),
});

export const scanSchema = z.strictObject({
  sha,
  role: z.enum(["baseline", "compared"]),
  checks: z.strictObject({
    committedSecrets: checkSchema(gitleaks),
    npmAdvisories: checkSchema(osv),
  }),
  credentials: z.array(credential).max(1),
  advisories: z.array(advisory).max(1),
}).refine((scan) =>
  (scan.checks.committedSecrets.status === "Complete" || scan.credentials.length === 0) &&
  (scan.checks.npmAdvisories.status === "Complete" || scan.advisories.length === 0)
);

export const redactedDiffSchema = z.strictObject({
  from: sha,
  to: sha,
  path: z.literal(credentialEvidence.path),
  removed: z.literal(credentialEvidence.excerpt),
  added: z.literal(credentialEvidence.fixedSource),
});

export const demoSeedSchema = z.strictObject({
  repository: z.literal(repository),
  scans: z.tuple([scanSchema, scanSchema]),
  redactedDiff: redactedDiffSchema,
});

export type RecordedScan = z.infer<typeof scanSchema>;

export type RedactedDiff = z.infer<typeof redactedDiffSchema>;
