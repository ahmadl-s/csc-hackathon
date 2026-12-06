import { expect, test, type Page } from "@playwright/test";
import pins from "../db/fixtures/pins.json" with { type: "json" };

const baselinePath = `/demo/${pins.owner}/${pins.repository}/${pins.baseline}`;
const popover = (page: Page) => page.locator(".driver-popover");
const maskedExcerpt = 'export const serviceToken = "[REDACTED]";';

async function openQuestion(page: Page) {
  await page.goto(baselinePath);
  const start = page.getByRole("button", { name: "Start walkthrough" });
  await expect(start).toBeEnabled();
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(popover(page).getByText("What should you do first?")).toBeVisible();
}

async function expectEvidenceVisible(page: Page) {
  await expect(popover(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Finding evidence" }).getByText(maskedExcerpt)).toBeVisible();
  await expect(page.getByRole("region", { name: "How to respond", exact: true }).getByText(/revoke or rotate it with its provider first/)).toBeVisible();
}

test("choosing revocation explains why it comes first and shows runtime loading", async ({ page }) => {
  await openQuestion(page);
  await popover(page).getByRole("button", { name: "Revoke or rotate it with the provider" }).click();
  await expect(popover(page).getByText(/Correct\./)).toBeVisible();
  await expect(popover(page).getByText(/load the replacement at runtime/)).toBeVisible();
  await popover(page).getByRole("button", { name: "Next" }).click();
  await expect(popover(page).getByText("Load the credential at runtime")).toBeVisible();
  await expect(popover(page).locator("pre")).toContainText("process.env.SERVICE_TOKEN");
  await popover(page).getByRole("button", { name: "Finish" }).click();
  await expectEvidenceVisible(page);
});

test("choosing deletion still gets feedback and the runtime example", async ({ page }) => {
  await openQuestion(page);
  await popover(page).getByRole("button", { name: "Delete the line from the code" }).click();
  await expect(popover(page).getByText(/Not first\./)).toBeVisible();
  await expect(popover(page).getByText(/revoke or rotate it with the provider first/)).toBeVisible();
  await popover(page).getByRole("button", { name: "Next" }).click();
  await expect(popover(page).locator("pre")).toContainText("process.env.SERVICE_TOKEN");
  await popover(page).getByRole("button", { name: "Close" }).click();
  await expectEvidenceVisible(page);
});

test("a keyboard user can start, answer, advance, exit, and replay", async ({ page }) => {
  await openQuestion(page);
  await expect(popover(page).getByRole("button", { name: "Revoke or rotate it with the provider" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(popover(page).getByText(/Correct\./)).toBeVisible();
  await expect(popover(page).getByRole("button", { name: "Next" })).toBeFocused();
  // Driver.js ignores arrow keys until the step transition settles, so press again only while the feedback step is showing.
  await expect(async () => {
    if (await popover(page).getByText(/Correct\./).isVisible()) await page.keyboard.press("ArrowRight");
    await expect(popover(page).getByText("Load the credential at runtime")).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expectEvidenceVisible(page);

  const replay = page.getByRole("button", { name: "Replay walkthrough" });
  await expect(replay).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(popover(page).getByText("What should you do first?")).toBeVisible();
  await expect(popover(page).getByRole("button", { name: "Revoke or rotate it with the provider" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expectEvidenceVisible(page);
});

test("the question cannot be skipped without answering", async ({ page }) => {
  await openQuestion(page);
  await page.keyboard.press("ArrowRight");
  await expect(popover(page).getByText("What should you do first?")).toBeVisible();
});
