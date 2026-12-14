// Tree-shaking checks, run after `npm run build`. Bundles small consumers of dist and fails when:
// 1. importing only `Button` is not much smaller than importing everything;
// 2. a bundle carries built-in text it doesn't use. Each component imports its own section (`combobox/messages.ts`),
//    and a section keeps its name in the bundle (`name:"combobox"`), so the sections of a bundle can be listed: they
//    must be exactly its components'. The helpers some sections call (time ranges, file sizes) and the whole tables
//    (koMessages, enMessages) must come only with what uses them.
import { build } from "vite";
import { gzipSync } from "node:zlib";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const dist = resolve("dist").replaceAll("\\", "/");
const lib = `${dist}/index.js`;
const dir = mkdtempSync(join(tmpdir(), "stratum-size-"));

async function bundle(name, code) {
  const input = join(dir, `${name}.js`);
  writeFileSync(input, code);
  const [out] = [await build({
    configFile: false, logLevel: "silent", root: dir,
    build: { write: false, minify: true, rollupOptions: { input, external: [/^react($|\/)/, /^react-dom($|\/)/] } },
  })].flat();
  const chunks = out.output.filter((c) => c.type === "chunk");
  const js = chunks.map((c) => c.code).join("\n");
  const modules = chunks.flatMap((c) => Object.entries(c.modules).filter(([, m]) => m.renderedLength > 0).map(([id]) => id.replaceAll("\\", "/")));
  return {
    min: Buffer.byteLength(js),
    gzip: gzipSync(js).length,
    sections: [...js.matchAll(/name:[`"']([A-Za-z]+)[`"'],ko:/g)].map((m) => m[1]).sort(),
    has: (file) => modules.includes(`${dist}/${file}`),
  };
}
const using = (names) => bundle(names.replace(/\W/g, ""), `import { ${names} } from "${lib}";\nconsole.log(${names});\n`);

// What each consumer's bundle should hold: its components' sections, and the helper modules they need.
const expected = [
  { use: "Button", sections: [] },
  { use: "Alert", sections: ["alert"] },
  { use: "Combobox", sections: ["combobox"] },
  { use: "DatePicker", sections: ["calendar", "datePicker", "popover"] },
  { use: "DataTable", sections: ["columnsMenu", "dataTable", "menu"] },
  { use: "Stat", sections: ["stat", "statusDot"] },
  { use: "TimeRangePicker", sections: ["calendar", "popover", "timeRangePicker"], modules: ["timerangepicker/ranges.js"] },
  { use: "FileUpload", sections: ["fileUpload", "progress"], modules: ["fileupload/files.js"] },
];
const helpers = ["timerangepicker/ranges.js", "fileupload/files.js", "locale/tables.js"];

try {
  const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
  const one = await using("Button");
  const all = await bundle("all", `import * as S from "${lib}";\nconsole.log(S);\n`);
  const ratio = one.min / all.min;
  const rows = { "전체": { min: kb(all.min), gzip: kb(all.gzip), sections: all.sections.length } };
  const problems = [];
  // shortcut: 10% is a loose bar for "tree-shaking works"; tighten to a byte budget once the API settles.
  if (ratio > 0.1) problems.push(`Button만 가져와도 전체의 ${(ratio * 100).toFixed(1)}%입니다(10% 이하여야 함).`);

  for (const { use, sections, modules = [] } of expected) {
    const b = await using(use);
    rows[use] = { min: kb(b.min), gzip: kb(b.gzip), sections: b.sections.length };
    if (b.sections.join() !== sections.join())
      problems.push(`${use}: 문구 섹션이 [${b.sections.join(", ")}]입니다. [${sections.join(", ")}]여야 합니다.`);
    for (const file of helpers) {
      if (b.has(file) !== modules.includes(file)) problems.push(`${use}: ${file}이 ${b.has(file) ? "들어 있습니다" : "빠졌습니다"}.`);
    }
  }
  // The whole tables bring every section (that is what they are for), and the time-range and file-size helpers with them.
  const tables = await using("koMessages");
  rows.koMessages = { min: kb(tables.min), gzip: kb(tables.gzip), sections: tables.sections.length };
  if (tables.sections.length !== all.sections.length) problems.push(`koMessages: 섹션 ${tables.sections.length}개(전체는 ${all.sections.length}개).`);

  console.table(rows);
  console.log(`Button만: 전체의 ${(ratio * 100).toFixed(1)}%`);
  if (problems.length) {
    console.error(`tree-shaking 검사 실패:\n${problems.map((p) => `- ${p}`).join("\n")}`);
    process.exitCode = 1;
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
