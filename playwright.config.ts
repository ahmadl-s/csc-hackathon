import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.DEMO_TEST_BASE_URL ?? "http://127.0.0.1:3842";
// The controlled tests edit this database, so the app under test must read from it too.
const testDatabase = process.env.DEMO_TEST_MIGRATION_URL;

if (testDatabase && process.env.DEMO_TEST_BASE_URL) {
  throw new Error("Unset DEMO_TEST_BASE_URL so the app under test reads from DEMO_TEST_MIGRATION_URL.");
}

export default defineConfig({
  testDir: "./tests",
  // Controlled tests edit shared database records, so they must not overlap other tests.
  workers: testDatabase ? 1 : undefined,
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    channel: process.env.DEMO_TEST_BROWSER_CHANNEL,
  },
  webServer: process.env.DEMO_TEST_BASE_URL
    ? undefined
    : {
        command: "npm run dev -- --hostname 127.0.0.1 --port 3842",
        url: baseURL,
        timeout: 60_000,
        env: testDatabase ? { DATABASE_URL: testDatabase } : {},
      },
});
