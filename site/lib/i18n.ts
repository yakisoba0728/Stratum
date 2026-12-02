// The site's language: Korean or English, fixed for the visit and chosen at load. Every string the site shows is written
// in both, side by side, as tr("한국어", "English"): tr reads the language picked at startup, so it works anywhere,
// including module-level constants, control labels and code samples. Switching reloads the page (setLang).
//
// Picked from, in order: ?lang=ko|en in the URL (shareable), the saved choice, the browser's languages (Korean if any
// of them is Korean, else English).

export type Lang = "ko" | "en";
const KEY = "stratum-site-lang";

function detect(): Lang {
  const param = new URLSearchParams(location.search).get("lang");
  if (param === "ko" || param === "en") return param;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "ko" || saved === "en") return saved;
  } catch {
    // Storage blocked: fall through to the browser's languages.
  }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  return langs.some((l) => /^ko\b/i.test(l)) ? "ko" : "en";
}

/** This visit's language. */
export const LANG: Lang = detect();
document.documentElement.lang = LANG;

/** The text for this visit's language: `tr("저장", "Save")`. Works for any value (strings, nodes, arrays, code). */
export const tr = <T,>(ko: T, en: T): T => (LANG === "en" ? en : ko);

/** Saves the choice and reloads into it (a ?lang= in the URL is dropped so the choice holds). */
export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage blocked: the URL carries it instead.
  }
  const url = new URL(location.href);
  url.searchParams.set("lang", lang);
  try {
    if (localStorage.getItem(KEY) === lang) url.searchParams.delete("lang");
  } catch {
    // keep ?lang=
  }
  // The same URL with a #hash is only a fragment navigation (no reload): reload then.
  if (url.toString() === location.href) location.reload();
  else location.replace(url.toString());
}

export const LANGS: { value: Lang; label: string }[] = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "English" },
];
