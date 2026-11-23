import { defineConfig, devices } from "@playwright/test";

// Real-input browser tests against the playground. They run on CI (scripts/ci-e2e.sh, .github/workflows/ci.yml), not on
// a laptop. Chromium runs every test; WebKit and Firefox run only the tests tagged @cross (behaviour that differs by
// engine: top-layer reopen/backdrop/Escape, touch and swipes, file pickers, IME, past engine crashes), unless PW_ALL_ENGINES=1
// (the workflow's manual all_engines run).
// The server is the built playground (vite build + preview): one bundle per page instead of hundreds of dev modules.
const port = Number(process.env.PW_PORT ?? 5199);
const all = process.env.PW_ALL_ENGINES === "1";
const ci = !!process.env.CI;
// Default: only @cross. All engines: everything except @chromium (axe, and motion read mid-flight: software-painted
// WebKit/Firefox in CI draw too few frames for those; engine-specific motion is what the @cross tests are for).
const cross = all ? { grepInvert: /@chromium/ } : { grep: /@cross/ };
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // A CI job container has 2 CPUs and 3.5 GB but reports the host's 24 cores: more workers only fight over the CPUs
  // (and 12 got the WebKit job OOM-killed). The workflow shards the suite across jobs instead.
  workers: ci ? Number(process.env.PW_WORKERS ?? 2) : undefined,
  // One retry on CI; a test that needed it is reported as flaky, not hidden.
  retries: ci ? 1 : 0,
  reporter: ci ? [["list"], ["github"]] : [["list"]],
  outputDir: `test-results/${port}`,
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  webServer: {
    command: `npx vite build --config playground/vite.config.ts --logLevel warn && npx vite preview --config playground/vite.config.ts --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !ci,
    timeout: 120_000,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, ...cross },
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, ...cross },
  ],
});
