import { z } from "zod";

export const maskedCredentialExcerpt = 'export const serviceToken = "[REDACTED]";';

const sha = z.string().regex(/^[0-9a-f]{40}$/);
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const outcome = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("Complete") }),
  z.strictObject({
    status: z.enum(["Skipped", "Failed"]),
    reason: z.enum(["Source unavailable", "Lockfile unavailable", "Scanner could not complete"]),
  }),
]);

const scannerVersion = z.string().regex(/^\d+\.\d+\.\d+$/);
const gitleaks = z.strictObject({
  scanner: z.literal("Gitleaks"),
  version: scannerVersion,
  rulesSha256: sha256,
  coverage: z.literal("Files tracked in the prepared commit snapshot"),
});
const osv = z.strictObject({
  scanner: z.literal("OSV-Scanner"),
  version: scannerVersion,
  rulesSha256: sha256,
  coverage: z.literal("Resolved npm packages in the repository-root package-lock.json"),
  advisorySnapshot: z.string().regex(/^GHSA-xvch-5gv4-984h:sha256:[0-9a-f]{64}$/),
});

function checkSchema<T extends z.ZodRawShape>(metadata: z.ZodObject<T>) {
  return z.discriminatedUnion("status", [
    outcome.options[0].extend(metadata.shape),
    outcome.options[1].extend(metadata.shape),
  ]);
}

const credential = z.strictObject({
  id: z.literal("credential:demo-service-token:service-token"),
  rule: z.literal("demo-service-token"),
  path: z.literal("src/config.ts"),
  line: z.number().int().positive(),
  excerpt: z.literal(maskedCredentialExcerpt),
});

const advisory = z.strictObject({
  id: z.literal("npm:minimist:GHSA-xvch-5gv4-984h"),
  package: z.literal("minimist"),
  advisory: z.literal("GHSA-xvch-5gv4-984h"),
  aliases: z.tuple([z.literal("CVE-2021-44906")]),
  fixedVersion: z.literal("1.2.6"),
  resolved: z.array(z.strictObject({
    version: z.literal("1.2.5"),
    path: z.literal("package-lock.json"),
    entry: z.literal("node_modules/minimist"),
    dependencyChain: z.tuple([z.literal("signal-demo-fixture"), z.literal("minimist")]),
  })).length(1),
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

export const demoSeedSchema = z.strictObject({
  repository: z.literal("ahmadl-s/csc-hackathon"),
  scans: z.tuple([scanSchema, scanSchema]),
  redactedDiff: z.strictObject({
    from: sha,
    to: sha,
    path: z.literal("src/config.ts"),
    removed: z.literal(maskedCredentialExcerpt),
    added: z.literal("export const serviceToken = process.env.DEMO_SERVICE_TOKEN;"),
  }),
});

export type RecordedScan = z.infer<typeof scanSchema>;
