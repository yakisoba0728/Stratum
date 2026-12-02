import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    // One jsdom per worker instead of one per file (creating it was half the run). tests/setup.ts puts the document,
    // patched prototypes, timers and stubbed globals back after each file and drops the modules, so a file still starts
    // as if alone. Still the forks pool: dates.test.ts switches process.env.TZ, which threads don't pick up.
    isolate: false,
    // Everything a fake clock can take but the intervals. jsdom runs its animation frames and focus fixup on one
    // setInterval it starts only when none is running; started on a fake clock that a test then puts away, it never
    // ticks again, and every later file in the worker waits forever for a frame. Nothing here uses setInterval.
    fakeTimers: {
      toFake: ["setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "Date", "hrtime", "performance", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "Intl", "Temporal"],
    },
  },
});
