import { expect, test, type Page } from "@playwright/test";
import pins from "../db/fixtures/pins.json" with { type: "json" };
import { repository, withRecordedRecords, type EditableRecord } from "./recorded-record";

const comparePath = `/demo/${repository}/compare`;
const secrets = (page: Page) => page.getByRole("listitem").filter({ hasText: "Committed-secret check" });
const npm = (page: Page) => page.getByRole("listitem").filter({ hasText: "npm advisory check" });

test("the seeded comparison shows both commits, the diff, and the recorded outcomes", async ({ page }) => {
  await page.goto(`/demo/${repository}/${pins.baseline}`);
  await page.getByRole("link", { name: "Compare Baseline with the fix commit" }).click();
  await expect(page).toHaveURL(comparePath);

  const commits = page.getByRole("list", { name: "Commits in comparison order" }).getByRole("listitem");
  await expect(commits).toHaveCount(2);
  await expect(commits.nth(0).getByRole("heading", { name: "Baseline" })).toBeVisible();
  await expect(commits.nth(0).getByText(pins.baseline, { exact: true })).toBeVisible();
  await expect(commits.nth(1).getByRole("heading", { name: "Compared commit" })).toBeVisible();
  await expect(commits.nth(1).getByText(pins.compared, { exact: true })).toBeVisible();
  await expect(commits.getByText("Recorded demo scan", { exact: true })).toHaveCount(2);

  const diff = page.getByRole("region", { name: "Redacted diff" });
  await expect(diff.getByText('- export const serviceToken = "[REDACTED]";')).toBeVisible();
  await expect(diff.getByText("+ export const serviceToken = process.env.DEMO_SERVICE_TOKEN;")).toBeVisible();

  await expect(secrets(page).getByText("Comparable", { exact: true })).toBeVisible();
  await expect(secrets(page).getByText("No longer detected in this commit", { exact: true })).toBeVisible();
  await expect(npm(page).getByText("Comparable", { exact: true })).toBeVisible();
  await expect(npm(page).getByText("Still detected", { exact: true })).toBeVisible();
  const versions = npm(page).locator(".resolved-version").filter({ hasText: "minimist@1.2.5" });
  await expect(versions).toHaveCount(2);

  const meaning = page.getByRole("region", { name: "What this result establishes" });
  await expect(meaning.getByText(/no longer matches the credential rule/)).toBeVisible();
  await expect(meaning.getByText(/revoke or rotate it with its provider/)).toBeVisible();
  expect(await page.content()).not.toMatch(/demo_fixture_[a-z0-9_]+/);
});

test("unknown repositories have no comparison", async ({ request }) => {
  expect((await request.get(`/demo/unknown/${pins.repository}/compare`)).status()).toBe(404);
});

test.describe("controlled comparison fixtures on a dedicated test database", () => {
  const testDatabase = process.env.DEMO_TEST_MIGRATION_URL;
  test.skip(!testDatabase, "Set DEMO_TEST_MIGRATION_URL to the seeded, disposable test branch.");

  test("a finding absent from the Baseline is Newly detected", async ({ page }) => {
    await withRecordedRecords(testDatabase!, {
      baseline: (scan) => {
        scan.credentials = [];
        scan.advisories = [];
      },
      compared: (scan) => {
        scan.credentials = [{
          id: "credential:demo-service-token:service-token", rule: "demo-service-token",
          path: "src/config.ts", line: 1, excerpt: 'export const serviceToken = "[REDACTED]";',
        }];
      },
    }, async () => {
      await page.goto(comparePath);
      await expect(secrets(page).getByText("Newly detected", { exact: true })).toBeVisible();
      await expect(secrets(page).getByText("No longer detected in this commit")).toHaveCount(0);
      await expect(npm(page).getByText("Newly detected", { exact: true })).toBeVisible();
    });
  });

  test("identities survive source line shifts and keep each commit's resolved versions", async ({ page }) => {
    await withRecordedRecords(testDatabase!, {
      compared: (scan) => {
        scan.credentials = [{
          id: "credential:demo-service-token:service-token", rule: "demo-service-token",
          path: "src/config.ts", line: 7, excerpt: 'export const serviceToken = "[REDACTED]";',
        }];
        scan.advisories[0].resolved = [
          { version: "1.2.5", path: "package-lock.json", entry: "node_modules/minimist" },
          { version: "1.2.1", path: "package-lock.json", entry: "packages/app/node_modules/minimist" },
        ];
      },
    }, async () => {
      await page.goto(comparePath);
      await expect(secrets(page).getByText("Still detected", { exact: true })).toBeVisible();
      await expect(secrets(page).getByRole("link", { name: "src/config.ts:1" })).toBeVisible();
      await expect(secrets(page).getByRole("link", { name: "src/config.ts:7" })).toBeVisible();
      await expect(npm(page).getByText("Still detected", { exact: true })).toBeVisible();
      await expect(npm(page).getByText("Newly detected")).toHaveCount(0);
      await expect(npm(page).locator(".resolved-version")).toHaveCount(3);
      await expect(npm(page).getByText("minimist@1.2.1")).toBeVisible();
    });
  });

  test("a check that did not complete on either commit is Comparison unavailable with its reason", async ({ page }) => {
    await withRecordedRecords(testDatabase!, {
      baseline: (scan) => {
        scan.checks.committedSecrets.status = "Failed";
        scan.checks.committedSecrets.reason = "Scanner could not complete";
        scan.credentials = [];
      },
      compared: (scan) => {
        scan.checks.npmAdvisories.status = "Skipped";
        scan.checks.npmAdvisories.reason = "Lockfile unavailable";
        scan.advisories = [];
      },
    }, async () => {
      await page.goto(comparePath);
      await expect(secrets(page).getByText("Comparison unavailable", { exact: true })).toBeVisible();
      await expect(secrets(page).getByText("Baseline check did not complete (Failed: Scanner could not complete).")).toBeVisible();
      await expect(npm(page).getByText("Comparison unavailable", { exact: true })).toBeVisible();
      await expect(npm(page).getByText("Compared commit check did not complete (Skipped: Lockfile unavailable).")).toBeVisible();
      await expect(page.getByText("No longer detected in this commit", { exact: true })).toHaveCount(0);
    });
  });

  const mismatches: [string, (scan: EditableRecord) => void, string][] = [
    ["coverage", (scan) => { scan.checks.committedSecrets.coverage = "Changed files only"; }, "The coverage differs."],
    ["rules", (scan) => { scan.checks.committedSecrets.rulesSha256 = "0".repeat(64); }, "The scanner rules differ."],
    ["scanner version", (scan) => { scan.checks.committedSecrets.version = "8.0.0"; }, "The scanner differs (Gitleaks 8.0.0 and Gitleaks 8.30.1)."],
    ["advisory data", (scan) => { scan.checks.npmAdvisories.advisorySnapshot = `GHSA-xvch-5gv4-984h:sha256:${"1".repeat(64)}`; }, "The advisory data differs."],
  ];
  for (const [name, change, reason] of mismatches) {
    test(`mismatched ${name} makes the check incomparable`, async ({ page }) => {
      await withRecordedRecords(testDatabase!, { baseline: change }, async () => {
        await page.goto(comparePath);
        const check = reason.includes("advisory") ? npm(page) : secrets(page);
        await expect(check.getByText("Comparison unavailable", { exact: true })).toBeVisible();
        await expect(check.getByText(reason)).toBeVisible();
        await expect(check.getByText(/detected/)).toHaveCount(0);
        // The other check is still comparable.
        const other = reason.includes("advisory") ? secrets(page) : npm(page);
        await expect(other.getByText("Comparable", { exact: true })).toBeVisible();
      });
    });
  }
});
