import { defineConfig, devices } from "@playwright/test";
import { PLAYGROUND, PLAYGROUND_PORT, SITE, SITE_PORT } from "./tests/visual/servers";

// Screenshots for visual review (tests/visual/screens.spec.ts): every page of the explorer site and the playground, a
// few open overlays and frames of a few entrances, written as PNGs under test-results/screens/ with an index.json. They
// are not compared with anything; people and agents look at them. Chromium only, on CI (.github/workflows/visual.yml,
// scripts/ci-visual.sh), never on a laptop. SCREENS=home,button,states,motion… narrows a run (see the spec).
// Both apps are built and previewed (one bundle per page instead of hundreds of dev modules), on their own ports.
const ci = !!process.env.CI;
const serve = (config: string, port: number, url: string) => ({
  command: `npx vite build --config ${config} --logLevel warn && npx vite preview --config ${config} --port ${port} --strictPort`,
  url,
  reuseExistingServer: !ci,
  timeout: 180_000,
});

export default defineConfig({
  testDir: "tests/visual",
  fullyParallel: true,
  // A CI job container has 2 CPUs (playwright.config.ts): the workflow shards across jobs instead.
  workers: ci ? Number(process.env.PW_WORKERS ?? 2) : undefined,
  retries: ci ? 1 : 0,
  // A full-page shot grows the viewport to the page's height and waits out fonts and motion first.
  timeout: 60_000,
  reporter: ci ? [["list"], ["github"]] : [["list"]],
  outputDir: "test-results/visual",
  globalSetup: "./tests/visual/global-setup.ts",
  globalTeardown: "./tests/visual/global-teardown.ts",
  use: { trace: "retain-on-failure" },
  webServer: [serve("site/vite.config.ts", SITE_PORT, SITE), serve("playground/vite.config.ts", PLAYGROUND_PORT, PLAYGROUND)],
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
