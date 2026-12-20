import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:33362", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
    },
  ],
  webServer: {
    command: "pnpm dev --hostname 127.0.0.1 --port 33362",
    url: "http://127.0.0.1:33362",
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_API_MODE: "mock", NEXT_TELEMETRY_DISABLED: "1" },
    timeout: 120000,
  },
});
