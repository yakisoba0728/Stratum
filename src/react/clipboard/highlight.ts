// A small, dependency-free highlighter for CodeBlock: one regular expression per language, tried left to right, each
// alternative one token type. It colours what helps reading (comments, strings, keywords, tags, attributes, numbers,
// properties); it is not a parser, so an odd construct may come out plain. No React: it runs on the server too.

export type TokenType = "comment" | "keyword" | "string" | "number" | "tag" | "attr" | "property" | "function" | "variable";
export interface Token { type?: TokenType; text: string }

type Rule = [TokenType, string];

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
  ["string", String.raw`${STRING}|\x60(?:[^\x60\\]|\\[\s\S])*\x60?`],
  // JSX: a tag name right after < or </, and an attribute name right before = (not == or =>).
  ...(jsx ? ([["tag", String.raw`(?<=<\/?)[A-Za-z][\w.:-]*`], ["attr", String.raw`[A-Za-z_][\w-]*(?==(?![=>]))`]] as Rule[]) : []),
  ["keyword", String.raw`\b(?:${JS_KEYWORDS.join("|")})\b`],
  ["number", String.raw`\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?)\b`],
  ["function", String.raw`[A-Za-z_$][\w$]*(?=\()`],
];

const css: Rule[] = [
  ["comment", BLOCK_COMMENT],
  ["string", STRING],
  ["keyword", String.raw`@[\w-]+|!important\b`],
  ["variable", String.raw`--[\w-]+`],
  // A property is a name before a colon whose value ends the declaration (`a:hover {` is a selector, not a property).
  ["property", String.raw`(?<![\w.#:-])[a-zA-Z-]+(?=\s*:(?!:)[^;{}\n]*(?:;|\}|$))`],
  ["function", String.raw`[\w-]+(?=\()`],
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
  ["tag", String.raw`(?<=<\/?)[A-Za-z][\w:-]*`],
  ["attr", String.raw`(?<=\s)[A-Za-z_:@][\w:.-]*(?=\s*=)`],
  ["string", STRING],
];

/** Language names (and their usual aliases) to rules. Anything else is plain text. */
const LANGS: Record<string, Rule[]> = {};
const add = (names: string[], rules: Rule[]) => names.forEach((n) => (LANGS[n] = rules));
add(["js", "javascript", "mjs", "cjs", "ts", "typescript"], js(false));
add(["jsx", "tsx"], js(true));
add(["css"], css);
add(["sh", "bash", "shell", "zsh", "console", "terminal"], sh);
add(["json", "jsonc"], json);
add(["html", "xml", "svg"], html);

const compiled = new Map<string, { re: RegExp; types: TokenType[] }>();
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
export const highlights = (language: string | undefined) => !!language && language.toLowerCase() in LANGS;

/** Splits `code` into tokens; the texts joined give `code` back. Unknown languages give one plain token. */
export function tokenize(code: string, language: string | undefined): Token[] {
  const lang = language?.toLowerCase();
  if (!lang || !(lang in LANGS)) return code ? [{ text: code }] : [];
  const { re, types } = compile(lang);
  const out: Token[] = [];
  let last = 0;
  re.lastIndex = 0;
  for (let m = re.exec(code); m; m = re.exec(code)) {
    // An empty match (a lookbehind-only edge case) must still move on.
    if (!m[0]) { re.lastIndex++; continue; }
    if (m.index > last) out.push({ text: code.slice(last, m.index) });
    const group = m.findIndex((g, i) => i > 0 && g !== undefined);
    out.push({ type: types[group - 1], text: m[0] });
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
