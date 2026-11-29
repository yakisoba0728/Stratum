import { resolve } from "node:path";

// Shared by playwright.visual.config.ts (the two preview servers) and screens.spec.ts (where to point and where to write).
export const ROOT = resolve(import.meta.dirname, "../..");
export const SITE_PORT = Number(process.env.VISUAL_SITE_PORT ?? 5291);
export const PLAYGROUND_PORT = Number(process.env.VISUAL_PLAYGROUND_PORT ?? 5292);
export const SITE = `http://127.0.0.1:${SITE_PORT}`;
export const PLAYGROUND = `http://127.0.0.1:${PLAYGROUND_PORT}`;
/** The screenshot tree: <app>/<route>-<viewport>-<theme>.png, states/, motion/ and index.json. */
export const OUT = resolve(ROOT, process.env.SCREENS_DIR ?? "test-results/screens");
/** One line per screenshot, appended by the workers; global-teardown.ts turns it into index.json. */
export const LOG = resolve(OUT, "index.jsonl");
