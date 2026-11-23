import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  root: "playground",
  plugins: [react()],
  // Tests run with HMR off, so an edit elsewhere in the repo never reloads a page mid-test.
  server: { host: "127.0.0.1", hmr: process.env.STRATUM_E2E ? false : undefined },
  preview: { host: "127.0.0.1" },
  build: {
    outDir: "../dist-playground",
    emptyOutDir: true,
    // Ship the CSS as written: no lowering of light-dark(), color-mix(), @starting-style or nesting for older targets.
    target: "esnext",
    cssTarget: "esnext",
    rollupOptions: { input: { index: resolve(import.meta.dirname, "index.html"), decide: resolve(import.meta.dirname, "decide.html") } },
  },
});
