// Flattens src/css/stratum.css into one file, dist/stratum.css: every `@import` is inlined, and `@import "x" layer(l)`
// becomes `@layer l { … }`. Some bundlers mangle `@import … layer()` (webpack's CSS pipeline turns it into
// `@media layer(...)`, which matches nothing), so the shipped file has no `@import` at all.
// Also copies tokens.css and utilities.css (no imports) so every CSS export lives in dist. Run after the library build.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const src = join(root, "src/css"), out = join(root, "dist");
const importRe = /^@import\s+["']([^"']+)["']\s*(?:layer\(([^)]+)\))?\s*;[^\n]*\n?/gm;

function inline(file) {
  return readFileSync(file, "utf8").replace(importRe, (_, dep, layer) => {
    const body = inline(join(dirname(file), dep)).trim();
    return layer ? `@layer ${layer} {\n${body}\n}\n` : body + "\n";
  });
}

const css = inline(join(src, "stratum.css"));
// Anything left (url(), media-qualified, remote) is a form this script does not handle: fail rather than ship it.
if (/@import\b/.test(css)) throw new Error("dist/stratum.css에 풀리지 않은 @import가 남았습니다.");
let depth = 0;
for (const c of css.replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, "")) if ((depth += c === "{" ? 1 : c === "}" ? -1 : 0) < 0) break;
if (depth !== 0) throw new Error("dist/stratum.css의 중괄호가 맞지 않습니다.");

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "stratum.css"), css);
for (const f of ["tokens.css", "utilities.css"]) copyFileSync(join(src, f), join(out, f));
console.log(`css: dist/stratum.css ${(Buffer.byteLength(css) / 1024).toFixed(1)} kB (@import 0개), tokens.css, utilities.css`);
