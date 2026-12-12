import { defineConfig, devices } from "@playwright/test";
const nexus = process.env.NEXUS_ACCEPTANCE === "1";
const port = nexus ? 14173 : 4173;
const localURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || localURL,
    trace: "retain-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `npm run dev -- --port ${port}`,
        url: localURL,
        reuseExistingServer: !nexus && !process.env.CI,
      },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  reporter: [["list"], ["html", { open: "never" }]],
});
