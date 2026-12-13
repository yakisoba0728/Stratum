import { describe, expect, it } from "vitest";
import { ansiCss, parseAnsi, stripAnsi } from "./ansi.js";
import { compile, firstFrom, inLine, matchLine, search, type LogMatch } from "./search.js";

const E = "\x1b";

describe("parseAnsi", () => {
  it("leaves text without escapes alone", () => {
    expect(parseAnsi("plain line")).toEqual({ text: "plain line", spans: [] });
  });

  it("turns SGR codes into styled runs over the plain text", () => {
    const r = parseAnsi(`${E}[32mOK${E}[0m done ${E}[1;31mFAIL${E}[22m!${E}[m`);
    expect(r.text).toBe("OK done FAIL!");
    expect(r.spans).toEqual([
      { start: 0, end: 2, style: { fg: 2 } },
      { start: 8, end: 12, style: { fg: 1, bold: true } },
      { start: 12, end: 13, style: { fg: 1 } },
    ]);
  });

  it("bright, background, 256-colour and true colour", () => {
    expect(parseAnsi(`${E}[91;104mx`).spans[0]!.style).toEqual({ fg: 9, bg: 12 });
    expect(parseAnsi(`${E}[38;5;3mx`).spans[0]!.style).toEqual({ fg: 3 });
    expect(parseAnsi(`${E}[38;5;196mx`).spans[0]!.style).toEqual({ fg: "rgb(255 0 0)" });
    expect(parseAnsi(`${E}[48;5;244mx`).spans[0]!.style).toEqual({ bg: "rgb(128 128 128)" });
    expect(parseAnsi(`${E}[38;2;10;20;30mx`).spans[0]!.style).toEqual({ fg: "rgb(10 20 30)" });
    // Colon separators (ITU T.416) too, and an out-of-range colour is ignored.
    expect(parseAnsi(`${E}[38:2:1:2:3mx`).spans[0]!.style).toEqual({ fg: "rgb(1 2 3)" });
    expect(parseAnsi(`${E}[38;5;999mx`).spans).toEqual([]);
  });

  it("resets: 0 and empty clear all; 39/49/22/23/24 clear one", () => {
    const r = parseAnsi(`${E}[1;3;4;33;44ma${E}[39mb${E}[49mc${E}[23;24md${E}[22me${E}[0mf`);
    expect(r.spans.map((s) => s.style)).toEqual([
      { bold: true, italic: true, underline: true, fg: 3, bg: 4 },
      { bold: true, italic: true, underline: true, bg: 4 },
      { bold: true, italic: true, underline: true },
      { bold: true },
    ]);
    expect(r.text).toBe("abcdef");
  });

  it("drops other escapes: cursor moves, erase, OSC titles and links", () => {
    const r = parseAnsi(`${E}[2K${E}[1Gbuild ${E}]0;title${E}\\${E}]8;;https://x.dev${E}\\link${E}]8;;${E}\\ ${E}[32mok`);
    expect(r.text).toBe("build link ok");
    expect(r.spans).toEqual([{ start: 11, end: 13, style: { fg: 2 } }]);
  });

  it("the same style again is one run", () => {
    expect(parseAnsi(`${E}[31mab${E}[31mcd`).spans).toEqual([{ start: 0, end: 4, style: { fg: 1 } }]);
  });

  it("stripAnsi keeps only the text", () => {
    expect(stripAnsi(`${E}[1m${E}[31merror${E}[0m: ${E}[4mfile${E}[24m`)).toBe("error: file");
    expect(stripAnsi("no escapes")).toBe("no escapes");
  });

  it("ansiCss: palette variables, bold brightens the first 8, inverse swaps", () => {
    expect(ansiCss({ fg: 1 })).toEqual({ color: "var(--log-ansi-1)" });
    expect(ansiCss({ fg: 1, bold: true })).toEqual({ color: "var(--log-ansi-9)", fontWeight: "600" });
    expect(ansiCss({ fg: "rgb(1 2 3)", bg: 4, underline: true, strike: true })).toEqual({
      color: "rgb(1 2 3)", backgroundColor: "var(--log-ansi-4)", textDecorationLine: "underline line-through",
    });
    expect(ansiCss({ fg: 2, inverse: true })).toEqual({ color: "var(--log-bg)", backgroundColor: "var(--log-ansi-2)" });
    expect(ansiCss({ dim: true, italic: true })).toEqual({ opacity: "0.7", fontStyle: "italic" });
  });
});

describe("search", () => {
  const lines = ["GET /api 200", "GET /login 302", "POST /api 500", "get /health 200"];
  const at = (i: number) => lines[i]!;

  it("plain text, case-insensitive by default; special characters are literal", () => {
    const re = compile("get")!;
    expect(search(at, lines.length, re).map((m) => m.line)).toEqual([0, 1, 3]);
    expect(search(at, lines.length, compile("get", { caseSensitive: true })!).map((m) => m.line)).toEqual([3]);
    expect(search(at, lines.length, compile("/api")!)).toEqual([
      { line: 0, start: 4, end: 8 },
      { line: 2, start: 5, end: 9 },
    ]);
    expect(search(() => "a.b axb", 1, compile("a.b")!)).toHaveLength(1);
  });

  it("regular expressions, and an invalid one finds nothing", () => {
    expect(search(at, lines.length, compile("\\b[45]\\d\\d$", { regex: true })!).map((m) => m.line)).toEqual([2]);
    expect(compile("(", { regex: true })).toBeNull();
    expect(compile("")).toBeNull();
  });

  it("a pattern that matches empty text doesn't loop", () => {
    const out: LogMatch[] = [];
    matchLine("abc", compile("x*", { regex: true })!, 0, out);
    expect(out).toEqual([]);
  });

  it("several matches in a line, and searching only new lines", () => {
    const out = search((i) => ["aa a", "b", "a"][i]!, 2, compile("a")!);
    expect(out.map((m) => [m.line, m.start])).toEqual([[0, 0], [0, 1], [0, 3]]);
    const more = search((i) => ["aa a", "b", "a"][i]!, 3, compile("a")!, 2, out.slice());
    expect(more.map((m) => m.line)).toEqual([0, 0, 0, 2]);
  });

  it("firstFrom wraps to the first; inLine slices one line's matches", () => {
    const ms = [{ line: 2, start: 0, end: 1 }, { line: 2, start: 3, end: 4 }, { line: 7, start: 0, end: 1 }];
    expect(firstFrom(ms, 0)).toBe(0);
    expect(firstFrom(ms, 3)).toBe(2);
    expect(firstFrom(ms, 8)).toBe(0);
    expect(firstFrom([], 0)).toBe(-1);
    expect(inLine(ms, 2)).toEqual({ from: 0, to: 2 });
    expect(inLine(ms, 5)).toEqual({ from: 2, to: 2 });
  });
});
