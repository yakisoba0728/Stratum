// Tree-shaking check: bundles a consumer that imports only `Button` from dist and compares it with importing everything.
// Run after `npm run build`. Exits non-zero if the Button-only bundle is not much smaller than the full one.
import { build } from "vite";
import { gzipSync } from "node:zlib";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const lib = resolve("dist/index.js").replaceAll("\\", "/");
const dir = mkdtempSync(join(tmpdir(), "stratum-size-"));

async function bundle(name, code) {
  const input = join(dir, `${name}.js`);
  writeFileSync(input, code);
  const [out] = [await build({
    configFile: false, logLevel: "silent", root: dir,
    build: { write: false, minify: true, rollupOptions: { input, external: [/^react($|\/)/, /^react-dom($|\/)/] } },
  })].flat();
  const js = out.output.filter((c) => c.type === "chunk").map((c) => c.code).join("\n");
  return { min: Buffer.byteLength(js), gzip: gzipSync(js).length };
}

try {
  const one = await bundle("button", `import { Button } from "${lib}";\nconsole.log(Button);\n`);
  const all = await bundle("all", `import * as S from "${lib}";\nconsole.log(S);\n`);
  const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
  console.table({ Button: { min: kb(one.min), gzip: kb(one.gzip) }, "전체": { min: kb(all.min), gzip: kb(all.gzip) } });
  const ratio = one.min / all.min;
  console.log(`Button만: 전체의 ${(ratio * 100).toFixed(1)}%`);
  // shortcut: 10% is a loose bar for "tree-shaking works"; tighten to a byte budget once the API settles.
  if (ratio > 0.1) { console.error("tree-shaking이 동작하지 않습니다: Button만 가져와도 전체의 10%를 넘습니다."); process.exitCode = 1; }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
