// Packs the library like `npm publish` would, unpacks it into an empty consumer outside the repo, and checks that
// the tarball has the right files, imports in Node, resolves its CSS exports, and type-checks under `nodenext`.
// Run after `npm run build`.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const repo = resolve(import.meta.dirname, "..");
const tsc = join(repo, "node_modules/.bin/tsc");
const fail = (msg) => { throw new Error(msg); };
if (!existsSync(join(repo, "dist/index.js"))) fail("dist/index.js가 없습니다. 먼저 npm run build를 실행하세요.");

const tmp = mkdtempSync(join(tmpdir(), "stratum-pack-"));
try {
  // 1. Tarball contents.
  const [info] = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", tmp], { cwd: repo, encoding: "utf8" }));
  const files = info.files.map((f) => f.path);
  const banned = files.filter((f) => /\.test\.|(^|\/)test-|^playground\/|^tests\/|^design\/|^scripts\//.test(f));
  if (banned.length) fail(`넣으면 안 되는 파일: ${banned.join(", ")}`);
  for (const need of ["README.md", "package.json", "dist/index.js", "dist/index.d.ts", "dist/stratum.css", "dist/utilities.css", "dist/tokens.css"])
    if (!files.includes(need)) fail(`빠진 파일: ${need}`);
  console.log(`tarball: ${info.filename}, 파일 ${files.length}개, ${(info.size / 1024).toFixed(1)} kB (풀면 ${(info.unpackedSize / 1024).toFixed(1)} kB)`);

  // 2. Empty consumer: the package is a real directory (not a symlink) so its peer imports resolve from the consumer.
  const app = join(tmp, "consumer");
  const pkg = join(app, "node_modules/@yakihyuk0728/stratum-ui");
  mkdirSync(pkg, { recursive: true });
  execFileSync("tar", ["-xzf", join(tmp, info.filename), "-C", pkg, "--strip-components=1"]);
  for (const dep of ["react", "react-dom", "@types/react", "@types/react-dom"]) {
    mkdirSync(dirname(join(app, "node_modules", dep)), { recursive: true });
    symlinkSync(join(repo, "node_modules", dep), join(app, "node_modules", dep), "dir");
  }
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));

  // 3. Runtime import in Node, and every CSS export plus its @import targets.
  const probe = `
    const m = await import("@yakihyuk0728/stratum-ui");
    for (const name of ["Button", "Dialog", "Menu", "toast", "DataTable"]) if (!m[name]) throw new Error("export 없음: " + name);
    const { readFileSync, existsSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    for (const css of ["@yakihyuk0728/stratum-ui/stratum.css", "@yakihyuk0728/stratum-ui/utilities.css", "@yakihyuk0728/stratum-ui/tokens.css"]) {
      const url = import.meta.resolve(css), file = fileURLToPath(url);
      if (!existsSync(file)) throw new Error("CSS 없음: " + css);
      for (const [, dep] of readFileSync(file, "utf8").matchAll(/@import\\s+(?:url\\()?["']([^"']+)["']/g))
        if (dep.startsWith(".") && !existsSync(fileURLToPath(new URL(dep, url)))) throw new Error(css + "의 @import 대상 없음: " + dep);
    }
    // stratum.css ships flattened: no @import (webpack rewrites \`@import … layer()\` into a media query that matches
    // nothing), the layer order first, tokens outside any layer, then one block per layer in that order.
    const all = readFileSync(fileURLToPath(import.meta.resolve("@yakihyuk0728/stratum-ui/stratum.css")), "utf8");
    const code = all.replace(/\\/\\*[\\s\\S]*?\\*\\//g, "");
    if (/@import\\b/.test(code)) throw new Error("stratum.css에 @import가 남아 있습니다.");
    const layers = ["reset", "base", "components", "utilities"].map((l) => "stratum." + l);
    if (!code.startsWith("@layer " + layers.join(",") + ";")) throw new Error("stratum.css가 레이어 순서 선언으로 시작하지 않습니다.");
    const blocks = [...code.matchAll(/@layer ([\\w.]+)\\s*\\{/g)];
    if (blocks.map((b) => b[1]).join() !== layers.join()) throw new Error("레이어 블록 순서가 다릅니다: " + blocks.map((b) => b[1]).join(", "));
    if (!code.includes("--color-accent:")) throw new Error("stratum.css에 토큰이 없습니다.");
    console.log("Node import: export " + Object.keys(m).length + "개, CSS export 3개 확인, stratum.css는 @import 0개 + 레이어 블록 4개");
  `;
  execFileSync(process.execPath, ["--input-type=module", "-e", probe], { cwd: app, stdio: "inherit" });

  // 3b. CommonJS resolution (Jest, older tooling, require(esm) in Node): `exports` needs a `default` condition, or every
  // require.resolve throws ERR_PACKAGE_PATH_NOT_EXPORTED; package.json itself is exported for tools that read it.
  const cjs = `
    const name = "@yakihyuk0728/stratum-ui";
    const main = require.resolve(name);
    if (!main.endsWith("/dist/index.js")) throw new Error("require.resolve: " + main);
    for (const css of ["stratum.css", "tokens.css", "utilities.css"]) require.resolve(name + "/" + css);
    const pkg = require(name + "/package.json");
    if (!pkg.version || pkg.types !== "./dist/index.d.ts" || pkg.main !== "./dist/index.js") throw new Error("package.json: main/types");
    const m = require(name); // require(esm)
    for (const k of ["Button", "Dialog", "toast"]) if (!m[k]) throw new Error("require: export 없음: " + k);
    console.log("require: resolve·CSS 3개·package.json·require(esm) 확인 (" + pkg.version + ")");
  `;
  execFileSync(process.execPath, ["--input-type=commonjs", "-e", cjs], { cwd: app, stdio: "inherit" });

  // 4. Types under nodenext. skipLibCheck stays off so a broken import inside the shipped .d.ts is an error, not `any`.
  const tsconfig = (include) => JSON.stringify({
    compilerOptions: { module: "nodenext", moduleResolution: "nodenext", target: "es2022", jsx: "react-jsx", strict: true, noEmit: true, skipLibCheck: false, types: [], lib: ["es2023", "dom", "dom.iterable"] },
    include,
  });
  writeFileSync(join(app, "app.tsx"), `
import { useState } from "react";
import { Button, Dialog, Menu, DataTable, toast, type ButtonProps, type Column } from "@yakihyuk0728/stratum-ui";

const props: ButtonProps = { variant: "secondary", size: "sm" };
const columns: Column<{ id: number; title: string }>[] = [{ key: "title", header: "제목" }];
export function App() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...props} onClick={() => toast("저장했습니다")}>저장</Button>
      <Menu trigger={<Button>더 보기</Button>}><Menu.Item onSelect={() => setOpen(true)}>열기</Menu.Item></Menu>
      <Dialog open={open} onOpenChange={setOpen}><Dialog.Title>알림</Dialog.Title></Dialog>
      <DataTable aria-label="일정" columns={columns} rows={[{ id: 1, title: "회의" }]} getRowId={(r) => r.id} />
    </>
  );
}
`);
  writeFileSync(join(app, "tsconfig.json"), tsconfig(["app.tsx"]));
  execFileSync(tsc, ["-p", app], { cwd: app, stdio: "inherit" });

  // Negative control: the same setup must reject a missing export, or the check above proves nothing.
  writeFileSync(join(app, "bad.ts"), `import { NoSuchExport } from "@yakihyuk0728/stratum-ui";\nexport default NoSuchExport;\n`);
  writeFileSync(join(app, "tsconfig.bad.json"), tsconfig(["bad.ts"]));
  let rejected = false;
  try { execFileSync(tsc, ["-p", join(app, "tsconfig.bad.json")], { cwd: app, stdio: "pipe" }); } catch { rejected = true; }
  if (!rejected) fail("음성 대조 실패: 없는 export를 import해도 타입 검사가 통과합니다.");
  console.log("nodenext 타입 검사 통과 (skipLibCheck: false, 음성 대조 확인)");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
