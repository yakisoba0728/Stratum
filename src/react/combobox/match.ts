const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
// Finals in syllable order (index 0: none), and the two consonants each double final is made of.
const JONG = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
const PAIRS: Record<string, string> = {
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
};
// An IME joins two consonants typed without a vowel into one letter (ㅂ, ㅅ → ㅄ); read as the two initials typed.
const DOUBLE = new RegExp(`[${Object.keys(PAIRS).join("")}]`, "g");
const unpair = (s: string) => s.replace(DOUBLE, (c) => PAIRS[c]!);

/** Index of a Hangul syllable in the 가–힣 block, or -1. */
const syllable = (c: string) => {
  const n = c.charCodeAt(0) - 0xac00;
  return n >= 0 && n < 11172 ? n : -1;
};

/** Whether one typed character answers one label character. */
const fits = (l: string, q: string, last: boolean) => {
  if (l === q) return true;
  const s = syllable(l);
  if (s < 0) return false;
  const cho = CHO.indexOf(q);
  if (cho >= 0) return Math.floor(s / 588) === cho;
  // Still composing: the last "우" (no final yet) on its way to "울" matches any syllable with the same start and vowel.
  const t = syllable(q);
  return last && t >= 0 && t % 28 === 0 && Math.floor(s / 28) === Math.floor(t / 28);
};

/**
 * A last typed syllable with a final, read as the IME may yet split it: the next syllable's initial is typed first and
 * sits on this one as its final until the vowel arrives (서울 goes ㅅ, 서, 성, 서우, 서울; a double final hands on only
 * its second consonant: 닭 on the way to 달걀). Returns the syllable left behind and the initial handed on, or null.
 */
const handOff = (q: string): [string, string] | null => {
  const t = syllable(q);
  const f = t < 0 ? 0 : t % 28;
  if (!f) return null;
  const pair = PAIRS[JONG[f]!];
  return [String.fromCharCode(0xac00 + t - f + (pair ? JONG.indexOf(pair[0]!) : 0)), pair ? pair[1]! : JONG[f]!];
};

/**
 * Whether a label contains what was typed, ignoring case. Lone Hangul consonants match syllables by their initial
 * ("ㅅㅇ" finds "서울", "서ㅇ" too, and "ㅄ", two initials an IME joined, finds "부산"), and a last syllable still being
 * composed matches its finished forms ("서우" → "서울") and the syllables it may yet split into ("성" → "서울").
 */
export function matchQuery(label: string, query: string) {
  const l = unpair(label.toLowerCase());
  const q = unpair(query.trim().toLowerCase());
  if (!q) return true;
  const n = q.length - 1;
  const split = handOff(q[n]!);
  outer: for (let i = 0; i + n < l.length; i++) {
    for (let j = 0; j < n; j++) if (!fits(l[i + j]!, q[j]!, false)) continue outer;
    const at = i + n;
    if (fits(l[at]!, q[n]!, true)) return true;
    if (split && l[at] === split[0] && at + 1 < l.length && fits(l[at + 1]!, split[1], false)) return true;
  }
  return false;
}
