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

function scannerMetadata(check: { scanner: string; version: string; coverage: string }) {
  return z.strictObject({
    scanner: z.literal(check.scanner),
    version: z.literal(check.version),
    rulesSha256: sha256,
    coverage: z.literal(check.coverage),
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

const packageName = z.string().regex(/^(?:@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/);
const packageVersion = z.string().regex(/^[0-9A-Za-z.+-]{1,64}$/);

const advisory = z.strictObject({
  id: z.string().min(1).max(200),
  package: packageName,
  advisory: z.string().regex(/^GHSA(?:-[23456789cfghjmpqrvwx]{4}){3}$/),
  aliases: z.array(z.string().regex(/^[A-Z0-9-]{1,64}$/)),
  fixedVersion: packageVersion.optional(),
  resolved: z.array(z.strictObject({
    version: packageVersion,
    path: z.literal(npmEvidence.lockfile),
    entry: z.string().regex(/^(?:[A-Za-z0-9._~@/-]+\/)?node_modules\/[A-Za-z0-9._~@/-]+$/).max(300),
    workspace: z.string().regex(/^[A-Za-z0-9._~@/-]{1,200}$/).optional(),
    dependencyChain: z.array(packageName).min(1).max(20).optional(),
  })).min(1),
});

export const scanSchema = z.strictObject({
  sha,
  role: z.enum(["baseline", "compared"]),
  checks: z.strictObject({
    committedSecrets: checkSchema(gitleaks),
    npmAdvisories: checkSchema(osv),
  }),
  credentials: z.array(credential).max(1),
  advisories: z.array(advisory),
}).refine((scan) =>
  (scan.checks.committedSecrets.status === "Complete" || scan.credentials.length === 0) &&
  (scan.checks.npmAdvisories.status === "Complete" || scan.advisories.length === 0)
);

export const demoSeedSchema = z.strictObject({
  repository: z.literal(repository),
  scans: z.tuple([scanSchema, scanSchema]),
  redactedDiff: z.strictObject({
    from: sha,
    to: sha,
    path: z.literal(credentialEvidence.path),
    removed: z.literal(credentialEvidence.excerpt),
    added: z.literal(credentialEvidence.fixedSource),
  }),
});

export type RecordedScan = z.infer<typeof scanSchema>;
