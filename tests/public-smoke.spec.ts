import { expect, test } from "@playwright/test";
import pins from "../db/fixtures/pins.json" with { type: "json" };

// Run against the deployed app: DEMO_TEST_BASE_URL=https://... npx playwright test public-smoke
const baselinePath = `/demo/${pins.owner}/${pins.repository}/${pins.baseline}`;
const popover = (page: import("@playwright/test").Page) => page.locator(".driver-popover");

test("landing to comparison completes within 90 seconds with no third-party runtime requests", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.origin !== origin) foreign.push(request.url());
  });
  const started = Date.now();

  await page.goto("/");
  await page.getByRole("link", { name: "Open Baseline" }).click();
  await expect(page).toHaveURL(baselinePath);
  await expect(page.getByText("Recorded demo scan", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Finding evidence" }).getByText('export const serviceToken = "[REDACTED]";')).toBeVisible();

  await page.getByRole("button", { name: "Start walkthrough" }).click();
  await expect(popover(page).getByText("What should you do first?")).toBeVisible();
  await popover(page).getByRole("button", { name: "Revoke or rotate it with the provider" }).click();
  await expect(popover(page).getByText(/Correct\./)).toBeVisible();
  await popover(page).getByRole("button", { name: "Next" }).click();
  await popover(page).getByRole("button", { name: "Finish" }).click();

  await page.getByRole("link", { name: "Compare Baseline with the fix commit" }).click();
  await expect(page).toHaveURL(`/demo/${pins.owner}/${pins.repository}/compare`);
  await expect(page.getByRole("heading", { name: "Compared commit", exact: true })).toBeVisible();
  await expect(page.getByText("No longer detected in this commit", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "What this result establishes" })).toBeVisible();

  const seconds = (Date.now() - started) / 1000;
  console.log(`FLOW_SECONDS=${seconds.toFixed(1)}`);
  console.log(`FOREIGN_REQUESTS=${JSON.stringify(foreign)}`);
  expect(seconds).toBeLessThan(90);
  expect(foreign.filter((url) => /github|openai|anthropic|googleapis\.com\/v1/i.test(url))).toEqual([]);
});
