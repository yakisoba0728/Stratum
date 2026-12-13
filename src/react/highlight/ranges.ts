// Where a search term occurs in a text, for <Highlight>. No React here: a server component may call it.
// The Hangul rules are Combobox's (combobox/match.ts): a lone initial consonant matches a syllable that starts with it
// ("ㅅㅇ" → 서울), a pair the IME joined (ㅄ) counts as the two initials, and the last syllable of a term may still be
// composing ("서우" → 서울, "성" → 서울). Nothing is read as a regular expression: "(", "*", "." are plain characters.

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JONG = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
const PAIRS: Record<string, string> = {
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
};
const DOUBLE = new RegExp(`[${Object.keys(PAIRS).join("")}]`, "g");
const unpair = (s: string) => s.replace(DOUBLE, (c) => PAIRS[c]!);

/** Index of a Hangul syllable in the 가–힣 block, or -1. */
const syllable = (c: string) => {
  const n = c.charCodeAt(0) - 0xac00;
  return n >= 0 && n < 11172 ? n : -1;
};

/** Whether one term character answers one text character. */
const fits = (l: string, q: string, last: boolean, initials: boolean) => {
  if (l === q) return true;
  if (!initials) return false;
  const s = syllable(l);
  if (s < 0) return false;
  const cho = CHO.indexOf(q);
  if (cho >= 0) return Math.floor(s / 588) === cho;
  const t = syllable(q);
  return last && t >= 0 && t % 28 === 0 && Math.floor(s / 28) === Math.floor(t / 28);
};

/** A last syllable with a final, as the IME may yet split it (성 → 서 + ㅇ). */
const handOff = (q: string): [string, string] | null => {
  const t = syllable(q);
  const f = t < 0 ? 0 : t % 28;
  if (!f) return null;
  const pair = PAIRS[JONG[f]!];
  return [String.fromCharCode(0xac00 + t - f + (pair ? JONG.indexOf(pair[0]!) : 0)), pair ? pair[1]! : JONG[f]!];
};

export interface HighlightOptions {
  /** Match "Design" for "design" (default true). */
  ignoreCase?: boolean;
  /** Hangul initial consonants and a syllable still being composed match, as in Combobox (default true). */
  initials?: boolean;
}

/** A matched stretch of the text: `text.slice(start, end)`. */
export interface HighlightRange {
  start: number;
  end: number;
}

/** Lower-cases one UTF-16 unit at a time, so every index still points at the same place in the original text. */
const fold = (s: string, ignoreCase: boolean) => {
  if (!ignoreCase) return s;
  let out = "";
  for (const c of s.split("")) {
    const l = c.toLowerCase();
    out += l.length === 1 ? l : c;
  }
  return out;
};

/**
 * The stretches of `text` that match any of the terms, in order and merged where they touch or overlap. Empty or
 * blank terms match nothing. A string is one term (spaces and all); pass an array for several words.
 *
 * `highlightRanges("서울역에서 부산", "ㅅㅇ")` → `[{ start: 0, end: 2 }]`.
 */
export function highlightRanges(text: string, query: string | readonly string[], options: HighlightOptions = {}): HighlightRange[] {
  const { ignoreCase = true, initials = true } = options;
  const terms = (typeof query === "string" ? [query] : query).map((t) => t.trim()).filter(Boolean);
  if (!text || !terms.length) return [];
  const l = fold(text, ignoreCase);
  const found: HighlightRange[] = [];
  for (const term of terms) {
    const q = fold(initials ? unpair(term) : term, ignoreCase);
    const n = q.length - 1;
    const split = initials ? handOff(q[n]!) : null;
    outer: for (let i = 0; i + n < l.length; i++) {
      for (let j = 0; j < n; j++) if (!fits(l[i + j]!, q[j]!, false, initials)) continue outer;
      const at = i + n;
      if (fits(l[at]!, q[n]!, true, initials)) found.push({ start: i, end: at + 1 });
      else if (split && l[at] === split[0] && at + 1 < l.length && fits(l[at + 1]!, split[1], false, initials)) found.push({ start: i, end: at + 2 });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: HighlightRange[] = [];
  for (const r of found) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}
