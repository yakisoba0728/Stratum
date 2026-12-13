// Finding text in a log: every match in every line, as [line, start, end) over the plain text (escapes stripped).

export interface LogMatch {
  line: number;
  start: number;
  end: number;
}

export interface LogSearchOptions {
  caseSensitive?: boolean;
  regex?: boolean;
}

/** At most this many matches are kept (the counter shows "10000+"); past it the search stops. */
export const MAX_MATCHES = 10_000;

/** A RegExp for the query (global), or null when it is empty or, as a regular expression, invalid. */
export function compile(query: string, { caseSensitive, regex }: LogSearchOptions = {}): RegExp | null {
  if (!query) return null;
  const flags = caseSensitive ? "gu" : "giu";
  try {
    return new RegExp(regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);
  } catch {
    return null;
  }
}

/** Matches in one line. A pattern that matches the empty string moves on by one character, and the empty match is skipped. */
export function matchLine(text: string, re: RegExp, line: number, out: LogMatch[], max = MAX_MATCHES) {
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while (out.length < max && (m = re.exec(text))) {
    if (m[0] === "") {
      re.lastIndex++;
      continue;
    }
    out.push({ line, start: m.index, end: m.index + m[0].length });
  }
}

/**
 * Every match in `texts` from line `from` on, appended to `out` (which holds the matches before `from`): a log that only
 * grew is searched only in its new lines.
 */
export function search(texts: (i: number) => string, count: number, re: RegExp, from = 0, out: LogMatch[] = []): LogMatch[] {
  for (let i = from; i < count && out.length < MAX_MATCHES; i++) matchLine(texts(i), re, i, out);
  return out;
}

/** The first match at or after line `line` (wrapping to the first), as an index into `matches`; -1 when none. */
export function firstFrom(matches: readonly LogMatch[], line: number): number {
  if (!matches.length) return -1;
  let lo = 0, hi = matches.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (matches[mid]!.line < line) lo = mid + 1;
    else hi = mid;
  }
  return lo < matches.length ? lo : 0;
}

/** The matches in one line: a slice of `matches` found by binary search. */
export function inLine(matches: readonly LogMatch[], line: number): { from: number; to: number } {
  const from = firstFromExact(matches, line);
  let to = from;
  while (to < matches.length && matches[to]!.line === line) to++;
  return { from, to };
}

function firstFromExact(matches: readonly LogMatch[], line: number) {
  let lo = 0, hi = matches.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (matches[mid]!.line < line) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
