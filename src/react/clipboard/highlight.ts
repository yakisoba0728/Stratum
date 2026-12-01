// A small, dependency-free highlighter for CodeBlock: one regular expression per language, tried left to right, each
// alternative one token type. It colours what helps reading (comments, strings, keywords, tags, attributes, numbers,
// properties); it is not a parser, so an odd construct may come out plain. No React: it runs on the server too.
// A rule that can start inside a word (it ends in a lookahead such as `(?=\()`) is anchored at the word's start with a
// lookbehind: otherwise each position of a long unquoted word tries it to the word's end, quadratic in its length.

export type TokenType = "comment" | "keyword" | "string" | "number" | "tag" | "attr" | "property" | "function" | "variable";
export interface Token { type?: TokenType; text: string }

/** A token type, or null for text a rule claims only so that later rules don't colour it. */
type Rule = [TokenType | null, string];

const STRING = String.raw`"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?`;
const BLOCK_COMMENT = String.raw`\/\*[\s\S]*?(?:\*\/|$(?![\s\S]))`;

const JS_KEYWORDS = [
  "import", "from", "export", "default", "const", "let", "var", "function", "return", "async", "await", "new", "if", "else",
  "for", "while", "do", "switch", "case", "break", "continue", "try", "catch", "finally", "throw", "class", "extends",
  "implements", "interface", "type", "enum", "as", "of", "in", "typeof", "instanceof", "void", "delete", "yield", "this",
  "super", "true", "false", "null", "undefined", "static", "public", "private", "protected", "readonly", "declare",
  "namespace", "keyof", "satisfies",
];

const js = (jsx: boolean): Rule[] => [
  ["comment", String.raw`\/\/[^\n]*|${BLOCK_COMMENT}`],
  // A quote right after a letter or digit is an apostrophe (JSX text: "Don't"), never the start of a string.
  ["string", String.raw`"(?:[^"\\\n]|\\.)*"?|(?<![A-Za-z0-9])'(?:[^'\\\n]|\\.)*'?|\x60(?:[^\x60\\]|\\[\s\S])*\x60?`],
  // A regex literal: a slash where a value starts (after an operator, an opening bracket, a keyword such as return, or
  // at the start of a line) is not division. Read as a whole, so the `/*` in /\/*$/ or the `//` in /^https?:\/\//
  // doesn't start a comment (it coloured the rest of the file). Not after ) ] or }: there it divides, or closes a JSX
  // tag (<X a={b} />).
  ["string", String.raw`(?<=(?:^|[(,=:[!&|?{;]|\b(?:return|typeof|case|yield|await|void|throw|in|of|delete))[ \t]*)\/(?![*/])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[dgimsuyv]*`],
  // JSX: a tag name right after </, or after < that doesn't follow a name (useState<string> is a type argument), and an
  // attribute name right before = (not == or =>).
  ...(jsx ? ([
    ["tag", String.raw`(?<=(?<![\w$])<|<\/)[A-Za-z][\w.:-]*`],
    ["attr", String.raw`(?<![\w-])[A-Za-z_][\w-]*(?==(?![=>]))`],
  ] as Rule[]) : []),
  // Not after a member dot: props.type and x.delete() are names (a spread, ...this, still is the keyword).
  ["keyword", String.raw`(?<!(?:^|[^.])\.)\b(?:${JS_KEYWORDS.join("|")})\b`],
  ["number", String.raw`\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?)\b`],
  ["function", String.raw`(?<![\w$])[A-Za-z_$][\w$]*(?=\()`],
];

const css: Rule[] = [
  ["comment", BLOCK_COMMENT],
  ["string", STRING],
  ["keyword", String.raw`@[\w-]+|!important\b`],
  ["variable", String.raw`--[\w-]+`],
  // A property is a name before a colon whose value ends the declaration (`a:hover {` is a selector, not a property).
  // A value may end at the end of its line (the last declaration before `}` on the next), unless it ends in a comma:
  // then it is a property only if a `;` or `}` comes before the next `{` (font-family: a,⏎b; is one; a:hover,⏎a:focus {
  // is a selector list).
  ["property", String.raw`(?<![\w.#:-])[a-zA-Z-]+(?=\s*:(?!:)[^;{}\n]*(?:;|\}|(?<!,[ \t]*)$|$(?=[^{};]{0,2000}[;}])))`],
  ["function", String.raw`(?<![\w-])[\w-]+(?=\()`],
  ["number", String.raw`#[\da-fA-F]{3,8}\b|-?(?:\b\d+(?:\.\d+)?|\.\d+)(?:%|[a-zA-Z]+\b)?`],
];

const sh: Rule[] = [
  ["comment", String.raw`(?<=^|\s)#[^\n]*`],
  ["string", STRING],
  ["variable", String.raw`\$\{[^}\n]*\}?|\$[\w@#?*!$-]+`],
  ["keyword", String.raw`\b(?:if|then|else|elif|fi|for|while|until|do|done|case|esac|function|in|export|local|return)\b`],
  // The command: the first word of a line (after a `$ ` prompt) or after a pipe, ; or &&.
  ["function", String.raw`(?<=^[ \t]*(?:\$[ \t]+)?|[|;&][ \t]*)[\w./-]+`],
  ["attr", String.raw`(?<=\s)--?[A-Za-z][\w-]*`],
  ["number", String.raw`(?<![\w-])\d+(?:\.\d+)*\b`],
];

const json: Rule[] = [
  ["property", String.raw`"(?:[^"\\\n]|\\.)*"(?=\s*:)`],
  ["string", String.raw`"(?:[^"\\\n]|\\.)*"?`],
  ["keyword", String.raw`\b(?:true|false|null)\b`],
  ["number", String.raw`-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b`],
];

const html: Rule[] = [
  ["comment", String.raw`<!--[\s\S]*?(?:-->|$(?![\s\S]))`],
  // Text between tags is plain: an apostrophe in it (Don't) is not a string, nor `a = b` an attribute.
  [null, String.raw`(?<=>)[^<]+`],
  ["tag", String.raw`(?<=<\/?)[A-Za-z][\w:-]*`],
  ["attr", String.raw`(?<=\s)[A-Za-z_:@][\w:.-]*(?=\s*=)`],
  // An attribute value may run over lines (an SVG path, a long class list); one left open ends with its line.
  ["string", String.raw`"[^"]*"|'[^']*'|["'][^\n]*`],
];

/** Language names (and their usual aliases) to rules. Anything else is plain text. No prototype: a fence's info
 * string such as "constructor" or "__proto__" is just an unknown language. */
const LANGS: Record<string, Rule[]> = Object.create(null);
const add = (names: string[], rules: Rule[]) => names.forEach((n) => (LANGS[n] = rules));
add(["js", "javascript", "mjs", "cjs", "ts", "typescript"], js(false));
add(["jsx", "tsx"], js(true));
add(["css"], css);
add(["sh", "bash", "shell", "zsh", "console", "terminal"], sh);
add(["json", "jsonc"], json);
add(["html", "xml", "svg"], html);
const known = (lang: string | undefined): lang is string => !!lang && Object.hasOwn(LANGS, lang);

const compiled = new Map<string, { re: RegExp; types: (TokenType | null)[] }>();
function compile(lang: string) {
  let c = compiled.get(lang);
  if (!c) {
    const rules = LANGS[lang]!;
    c = { re: new RegExp(rules.map(([, src]) => `(${src})`).join("|"), "gm"), types: rules.map(([t]) => t) };
    compiled.set(lang, c);
  }
  return c;
}

/** Whether `language` has highlighting rules ("tsx", "css", "sh", "json", "html" and their aliases). */
export const highlights = (language: string | undefined) => known(language?.toLowerCase());

/** Splits `code` into tokens; the texts joined give `code` back. Unknown languages give one plain token. */
export function tokenize(code: string, language: string | undefined): Token[] {
  const lang = language?.toLowerCase();
  if (!known(lang)) return code ? [{ text: code }] : [];
  const { re, types } = compile(lang);
  const out: Token[] = [];
  let last = 0;
  re.lastIndex = 0;
  for (let m = re.exec(code); m; m = re.exec(code)) {
    // An empty match (a lookbehind-only edge case) must still move on.
    if (!m[0]) { re.lastIndex++; continue; }
    const type = types[m.findIndex((g, i) => i > 0 && g !== undefined) - 1];
    // Claimed plain text stays in the run of plain text around it.
    if (!type) continue;
    if (m.index > last) out.push({ text: code.slice(last, m.index) });
    out.push({ type, text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < code.length) out.push({ text: code.slice(last) });
  return out;
}

/** Tokens regrouped by line (a comment or template string over several lines is split at each newline). */
export function tokenLines(code: string, language: string | undefined): Token[][] {
  const lines: Token[][] = [[]];
  for (const t of tokenize(code, language)) {
    t.text.split("\n").forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines.at(-1)!.push({ type: t.type, text: part });
    });
  }
  return lines;
}
