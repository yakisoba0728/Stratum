import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Library build: React components only; the CSS ships as source files (src/css) so Tailwind can process them.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: "src/react/index.ts", formats: ["es"], fileName: "index" },
    // Every export is a client component (hooks, DOM); the banner lets React Server Component apps import them.
    rollupOptions: { external: ["react", "react-dom", "react/jsx-runtime"], output: { banner: '"use client";' } },
    emptyOutDir: false,
    sourcemap: true,
  },
});
