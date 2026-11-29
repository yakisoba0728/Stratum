import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { LOG, OUT } from "./servers";
import { resolve } from "node:path";

// index.jsonl (one line per shot, from every worker) → index.json, sorted by file. A retried shot keeps its last line.
export default function teardown() {
  if (!existsSync(LOG)) return;
  const byFile = new Map<string, { file: string }>();
  for (const line of readFileSync(LOG, "utf8").split("\n")) if (line.trim()) {
    const entry = JSON.parse(line) as { file: string };
    byFile.set(entry.file, entry);
  }
  const screens = [...byFile.values()].sort((a, b) => a.file.localeCompare(b.file));
  writeFileSync(resolve(OUT, "index.json"), JSON.stringify({ count: screens.length, screens }, null, 1) + "\n");
  rmSync(LOG);
}
