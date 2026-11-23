// Flattens src/css/stratum.css into one file, dist/stratum.css: every `@import` is inlined, and `@import "x" layer(l)`
// becomes `@layer l { … }`. Some bundlers mangle `@import … layer()` (webpack's CSS pipeline turns it into
// `@media layer(...)`, which matches nothing), so the shipped file has no `@import` at all.
// Also writes tokens.css and utilities.css (no imports) so every CSS export lives in dist. All three are minified (no
// targets, so nothing is lowered: light-dark(), color-mix(), @starting-style ship as written). Run after the library build.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { transform } from "lightningcss";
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

const minify = (name, code) => transform({ filename: name, code: Buffer.from(code), minify: true }).code;
mkdirSync(out, { recursive: true });
// The minifier drops the layer-order statement (the blocks already come in that order) and moves the unlayered tokens
// last; put the statement back first, so the order holds even when an app declares these layer names before us.
const order = /^@layer\s+[\w.]+(?:\s*,\s*[\w.]+)*\s*;/m.exec(css)?.[0].replace(/\s+/g, "").replace("@layer", "@layer ");
if (!order) throw new Error("stratum.css에 레이어 순서 선언이 없습니다.");
const flat = order + minify("stratum.css", css);
writeFileSync(join(out, "stratum.css"), flat);
for (const f of ["tokens.css", "utilities.css"]) writeFileSync(join(out, f), minify(f, readFileSync(join(src, f), "utf8")));
console.log(`css: dist/stratum.css ${(flat.length / 1024).toFixed(1)} kB 압축 (@import 0개), tokens.css, utilities.css`);
