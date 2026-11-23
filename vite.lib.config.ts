import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Library build: React components only. The CSS is bundled separately (scripts/bundle-css.mjs → dist/stratum.css).
export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: "src/react/index.ts", formats: ["es"], fileName: (_format, name) => `${name}.js` },
    // One file per source module: with package.json `sideEffects`, bundlers drop whole unused modules
    // (a single file keeps top-level `Object.assign`/`createContext` calls, so importing Button pulled in ~40%).
    // "use client" goes only on modules that import React (components, hooks); the barrels and pure helpers
    // (formatBytes, toISODate, pageItems, reducedMotion…) stay plain, so a server component can call them.
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime"],
      output: {
        banner: (chunk) => (chunk.imports.some((id) => /^react(-dom)?(\/|$)/.test(id)) ? '"use client";' : ""),
        preserveModules: true,
        preserveModulesRoot: "src/react",
      },
    },
    emptyOutDir: false,
    sourcemap: true,
  },
});
