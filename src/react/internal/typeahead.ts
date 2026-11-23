const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
/** The initial consonant of a Hangul syllable ("라" → "ㄹ"), or "". */
const initial = (t: string) => {
  const c = t.charCodeAt(0) - 0xac00;
  return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : "";
};

/** Whether a label answers what was typed: a prefix, or a lone Hangul consonant matching its first syllable (ㄹ → 라이트). */
export const matchesTypeahead = (label: string, typed: string) => {
  const t = label.trim().toLowerCase();
  return t.startsWith(typed) || (typed.length === 1 && initial(t) === typed);
};
