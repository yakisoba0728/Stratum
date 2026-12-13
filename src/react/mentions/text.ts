// Finding mentions in plain text: the one being typed at the caret, and all of them in a value.

export interface ActiveMention {
  /** The prefix that started it ("@", "#"). */
  trigger: string;
  /** Where the prefix starts. */
  start: number;
  /** What was typed after the prefix, up to the caret. */
  query: string;
}

/** What may stand right before a prefix: the start, whitespace or an opening bracket or quote (so "a@b.com" isn't one). */
const OPENER = /[\s([{<"'“‘「『（【]/u;
/** A query this long has stopped being a name. */
const MAX_QUERY = 60;

/**
 * The mention the caret is in: the nearest prefix before it, at a word's start, with no whitespace between it and the
 * caret. Several prefixes may be given (longer ones are tried first, so "@@" can be told from "@").
 */
export function findMention(text: string, caret: number, prefixes: readonly string[]): ActiveMention | null {
  const sorted = [...prefixes].filter(Boolean).sort((a, b) => b.length - a.length);
  for (let i = caret - 1; i >= 0 && caret - i <= MAX_QUERY + 2; i--) {
    if (/\s/u.test(text[i]!)) return null;
    // The prefix that covers this character and starts earliest ("@@" over its second "@").
    let found: { trigger: string; start: number } | null = null;
    for (const p of sorted) {
      for (let j = Math.max(0, i - p.length + 1); j <= i; j++) {
        if (j + p.length <= caret && text.startsWith(p, j) && (!found || j < found.start)) found = { trigger: p, start: j };
      }
    }
    if (!found) continue;
    // A prefix inside a word ("a@b") ends the search: it isn't a mention, and neither is anything before it.
    if (found.start > 0 && !OPENER.test(text[found.start - 1]!)) return null;
    return { ...found, query: text.slice(found.start + found.trigger.length, caret) };
  }
  return null;
}

export interface ParsedMention {
  trigger: string;
  /** The text after the prefix, up to the next whitespace. */
  value: string;
  start: number;
  end: number;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Every mention in a value ("@김하나 님, #디자인 채널에" → 김하나 by @, 디자인 by #): a prefix at a word's start and the
 * non-space text after it. For a server that notifies the people mentioned.
 */
export function parseMentions(text: string, prefix: string | readonly string[] = "@"): ParsedMention[] {
  const prefixes = (typeof prefix === "string" ? [prefix] : [...prefix]).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!prefixes.length) return [];
  const re = new RegExp(`(^|[\\s([{<"'“‘「『（【])(${prefixes.map(escape).join("|")})([^\\s]+)`, "gu");
  const out: ParsedMention[] = [];
  for (const m of text.matchAll(re)) {
    // Punctuation after a name ends it: "(@이도윤)", "@김하나, …".
    const value = m[3]!.replace(/[)\]}>"'”’」』）】,.!?;:]+$/u, "");
    if (!value) continue;
    const start = m.index! + m[1]!.length;
    out.push({ trigger: m[2]!, value, start, end: start + m[2]!.length + value.length });
  }
  return out;
}
