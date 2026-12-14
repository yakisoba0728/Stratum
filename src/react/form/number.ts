// How NumberInput reads typed text: plain numbers as always, plus the input locale's digit grouping and decimal sign.

interface Separators {
  /** The grouping sign when it is "," or "." (others, spaces and ’, are dropped with every other stray character). */
  group?: "," | ".";
  /** The decimal sign. */
  decimal: string;
  /** Digits in the last group (3), and in the groups before it (3, or 2 in en-IN). */
  primary: number;
  secondary: number;
}

const separators = new Map<string, Separators>();
function separatorsOf(locale: string): Separators {
  let s = separators.get(locale);
  if (!s) {
    let parts: Intl.NumberFormatPart[];
    try {
      parts = new Intl.NumberFormat(locale, { numberingSystem: "latn" }).formatToParts(1234567890.5);
    } catch {
      // A malformed tag formats in Korean elsewhere: read like Korean too.
      parts = new Intl.NumberFormat("ko-KR", { numberingSystem: "latn" }).formatToParts(1234567890.5);
    }
    const group = parts.find((p) => p.type === "group")?.value;
    const sizes = parts.filter((p) => p.type === "integer").map((p) => p.value.length);
    s = {
      group: group === "," || group === "." ? group : undefined,
      decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
      primary: sizes.at(-1) ?? 3,
      secondary: sizes.at(-2) ?? 3,
    };
    separators.set(locale, s);
  }
  return s;
}

const esc = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isNumber = (t: string) => t.trim() !== "" && !Number.isNaN(Number(t));

/**
 * The text as a plain JS number string ("1,234.5" → "1234.5"), or null when it isn't a number. `text` holds only digits,
 * ".", "," and "-" (NumberInput drops everything else as it is typed). In order:
 *
 * 1. Without a comma, whatever reads as a number now still does, with "." as the decimal point: "1.5", and in de-DE
 *    "1.234" too (1.234, not 1234: a lone dot keeps its meaning in every locale).
 * 2. The locale's grouping, in its own group sizes, with an optional decimal part: "1,234.5" and "12,345" in ko and en,
 *    "1,23,456" in en-IN, "1.234,5" and "1.234.567" in de-DE.
 * 3. A locale whose decimal sign is the comma (de, fr…): one comma and no dot is the decimal point, "1,5" → 1.5.
 * 4. A fractional step (`fractional`) takes a comma as the decimal point when nothing above read it: "1,5" or "1,23" in
 *    en → 1.5, 1.23. A whole step leaves such text unread (invalid) rather than guess.
 */
export function plainNumber(text: string, locale: string, fractional: boolean): string | null {
  const t = text.trim();
  if (t === "") return null;
  if (!t.includes(",")) {
    if (isNumber(t)) return t;
  }
  const { group, decimal, primary, secondary } = separatorsOf(locale);
  if (group) {
    const g = esc(group), d = esc(decimal);
    const grouped = new RegExp(`^-?\\d{1,${secondary}}(?:${g}\\d{${secondary}})*${g}\\d{${primary}}(?:${d}\\d*)?$`);
    if (grouped.test(t)) return t.split(group).join("").replace(decimal, ".");
  }
  if (decimal === "," && /^-?\d*,\d*$/.test(t) && /\d/.test(t)) return t.replace(",", ".");
  if (fractional) {
    const dotted = t.replace(/,/g, ".");
    if (isNumber(dotted)) return dotted;
  }
  return null;
}

/** The number the text reads as (see `plainNumber`), or null. */
export function readNumber(text: string, locale: string, fractional: boolean): number | null {
  const plain = plainNumber(text, locale, fractional);
  return plain == null ? null : Number(plain);
}
