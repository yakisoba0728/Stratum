import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// The explorer consumes Stratum the way an app does: through the package name. These aliases point that name at the
// source (src/), so the site always shows the library as it is in the repo, with no build step in between.
const src = resolve(import.meta.dirname, "../src");

export default defineConfig({
  root: import.meta.dirname,
  // Relative asset URLs: the built site works from any folder of any static host (hash routing needs no server rules).
  base: "./",
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@yakihyuk0728\/stratum-ui\/stratum\.css$/, replacement: resolve(src, "css/stratum.css") },
      { find: /^@yakihyuk0728\/stratum-ui$/, replacement: resolve(src, "react/index.ts") },
    ],
  },
  server: { host: "127.0.0.1" },
  preview: { host: "127.0.0.1" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Ship the CSS as written: no lowering of light-dark(), color-mix(), @starting-style or nesting (as the playground).
    target: "esnext",
    cssTarget: "esnext",
  },
});
