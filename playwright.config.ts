import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.DEMO_TEST_BASE_URL ?? "http://127.0.0.1:3842";

export default defineConfig({
  testDir: "./tests",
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
      },
});
