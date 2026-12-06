import { expect, test } from "@playwright/test";
import pg from "pg";
import pins from "../db/fixtures/pins.json" with { type: "json" };

const repository = `${pins.owner}/${pins.repository}`;
const baselinePath = `/demo/${repository}/${pins.baseline}`;
const apiPath = `/api${baselinePath}`;
const maskedExcerpt = 'export const serviceToken = "[REDACTED]";';
const rawFixturePattern = /demo_fixture_[a-z0-9_]+/;

test("a visitor opens the recorded Baseline from the landing page by keyboard", async ({ page }) => {
  await page.goto("/");
  const openBaseline = page.getByRole("link", { name: "Open Baseline" });
  await page.keyboard.press("Tab");
  await expect(openBaseline).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(baselinePath);
  await expect(page.getByRole("heading", { name: "Baseline", exact: true })).toBeVisible();
  await expect(page.getByText("Recorded demo scan", { exact: true })).toBeVisible();
  await expect(page.getByText(repository, { exact: true })).toBeVisible();
  await expect(page.getByText(pins.baseline, { exact: true })).toBeVisible();
});

test("the possible credential is masked, tied to the pinned source, and readable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const response = await page.goto(baselinePath);
  expect(response?.status()).toBe(200);

  const evidence = page.getByRole("region", { name: "Finding evidence" });
  await expect(evidence.getByText(maskedExcerpt, { exact: true })).toBeVisible();
  await expect(evidence.locator("pre code > *")).toHaveCount(0);
  await expect(evidence.getByText("demo-service-token", { exact: true })).toBeVisible();
  await expect(evidence.getByRole("link", { name: "src/config.ts:1" })).toHaveAttribute(
    "href",
    `https://github.com/${repository}/blob/${pins.baseline}/demo-repository/src/config.ts#L1`,
  );
  const advice = page.getByRole("region", { name: "How to respond", exact: true });
  for (const label of ["Impact", "Next action", "Uncertainty"]) {
    await expect(advice.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(advice.getByText(/revoke or rotate it with its provider first/)).toBeVisible();
  expect(rawFixturePattern.test(await response!.text())).toBe(false);
  expect(rawFixturePattern.test(await page.content())).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("committed-secret and npm advisory outcomes are visible independently", async ({ page }) => {
  await page.goto(baselinePath);
  for (const [name, scanner] of [["Committed-secret check", "Gitleaks"], ["npm advisory check", "OSV-Scanner"]]) {
    const check = page.getByRole("listitem").filter({ hasText: name });
    await expect(check.getByText("Complete", { exact: true })).toBeVisible();
    await expect(check.getByText(new RegExp(scanner))).toBeVisible();
    await expect(check.getByText("1 finding", { exact: true })).toBeVisible();
  }
});

test("the npm advisory traces to its resolved version, lockfile entry and advisory link", async ({ page }) => {
  await page.goto(baselinePath);
  const findings = page.getByRole("region", { name: "npm advisory findings" });
  await expect(findings.getByRole("link", { name: /GHSA-xvch-5gv4-984h/ })).toBeVisible();

  const evidence = page.getByRole("region", { name: "Advisory evidence" });
  await expect(evidence.getByRole("link", { name: "GHSA-xvch-5gv4-984h" })).toHaveAttribute(
    "href", "https://github.com/advisories/GHSA-xvch-5gv4-984h",
  );
  await expect(evidence.getByText("CVE-2021-44906")).toBeVisible();
  await expect(evidence.getByText("1.2.6", { exact: true })).toBeVisible();
  const version = evidence.getByRole("listitem").filter({ hasText: "minimist@1.2.5" });
  await expect(version.getByText("node_modules/minimist", { exact: true })).toBeVisible();
  await expect(version.getByText("package-lock.json", { exact: true })).toBeVisible();
  await expect(version.getByText("signal-demo-fixture → minimist", { exact: true })).toBeVisible();

  const advice = page.getByRole("region", { name: "How to respond to the advisory" });
  for (const label of ["Impact", "Next action", "Uncertainty"]) {
    await expect(advice.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(advice.getByText(/prototype pollution \(CVE-2021-44906\)/)).toBeVisible();
  await expect(advice.getByText(/Application code usage has not been established/)).toBeVisible();
});

test("the public reads return only the approved evidence and both recorded results", async ({ request }) => {
  const baseline = await request.get(apiPath);
  expect(baseline.status()).toBe(200);
  const baselineText = await baseline.text();
  expect(rawFixturePattern.test(baselineText)).toBe(false);
  const result = JSON.parse(baselineText);
  expect(result).toMatchObject({
    repository, label: "Recorded demo scan", sha: pins.baseline, role: "baseline",
    checks: { committedSecrets: { status: "Complete" }, npmAdvisories: { status: "Complete" } },
  });
  expect(result.credentials).toEqual([{
    id: "credential:demo-service-token:service-token",
    rule: "demo-service-token",
    path: "src/config.ts",
    line: 1,
    excerpt: maskedExcerpt,
  }]);
  expect(result.advisories).toEqual([{
    id: "npm:minimist:GHSA-xvch-5gv4-984h",
    package: "minimist",
    advisory: "GHSA-xvch-5gv4-984h",
    aliases: ["CVE-2021-44906"],
    fixedVersion: "1.2.6",
    resolved: [{
      version: "1.2.5",
      path: "package-lock.json",
      entry: "node_modules/minimist",
      dependencyChain: ["signal-demo-fixture", "minimist"],
    }],
  }]);

  const compared = await request.get(`/api/demo/${repository}/${pins.compared}`);
  expect(compared.status()).toBe(200);
  expect(rawFixturePattern.test(await compared.text())).toBe(false);
  const fixedResult = await compared.json();
  expect(fixedResult).toMatchObject({ sha: pins.compared, role: "compared", label: "Recorded demo scan", credentials: [] });
  expect(fixedResult.advisories).toEqual(result.advisories);
});

test("unknown repositories and commits are rejected and public writes are unavailable", async ({ request }) => {
  for (const path of [
    `/demo/unknown/${pins.repository}/${pins.baseline}`,
    `/demo/${pins.owner}/unknown/${pins.baseline}`,
    `/demo/${repository}/${"0".repeat(40)}`,
    `/demo/${repository}/${pins.baseline.slice(0, 8)}`,
    `/demo/${repository}/main`,
  ]) {
    expect((await request.get(path)).status()).toBe(404);
    const reply = await request.get(`/api${path}`);
    expect(reply.status()).toBe(404);
    expect(await reply.json()).toEqual({ error: "Recorded demo scan not found." });
  }

  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    expect((await request.fetch(apiPath, { method })).status()).toBe(405);
  }
});

async function withBaselineRecord(
  connectionString: string,
  change: (record: {
    checks: Record<string, { status: string; reason?: string }>;
    credentials: { excerpt: string }[];
    advisories: object[];
  }) => void,
  verify: () => Promise<void>,
) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const lock = await client.query<{ acquired: boolean }>(
      "SELECT pg_try_advisory_lock(hashtext('recorded_demo_seed')) AS acquired",
    );
    if (!lock.rows[0].acquired) {
      throw new Error("Another seed or coverage test is using this test branch.");
    }
    const { rows } = await client.query(
      "SELECT record FROM recorded_demo_scans WHERE repository = $1 AND commit_sha = $2",
      [repository, pins.baseline],
    );
    if (!rows[0]) throw new Error("Seed the dedicated test database before running coverage variations.");
    const original = rows[0].record;
    const edited = structuredClone(original);
    change(edited);
    const update = "UPDATE recorded_demo_scans SET record = $3 WHERE repository = $1 AND commit_sha = $2";
    await client.query(update, [repository, pins.baseline, edited]);
    try {
      await verify();
    } finally {
      await client.query(update, [repository, pins.baseline, original]);
    }
  } finally {
    await client.end();
  }
}

test.describe("controlled coverage variations on a dedicated test database", () => {
  const testDatabase = process.env.DEMO_TEST_MIGRATION_URL;
  test.skip(!testDatabase, "Set DEMO_TEST_MIGRATION_URL to the seeded, disposable test branch.");

  test("incomplete checks report their status and reason", async ({ page }) => {
    await withBaselineRecord(testDatabase!, (scan) => {
      scan.checks.committedSecrets.status = "Failed";
      scan.checks.committedSecrets.reason = "Scanner could not complete";
      scan.checks.npmAdvisories.status = "Skipped";
      scan.checks.npmAdvisories.reason = "Lockfile unavailable";
      scan.credentials = [];
      scan.advisories = [];
    }, async () => {
      await page.goto(baselinePath);
      const secrets = page.getByRole("listitem").filter({ hasText: "Committed-secret check" });
      await expect(secrets.getByText("Failed", { exact: true })).toBeVisible();
      await expect(secrets.getByText("Scanner could not complete")).toBeVisible();
      const npm = page.getByRole("listitem").filter({ hasText: "npm advisory check" });
      await expect(npm.getByText("Skipped", { exact: true })).toBeVisible();
      await expect(npm.getByText("Lockfile unavailable")).toBeVisible();
      await expect(page.getByText("No checks completed", { exact: true })).toBeVisible();
      await expect(page.getByRole("region", { name: "npm advisory findings" })
        .getByText(/did not complete \(Skipped: Lockfile unavailable\)/)).toBeVisible();
    });
  });

  test("zero findings from a completed check differ from checks that did not complete", async ({ page }) => {
    await withBaselineRecord(testDatabase!, (scan) => {
      scan.advisories = [];
    }, async () => {
      await page.goto(baselinePath);
      const npm = page.getByRole("listitem").filter({ hasText: "npm advisory check" });
      await expect(npm.getByText("0 findings", { exact: true })).toBeVisible();
      const findings = page.getByRole("region", { name: "npm advisory findings" });
      await expect(findings.getByText(/completed with zero findings/)).toBeVisible();
      await expect(page.getByText("No checks completed", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Advisory evidence" })).toHaveCount(0);
    });
  });

  test("an incomplete npm check keeps its reason beside the empty findings", async ({ page }) => {
    await withBaselineRecord(testDatabase!, (scan) => {
      scan.checks.npmAdvisories.status = "Failed";
      scan.checks.npmAdvisories.reason = "Scanner could not complete";
      scan.advisories = [];
    }, async () => {
      await page.goto(baselinePath);
      const npm = page.getByRole("listitem").filter({ hasText: "npm advisory check" });
      await expect(npm.getByText("Scanner could not complete")).toBeVisible();
      const findings = page.getByRole("region", { name: "npm advisory findings" });
      await expect(findings.getByText(/did not complete \(Failed: Scanner could not complete\)/)).toBeVisible();
      await expect(findings.getByText(/zero findings/)).toHaveCount(0);
      await expect(page.getByText("No checks completed", { exact: true })).toHaveCount(0);
    });
  });

  test("workspace versions and optional evidence render, and absent evidence is omitted", async ({ page }) => {
    await withBaselineRecord(testDatabase!, (scan) => {
      const [advisory] = scan.advisories as { fixedVersion?: string; resolved: object[] }[];
      delete advisory.fixedVersion;
      advisory.resolved = [
        { version: "1.2.5", path: "package-lock.json", entry: "node_modules/minimist" },
        {
          version: "1.2.0", path: "package-lock.json", entry: "packages/app/node_modules/minimist",
          workspace: "packages/app", dependencyChain: ["app", "cli-tool", "minimist"],
        },
      ];
    }, async () => {
      await page.goto(baselinePath);
      const evidence = page.getByRole("region", { name: "Advisory evidence" });
      await expect(evidence.getByRole("listitem")).toHaveCount(2);
      const root = evidence.getByRole("listitem").filter({ hasText: "minimist@1.2.5" });
      await expect(root.getByText("Dependency chain")).toHaveCount(0);
      await expect(root.getByText("Workspace")).toHaveCount(0);
      const workspace = evidence.getByRole("listitem").filter({ hasText: "minimist@1.2.0" });
      await expect(workspace.getByText("packages/app", { exact: true })).toBeVisible();
      await expect(workspace.getByText("packages/app/node_modules/minimist", { exact: true })).toBeVisible();
      await expect(workspace.getByText("app → cli-tool → minimist", { exact: true })).toBeVisible();
      await expect(evidence.getByText("Patched version")).toHaveCount(0);
      await expect(page.getByRole("region", { name: "How to respond to the advisory" })
        .getByText(/names no patched version/)).toBeVisible();
    });
  });

  test("unapproved stored evidence never reaches a public response", async ({ request }) => {
    const marker = "unapproved-evidence-canary";
    await withBaselineRecord(testDatabase!, (scan) => {
      scan.credentials[0].excerpt = `<span>${marker}</span>`;
    }, async () => {
      const api = await request.get(apiPath);
      expect(api.status()).toBe(503);
      expect(await api.json()).toEqual({ error: "The recorded demo scan is unavailable." });
      const html = await request.get(baselinePath);
      expect((await html.text()).includes(marker)).toBe(false);
    });
  });
});
