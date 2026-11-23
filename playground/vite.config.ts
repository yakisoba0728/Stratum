import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({ root: "playground", plugins: [react()], // Tests run with HMR off, so an edit elsewhere in the repo never reloads a page mid-test.
  server: { host: "127.0.0.1", hmr: process.env.STRATUM_E2E ? false : undefined } });
