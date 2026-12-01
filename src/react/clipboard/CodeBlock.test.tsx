import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { CodeBlock } from "./CodeBlock.js";
import { highlights, tokenize, tokenLines, type TokenType } from "./highlight.js";

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "clipboard");
});

/** The texts of the tokens of `type`. */
const of = (code: string, lang: string, type: TokenType) => tokenize(code, lang).filter((t) => t.type === type).map((t) => t.text);

describe("tokenize", () => {
  const samples: [string, string][] = [
    ["tsx", 'import { Button } from "@yakihyuk0728/stratum-ui";\n\n// 저장 버튼\nexport function Save() {\n  return <Button variant="secondary" onClick={() => save(1)}>저장</Button>;\n}\n'],
    ["css", "/* 강조 */\n.card:hover { color: var(--color-accent); padding: 8px 1.5rem; }\n@media (min-width: 640px) { .card { display: grid !important; } }"],
    ["sh", "# 설치\n$ npm install --save-dev vitest && echo \"$HOME\" | grep -v ${USER}"],
    ["json", '{ "name": "앱", "version": 3, "private": true, "tags": ["ui", null] }'],
    ["html", '<!-- 머리 -->\n<a href="/docs" class=\'link\'>문서</a>'],
    ["text", "그냥 글자 <b> const"],
  ];
  it.each(samples)("%s: the tokens join back into the code", (lang, code) => {
    expect(tokenize(code, lang).map((t) => t.text).join("")).toBe(code);
  });

  it("tsx: keywords, strings, comments, tags, attributes, numbers, calls", () => {
    const code = samples[0]![1];
    expect(of(code, "tsx", "keyword")).toEqual(["import", "from", "export", "function", "return"]);
    expect(of(code, "tsx", "string")).toEqual(['"@yakihyuk0728/stratum-ui"', '"secondary"']);
    expect(of(code, "tsx", "comment")).toEqual(["// 저장 버튼"]);
    expect(of(code, "tsx", "tag")).toEqual(["Button", "Button"]);
    expect(of(code, "tsx", "attr")).toEqual(["variant", "onClick"]);
    expect(of(code, "tsx", "number")).toEqual(["1"]);
    expect(of(code, "tsx", "function")).toEqual(["Save", "save"]);
    // Plain ts has no JSX: a generic is not a tag.
    expect(of("const xs: Array<string> = []", "ts", "tag")).toEqual([]);
  });

  it("a comment or template string over several lines is split per line", () => {
    const lines = tokenLines("/* 하나\n둘 */\nconst a = `x\ny`;", "js");
    expect(lines).toHaveLength(4);
    expect(lines[1]).toEqual([{ type: "comment", text: "둘 */" }]);
    expect(lines[3]![0]).toEqual({ type: "string", text: "y`" });
  });

  it("css: properties (not selectors), at-rules, custom properties, numbers, functions", () => {
    const code = samples[1]![1];
    expect(of(code, "css", "property")).toEqual(["color", "padding", "display"]);
    expect(of(code, "css", "keyword")).toEqual(["@media", "!important"]);
    expect(of(code, "css", "variable")).toEqual(["--color-accent"]);
    expect(of(code, "css", "number")).toEqual(["8px", "1.5rem", "640px"]);
    expect(of(code, "css", "function")).toEqual(["var"]);
    expect(of(".btn:not(:disabled),\na:hover {", "css", "property")).toEqual([]);
  });

  it("sh: commands, flags, variables, strings, comments", () => {
    const code = samples[2]![1];
    expect(of(code, "sh", "comment")).toEqual(["# 설치"]);
    expect(of(code, "sh", "function")).toEqual(["npm", "echo", "grep"]);
    expect(of(code, "sh", "attr")).toEqual(["--save-dev", "-v"]);
    expect(of(code, "sh", "variable")).toEqual(["${USER}"]);
    expect(of(code, "sh", "string")).toEqual(['"$HOME"']);
    expect(highlights("bash")).toBe(true);
  });

  it("json: keys, strings, numbers, literals", () => {
    const code = samples[3]![1];
    expect(of(code, "json", "property")).toEqual(['"name"', '"version"', '"private"', '"tags"']);
    expect(of(code, "json", "string")).toEqual(['"앱"', '"ui"']);
    expect(of(code, "json", "number")).toEqual(["3"]);
    expect(of(code, "json", "keyword")).toEqual(["true", "null"]);
  });

  it("html: comments, tags, attributes, strings; unknown languages stay plain", () => {
    const code = samples[4]![1];
    expect(of(code, "html", "comment")).toEqual(["<!-- 머리 -->"]);
    expect(of(code, "html", "tag")).toEqual(["a", "a"]);
    expect(of(code, "html", "attr")).toEqual(["href", "class"]);
    expect(of(code, "html", "string")).toEqual(['"/docs"', "'link'"]);
    expect(tokenize("const a", "python")).toEqual([{ text: "const a" }]);
    expect(tokenize("const a", undefined)).toEqual([{ text: "const a" }]);
    expect(highlights("python")).toBe(false);
  });

  it("a regex literal is a string: the /* or // in it starts no comment", () => {
    const code = 'const trim = (s) => s.replace(/\\/*$/, "");\nexport function save() {\n  return fetch("/api");\n}';
    expect(of(code, "ts", "comment")).toEqual([]);
    expect(of(code, "ts", "string")).toEqual(["/\\/*$/", '""', '"/api"']);
    expect(of(code, "ts", "keyword")).toEqual(["const", "export", "function", "return"]);
    const url = "const isUrl = /^https?:\\/\\//.test(s) && ok(s); // 주소";
    expect(of(url, "js", "string")).toEqual(["/^https?:\\/\\//"]);
    expect(of(url, "js", "comment")).toEqual(["// 주소"]);
    expect(of("if (x) return /[/]+$/gi.test(p);", "js", "string")).toEqual(["/[/]+$/gi"]);
    // Division stays division.
    expect(of("const half = total / 2 / count;\nconst r = (a + b) / 2;", "js", "string")).toEqual([]);
    expect(of("{/* 주석 */}\n<br />", "tsx", "comment")).toEqual(["/* 주석 */"]);
  });

  it("text between tags: an apostrophe starts no string, and the closing tag keeps its colour", () => {
    const tsx = "<p>Don't save yet</p>\n<Button variant=\"x\" />";
    expect(tokenLines(tsx, "tsx")[0]).toEqual([{ text: "<" }, { type: "tag", text: "p" }, { text: ">Don't save yet</" }, { type: "tag", text: "p" }, { text: ">" }]);
    expect(of(tsx, "tsx", "string")).toEqual(['"x"']);
    expect(of("<p>Don't save = yet</p>", "html", "string")).toEqual([]);
    expect(of("<p>Don't save = yet</p>", "html", "attr")).toEqual([]);
    expect(of("<p>Don't save yet</p>", "html", "tag")).toEqual(["p", "p"]);
  });

  it("html: an attribute value over two lines is one string", () => {
    const lines = tokenLines('<path d="M0 0\n  L10 10" fill="red" />', "html");
    expect(lines[1]).toEqual([{ type: "string", text: '  L10 10"' }, { text: " " }, { type: "attr", text: "fill" }, { text: "=" }, { type: "string", text: '"red"' }, { text: " />" }]);
  });

  it("tsx: a type argument is not a tag; a property named like a keyword is not a keyword", () => {
    expect(of('const [v, setV] = useState<string>("");', "tsx", "tag")).toEqual([]);
    expect(of("return <div>{items.map((i) => <Item key={i} />)}</div>;", "tsx", "tag")).toEqual(["div", "Item", "div"]);
    expect(of("if (props.type === e.target.default) x.delete(this, ...this.rest);", "js", "keyword")).toEqual(["if", "this", "this"]);
  });

  it("css: a selector list over lines is not a property; a value over lines still is", () => {
    expect(of("a:hover,\na:focus-visible {\n  color: red;\n}", "css", "property")).toEqual(["color"]);
    expect(of(".a {\n  font-family: a,\n    b;\n  color: red\n}", "css", "property")).toEqual(["font-family", "color"]);
  });

  it("a language name from Object.prototype is just an unknown language", () => {
    for (const lang of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      expect(highlights(lang)).toBe(false);
      expect(tokenize("const a", lang)).toEqual([{ text: "const a" }]);
    }
    // It used to throw while rendering, on the server too.
    expect(renderToString(<CodeBlock code="x" language="__proto__" />)).toContain("__proto__");
    const { container } = render(<CodeBlock code="x" language="constructor" />);
    expect(container.querySelector(".code-block")).not.toHaveAttribute("data-language");
  });

  it("a long unquoted word takes linear time", () => {
    // Each rule that could start inside a word tried every position to the word's end: 40,000 characters took 17 s.
    const code = "x".repeat(100_000) + "\n" + "a1-".repeat(30_000);
    for (const lang of ["tsx", "css", "sh", "html"]) {
      const t0 = performance.now();
      expect(tokenize(code, lang).map((t) => t.text).join("")).toBe(code);
      expect(performance.now() - t0).toBeLessThan(1000);
    }
  });
});

describe("CodeBlock", () => {
  it("shows the title and language in a bar, one line per line, coloured tokens", () => {
    const { container } = render(<CodeBlock title="Save.tsx" language="tsx" code={'const a = "b";\nexport default a;\n'} />);
    const block = container.querySelector(".code-block")!;
    expect(block).toHaveAttribute("data-header");
    expect(block).toHaveAttribute("data-language", "tsx");
    expect(block.querySelector(".code-block-title")).toHaveTextContent("Save.tsx");
    expect(block.querySelector(".code-block-language")).toHaveTextContent("tsx");
    // The trailing newline is not an empty last line.
    expect(block.querySelectorAll(".code-line")).toHaveLength(2);
    // Each line but the last ends in a real newline (Firefox copies a selection of block spans without breaks).
    expect(block.querySelector("code")!.textContent).toBe('const a = "b";\nexport default a;');
    expect(block.querySelectorAll(".code-line")[0]!.textContent).toBe('const a = "b";\n');
    expect([...block.querySelectorAll(".tok-keyword")].map((e) => e.textContent)).toEqual(["const", "export", "default"]);
    expect(block.querySelector(".tok-string")).toHaveTextContent('"b"');
    // The copy button is in the bar.
    expect(block.querySelector(".code-block-header .code-block-copy")).toBe(screen.getByRole("button", { name: "코드 복사" }));
  });

  it("without a title or language, no bar; the copy button sits in the corner", () => {
    const { container } = render(<CodeBlock code="echo 안녕" />);
    expect(container.querySelector(".code-block-header")).toBeNull();
    expect(container.querySelector(".code-block > .code-block-copy")).toHaveAccessibleName("코드 복사");
    expect(container.querySelector(".tok-function")).toBeNull();
  });

  it("copies the code as given", async () => {
    vi.stubGlobal("isSecureContext", true);
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<CodeBlock language="sh" code={"npm run build\n"} copyLabel="명령 복사" />);
    fireEvent.click(screen.getByRole("button", { name: "명령 복사" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("npm run build\n"));
  });

  it("line numbers: a gutter as wide as the last number, counting from startLine", () => {
    const code = Array.from({ length: 12 }, (_, i) => `line ${i}`).join("\n");
    const { container } = render(<CodeBlock code={code} lineNumbers startLine={95} />);
    const block = container.querySelector<HTMLElement>(".code-block")!;
    expect(block).toHaveAttribute("data-line-numbers");
    expect(block.style.getPropertyValue("--code-gutter")).toBe("3ch"); // 95…106
    expect(block.querySelector("code")!.style.counterReset).toBe("code-line 94");
  });

  it("wrap, maxHeight, no copy, no highlight, hidden language", () => {
    const { container } = render(<CodeBlock code="const a" language="ts" wrap maxHeight={200} copy={false} highlight={false} showLanguage={false} />);
    const block = container.querySelector<HTMLElement>(".code-block")!;
    expect(block).toHaveAttribute("data-wrap");
    expect(block.style.getPropertyValue("--code-max-height")).toBe("200px");
    expect(screen.queryByRole("button")).toBeNull();
    expect(block.querySelector(".tok-keyword")).toBeNull();
    expect(block.querySelector(".code-block-header")).toBeNull();
  });

  it("is a named, focusable region on the server; once measured, only while it scrolls", () => {
    const html = renderToString(<CodeBlock title="config.json" code="{}" />);
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="config.json"');
    expect(html).toContain('tabindex="0"');
    // jsdom has no layout: nothing overflows, so the plain <pre> isn't a stop.
    const { container } = render(<CodeBlock code="{}" label="설정" />);
    const pre = container.querySelector("pre")!;
    expect(pre).not.toHaveAttribute("role");
    expect(pre).not.toHaveAttribute("tabindex");
    // A long line that overflows: the region comes back, named by `label`.
    const proto = HTMLPreElement.prototype;
    Object.defineProperty(proto, "scrollWidth", { get: () => 900, configurable: true });
    Object.defineProperty(proto, "clientWidth", { get: () => 300, configurable: true });
    try {
      render(<CodeBlock code={"a".repeat(400)} label="긴 줄" />);
      const region = screen.getByRole("region", { name: "긴 줄" });
      expect(region.tagName).toBe("PRE");
      expect(region).toHaveAttribute("tabindex", "0");
    } finally {
      Reflect.deleteProperty(proto, "scrollWidth");
      Reflect.deleteProperty(proto, "clientWidth");
    }
  });
});
