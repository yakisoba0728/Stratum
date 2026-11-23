import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Library build: React components only; the CSS ships as source files (src/css) so Tailwind can process them.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: "src/react/index.ts", formats: ["es"], fileName: (_format, name) => `${name}.js` },
    // Every export is a client component (hooks, DOM); the banner lets React Server Component apps import them.
    // One file per source module: with package.json `sideEffects`, bundlers drop whole unused modules
    // (a single file keeps top-level `Object.assign`/`createContext` calls, so importing Button pulled in ~40%).
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime"],
      output: { banner: '"use client";', preserveModules: true, preserveModulesRoot: "src/react" },
    },
    emptyOutDir: false,
    sourcemap: true,
  },
});
