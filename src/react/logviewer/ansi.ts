// ANSI escape sequences in log text: SGR (Select Graphic Rendition, `ESC [ … m`) becomes styles over ranges of the
// plain text; every other escape sequence (cursor moves, erase, OSC titles and links) is dropped.

/** A colour: one of the 16 terminal colours (0–15, drawn from the theme), or a CSS colour (256-colour and true colour). */
export type AnsiColor = number | string;

export interface AnsiStyle {
  fg?: AnsiColor;
  bg?: AnsiColor;
  bold?: boolean;
  dim?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  inverse?: boolean;
}

/** A run of the plain text, [start, end), with one style. */
export interface AnsiSpan {
  start: number;
  end: number;
  style: AnsiStyle;
}

export interface AnsiText {
  /** The text without escape sequences. */
  text: string;
  /** Styled runs, in order, not overlapping; text outside them is unstyled. */
  spans: AnsiSpan[];
}

// CSI (ESC [ params final), OSC (ESC ] … BEL or ESC \), and two-byte escapes.
const ESCAPES = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[@-Z\\-_]/g;

/** The text without escape sequences. */
export function stripAnsi(text: string): string {
  return text.includes("\x1b") ? text.replace(ESCAPES, "") : text;
}

/** The xterm 256-colour palette past the first 16: a 6×6×6 cube, then 24 greys. */
function xterm(n: number): string {
  if (n >= 232) {
    const v = 8 + (n - 232) * 10;
    return `rgb(${v} ${v} ${v})`;
  }
  const c = n - 16, step = (x: number) => (x === 0 ? 0 : 55 + x * 40);
  return `rgb(${step(Math.floor(c / 36))} ${step(Math.floor(c / 6) % 6)} ${step(c % 6)})`;
}

const empty = (s: AnsiStyle) => !Object.values(s).some((v) => v !== undefined && v !== false);

/** Reads an extended colour (38/48;5;n or 38/48;2;r;g;b) at `i`; returns it and how many params it took. */
function extended(p: number[], i: number): [AnsiColor | undefined, number] {
  if (p[i + 1] === 5) {
    const n = p[i + 2];
    if (n === undefined || n < 0 || n > 255) return [undefined, 2];
    return [n < 16 ? n : xterm(n), 2];
  }
  if (p[i + 1] === 2) {
    const [r, g, b] = [p[i + 2], p[i + 3], p[i + 4]];
    if ([r, g, b].some((x) => x === undefined || x < 0 || x > 255)) return [undefined, 4];
    return [`rgb(${r} ${g} ${b})`, 4];
  }
  return [undefined, 0];
}

function apply(style: AnsiStyle, params: number[]): AnsiStyle {
  const s = { ...style };
  const p = params.length ? params : [0];
  for (let i = 0; i < p.length; i++) {
    const c = p[i]!;
    if (c === 0) for (const k of Object.keys(s)) delete s[k as keyof AnsiStyle];
    else if (c === 1) s.bold = true;
    else if (c === 2) s.dim = true;
    else if (c === 3) s.italic = true;
    else if (c === 4) s.underline = true;
    else if (c === 7) s.inverse = true;
    else if (c === 9) s.strike = true;
    else if (c === 22) s.bold = s.dim = undefined;
    else if (c === 23) s.italic = undefined;
    else if (c === 24) s.underline = undefined;
    else if (c === 27) s.inverse = undefined;
    else if (c === 29) s.strike = undefined;
    else if (c >= 30 && c <= 37) s.fg = c - 30;
    else if (c === 39) s.fg = undefined;
    else if (c >= 40 && c <= 47) s.bg = c - 40;
    else if (c === 49) s.bg = undefined;
    else if (c >= 90 && c <= 97) s.fg = c - 90 + 8;
    else if (c >= 100 && c <= 107) s.bg = c - 100 + 8;
    else if (c === 38 || c === 48) {
      const [color, took] = extended(p, i);
      if (color !== undefined) s[c === 38 ? "fg" : "bg"] = color;
      i += took;
    }
  }
  for (const k of Object.keys(s) as (keyof AnsiStyle)[]) if (s[k] === undefined || s[k] === false) delete s[k];
  return s;
}

/** Splits text with ANSI escapes into plain text and styled runs over it. */
export function parseAnsi(input: string): AnsiText {
  if (!input.includes("\x1b")) return { text: input, spans: [] };
  let text = "";
  const spans: AnsiSpan[] = [];
  let style: AnsiStyle = {};
  let last = 0;
  const push = (chunk: string) => {
    if (!chunk) return;
    const start = text.length;
    text += chunk;
    if (empty(style)) return;
    const prev = spans.at(-1);
    // The same style again right after: one run.
    if (prev && prev.end === start && JSON.stringify(prev.style) === JSON.stringify(style)) prev.end = text.length;
    else spans.push({ start, end: text.length, style });
  };
  for (const m of input.matchAll(ESCAPES)) {
    push(input.slice(last, m.index));
    last = m.index + m[0].length;
    const sgr = /^\x1b\[([0-9;:]*)m$/.exec(m[0]);
    if (sgr) style = apply(style, sgr[1] ? sgr[1].split(/[;:]/).map((x) => (x === "" ? 0 : Number(x))) : []);
  }
  push(input.slice(last));
  return { text, spans };
}

/** CSS for a style: colours 0–15 come from `--log-ansi-N` (the theme's terminal palette). */
export function ansiCss(style: AnsiStyle): Record<string, string> {
  const color = (c: AnsiColor) => (typeof c === "number" ? `var(--log-ansi-${c})` : c);
  const out: Record<string, string> = {};
  let fg = style.fg !== undefined ? color(style.fg) : undefined, bg = style.bg !== undefined ? color(style.bg) : undefined;
  if (style.inverse) {
    [fg, bg] = [bg ?? "var(--log-bg)", fg ?? "currentColor"];
  }
  // Bold with one of the first 8 colours is the bright one, as terminals draw it.
  if (style.bold && typeof style.fg === "number" && style.fg < 8 && !style.inverse) fg = color(style.fg + 8);
  if (fg) out.color = fg;
  if (bg) out.backgroundColor = bg;
  if (style.bold) out.fontWeight = "600";
  if (style.dim) out.opacity = "0.7";
  if (style.italic) out.fontStyle = "italic";
  const deco = [style.underline && "underline", style.strike && "line-through"].filter(Boolean).join(" ");
  if (deco) out.textDecorationLine = deco;
  return out;
}
