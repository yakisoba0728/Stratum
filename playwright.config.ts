import { defineConfig, devices } from "@playwright/test";

// Real-input browser tests against the playground, in all three engines. PW_PORT lets parallel runs use their own server.
const port = Number(process.env.PW_PORT ?? 5199);
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // CI runners report the host's cores but have a container's memory: 12 browsers got the WebKit job OOM-killed.
  workers: process.env.CI ? Number(process.env.PW_WORKERS ?? 4) : undefined,
  reporter: [["list"]],
  outputDir: `test-results/${port}`,
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  webServer: { command: `STRATUM_E2E=1 npx vite --config playground/vite.config.ts --port ${port} --strictPort`, url: `http://127.0.0.1:${port}`, reuseExistingServer: true },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
});
