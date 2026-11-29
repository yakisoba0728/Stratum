import { mkdirSync, rmSync } from "node:fs";
import { OUT } from "./servers";

// A fresh tree each run: a stale PNG from an earlier run must never pass for a new one.
export default function setup() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
}
