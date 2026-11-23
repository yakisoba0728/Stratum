const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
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
 * Whether a label contains what was typed, ignoring case. Lone Hangul consonants match syllables by their initial
 * ("ㅅㅇ" finds "서울", "서ㅇ" too), and a last syllable still being composed matches its finished forms ("서우" → "서울").
 */
export function matchQuery(label: string, query: string) {
  const l = label.toLowerCase();
  const q = query.trim().toLowerCase();
  if (!q) return true;
  outer: for (let i = 0; i + q.length <= l.length; i++) {
    for (let j = 0; j < q.length; j++) if (!fits(l[i + j], q[j], j === q.length - 1)) continue outer;
    return true;
  }
  return false;
}
