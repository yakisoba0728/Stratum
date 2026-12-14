import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const sources = (readdirSync(root, { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("messages.ts"))
  .map((f) => join(root, f));

describe("JSDoc defaults", () => {
  // Built-in text follows LocaleProvider, so a documented default names both tables, as the rest do:
  // `Default "도구 모음" / "Toolbar"`. A Korean-only default reads as if the text never changed with the locale.
  it('a default quoted in Korean also gives the English text ("…" / "…")', () => {
    const korean = /"[^"]*[가-힣][^"]*"/;
    const offenders: string[] = [];
    for (const file of sources) {
      for (const raw of readFileSync(file, "utf8").match(/\/\*\*[\s\S]*?\*\//g) ?? []) {
        // One line of text: the comment's line breaks and leading stars out.
        const block = raw.replace(/\n\s*\*(?!\/) ?/g, " ");
        const at = block.search(/\bdefault/i);
        // The default's own sentence (up to ". " or "; "), not an example further on.
        const sentence = at < 0 ? "" : block.slice(at).split(/[.;] /)[0]!;
        if (!korean.test(sentence)) continue;
        if (/" \/ "/.test(block) || /\bin Korean\b/.test(block)) continue;
        offenders.push(`${relative(root, file)}: ${block.slice(at, at + 80).replace(/\s+/g, " ")}`);
      }
    }
    // Combobox and the virtual list are being changed elsewhere at the same time (VirtualList's loading text is one).
    expect(offenders.filter((o) => !/^(combobox|virtual)\//.test(o))).toEqual([]);
  });
});
