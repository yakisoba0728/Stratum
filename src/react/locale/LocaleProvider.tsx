import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useDocumentLang } from "../internal/platform.js";
import type { MessageSection, Messages, PartialMessages } from "./messages.js";

type Lang = "ko" | "en";

interface LocaleValue {
  /** The BCP 47 tag given to the provider, if any. */
  locale?: string;
  /** Which built-in text: Korean or English. */
  lang: Lang;
  /** The app's own text over the built-in, per section (keys given as undefined left out). */
  overrides?: PartialMessages;
}

// No provider: Korean text, and Intl formatting from the page's <html lang> (what every release before 0.5 did).
const LocaleContext = createContext<LocaleValue>({ lang: "ko" });

/** The built-in text for a tag: Korean for "ko…" (a malformed "ko_KR" too: Intl falls back to ko-KR for it, so the text
 * should match), English for anything else. */
const langFor = (locale: string): Lang => (/^ko(?![a-z])/i.test(locale) ? "ko" : "en");

export interface LocaleProviderProps {
  /** A BCP 47 tag: "ko", "ko-KR", "en", "en-US", "en-GB"… It picks the built-in text (Korean for ko, English for any
   * other language) and is the default `locale` of everything that formats with Intl (dates, numbers, sorting). An
   * empty tag ("") is no locale: the text and formatting stay the outer provider's, else the page's as without one. */
  locale: string;
  /** Your own text over the built-in table, per component: `{ combobox: { empty: "Nothing found" } }`. */
  messages?: PartialMessages;
  children?: ReactNode;
}

/**
 * Sets the language of the text Stratum's components show and announce when you pass none (labels, empty states,
 * status lines, error messages), and the locale they format dates and numbers in. Without one, components speak Korean.
 * Props still win: `<Combobox emptyLabel="…">` keeps its text under any provider. Nested providers replace the outer one.
 *
 * Every component with built-in text reads it, from its own section of `Messages` (`combobox`, `datePicker`, `saveBar`,
 * `toaster`…). Everything that formats with Intl takes its locale too, unless given a `locale` of its own: Calendar and
 * the date pickers, AnimatedNumber, Meter, RelativeTime, DataTable's sorting, Tabs' counts. Hangul matching stays on in
 * any language: a lone initial consonant still matches in Combobox, Select, Menu and CommandPalette.
 */
export function LocaleProvider({ locale: own, messages, children }: LocaleProviderProps) {
  const outer = useContext(LocaleContext);
  // "" (an unset setting, `lang ?? ""`) is no locale at all: the outer provider's, else none (Korean text, Intl from the
  // page or ko-KR). Read as a tag it would pick the English table while Intl fell back to ko-KR.
  const given = own?.trim() ? own : undefined;
  const value = useMemo<LocaleValue>(() => {
    // A locale of its own starts from that language's text alone; without one, the outer provider's (its overrides too).
    const base: LocaleValue = given ? { locale: given, lang: langFor(given) } : outer;
    if (!messages) return base;
    const overrides = { ...base.overrides } as Record<string, object>;
    for (const [section, entries] of Object.entries(messages)) {
      if (!entries) continue;
      // A key given as undefined (`{ empty: flag ? "…" : undefined }`) keeps the table's entry, as a left-out key does.
      const defined = Object.fromEntries(Object.entries(entries).filter(([, v]) => v !== undefined));
      overrides[section] = { ...overrides[section], ...defined };
    }
    return { ...base, overrides: overrides as PartialMessages };
  }, [given, outer, messages]);
  return <LocaleContext value={value}>{children}</LocaleContext>;
}

// A section with overrides, merged once: an override object (one section of one provider's `overrides`) only ever
// goes with that provider's language, so it alone keys the merge, and the same object comes back every render (as a
// table's own section does).
const merged = new WeakMap<object, object>();

/**
 * A component's built-in text (internal): its own section (`comboboxMessages` from `combobox/messages.ts`), in the
 * provider's language, with the app's overrides for that section laid over it. Only the sections a bundle's components
 * hand in are in the bundle.
 */
export function useMessages<K extends keyof Messages>(section: MessageSection<K>): Messages[K] {
  const { lang, overrides } = useContext(LocaleContext);
  const own = overrides?.[section.name];
  if (!own) return section[lang];
  let m = merged.get(own);
  if (!m) merged.set(own, (m = { ...section[lang], ...own }));
  return m as Messages[K];
}

/**
 * The locale a component formats in (Intl): its own `locale` prop, else the provider's, else, for the components that
 * always followed the page (`fromPage`: RelativeTime, DataTable sorting, Tabs counts), the page's `<html lang>`, else
 * "ko-KR". The others (Calendar, AnimatedNumber, Meter…) skip <html lang> so a page without a provider keeps the Korean
 * formatting it had.
 */
export function useIntlLocale(own?: string, fromPage = false): string {
  const { locale } = useContext(LocaleContext);
  // Only a component that would fall back to <html lang> subscribes to it (and re-renders when it changes).
  const lang = useDocumentLang(fromPage && !own && !locale);
  return own || locale || lang || "ko-KR";
}
