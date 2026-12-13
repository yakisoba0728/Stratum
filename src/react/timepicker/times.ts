// Times of day as "HH:mm" or "HH:mm:ss" strings (24-hour, zero-padded), so they sort and compare as text. Internally a
// time is its seconds since midnight. No Date is involved in parsing; formatting uses a fixed local day (2000-01-01),
// so no time zone or DST change can move a time.

const pad = (n: number) => String(n).padStart(2, "0");

/** Seconds since midnight → "HH:mm" (or "HH:mm:ss" with `seconds`). */
export function timeOf(total: number, seconds = false): string {
  const t = ((Math.round(total) % 86400) + 86400) % 86400;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return seconds ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}`;
}

/** "HH:mm" or "HH:mm:ss" → seconds since midnight, or null when it isn't a strict time of day. */
export function secondsOf(time: string): number | null {
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time.trim());
  if (!m) return null;
  const [h, min, s = 0] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  return h < 24 && min < 60 && s < 60 ? h * 3600 + min * 60 + s : null;
}

/** A strict "HH:mm" or "HH:mm:ss" (seconds kept only with `seconds`), or null: "24:00" and "9:30" are null. */
export function parseISOTime(text: string, seconds = false): string | null {
  const s = secondsOf(text);
  return s === null ? null : timeOf(s, seconds);
}

// Decimal digits of other scripts (Arabic-Indic, Devanagari, full-width…) read as ASCII: the zero of each block.
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0xf20, 0x1040, 0x17e0, 0x1810, 0xff10];
const asciiDigits = (text: string) =>
  text.replace(/\p{Nd}/gu, (c) => {
    const cp = c.codePointAt(0)!;
    const zero = ZEROS.find((z) => cp >= z && cp <= z + 9);
    return zero === undefined ? c : String(cp - zero);
  });

const AM = ["am", "a.m.", "a", "오전", "午前", "上午", "ص"];
const PM = ["pm", "p.m.", "p", "오후", "午後", "下午", "م"];

/** The day-period words of a locale (Intl's own "오전/오후", "AM/PM", "ص/م"…), lower-cased. */
function periodsOf(locale?: string): [string, string] {
  try {
    const f = new Intl.DateTimeFormat(locale, { hour: "numeric", hourCycle: "h12" });
    const word = (h: number) => f.formatToParts(new Date(2000, 0, 1, h)).find((p) => p.type === "dayPeriod")?.value.toLowerCase() ?? "";
    return [word(9), word(21)];
  } catch {
    return ["", ""];
  }
}

export interface ParseTimeOptions {
  /** Keep seconds in the result ("HH:mm:ss"); without it typed seconds are dropped. */
  seconds?: boolean;
  /** Also read this locale's own AM/PM words. */
  locale?: string;
}

/**
 * Reads a time as people type it, or "" for blank text and null for text that isn't a time:
 * - digits alone: "9" → 09:00, "930" → 09:30, "0930" and "2130" → 09:30 and 21:30, five or six digits add seconds;
 * - with separators: "9:30", "21:30", "9.30", "9:30:15", "9시 30분";
 * - with a day period before or after: "9:30 pm", "9p", "오후 9:30", "午後9時", and the locale's own words. "12 am" is
 *   midnight, "12 pm" noon; a 24-hour value with a period ("13 pm") is null.
 * Digits of other scripts (Arabic-Indic, full-width) count. Minutes after a colon take two digits ("9:3" is not a time
 * yet), so nothing passes for a time halfway through typing one.
 */
export function parseTime(text: string, options: ParseTimeOptions = {}): string | "" | null {
  let s = asciiDigits(text).normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  if (!s) return "";
  const [am, pm] = periodsOf(options.locale);
  let period: "am" | "pm" | "" = "";
  // The longest word first ("a.m." before "a"), at either end.
  const words = [...AM.map((w) => [w, "am"] as const), ...PM.map((w) => [w, "pm"] as const), ...(am ? [[am, "am"] as const] : []), ...(pm ? [[pm, "pm"] as const] : [])]
    .sort((a, b) => b[0].length - a[0].length);
  for (const [w, p] of words) {
    if (s.startsWith(w)) {
      s = s.slice(w.length).trim();
      period = p;
      break;
    }
    if (s.endsWith(w)) {
      s = s.slice(0, -w.length).trim();
      period = p;
      break;
    }
  }
  // Korean, Japanese and Chinese hour/minute/second words become separators ("9시 30분" → "9:30").
  const worded = /시|時|点|點|분|分/.test(s);
  s = s.replace(/\s*(시|時|点|點)\s*/g, ":").replace(/\s*(분|分)\s*/g, ":").replace(/\s*(초|秒)\s*$/g, "").replace(/:+$/, "");
  let h: number, m = 0, sec = 0;
  if (/^\d{1,6}$/.test(s)) {
    if (s.length <= 2) h = Number(s);
    else {
      const len = s.length;
      // The hour takes what the minutes (and seconds) leave: 3 → H MM, 4 → HH MM, 5 → H MM SS, 6 → HH MM SS.
      const hourLen = len === 3 || len === 5 ? 1 : 2;
      h = Number(s.slice(0, hourLen));
      m = Number(s.slice(hourLen, hourLen + 2));
      sec = len > 4 ? Number(s.slice(hourLen + 2)) : 0;
    }
  } else {
    // A single-digit minute only after a word ("3시 5분"), never after a typed colon.
    const parts = worded ? /^(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?$/.exec(s) : /^(\d{1,2})(?:[:.] ?(\d{2}))?(?:[:.] ?(\d{2}))?$/.exec(s);
    if (!parts) return null;
    h = Number(parts[1]);
    m = Number(parts[2] ?? 0);
    sec = Number(parts[3] ?? 0);
  }
  if (period) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (period === "pm" ? 12 : 0);
  }
  if (h > 23 || m > 59 || sec > 59) return null;
  return timeOf(h * 3600 + m * 60 + (options.seconds ? sec : 0), options.seconds);
}

/** Whether the locale writes times on a 12-hour clock (with AM/PM). */
export function uses12Hour(locale: string): boolean {
  try {
    const c = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    return c === "h12" || c === "h11";
  } catch {
    return false;
  }
}

export interface FormatTimeOptions {
  locale?: string;
  /** 12 or 24; default: the locale's. */
  hourCycle?: 12 | 24;
  seconds?: boolean;
}

function formatter(o: FormatTimeOptions) {
  let locale = o.locale ?? "ko-KR";
  try {
    Intl.getCanonicalLocales(locale);
  } catch {
    locale = "ko-KR"; // a malformed tag would throw mid-render
  }
  const h12 = o.hourCycle ? o.hourCycle === 12 : uses12Hour(locale);
  return new Intl.DateTimeFormat(locale, {
    hour: h12 ? "numeric" : "2-digit",
    minute: "2-digit",
    second: o.seconds ? "2-digit" : undefined,
    hourCycle: h12 ? "h12" : "h23",
  });
}

/** A "HH:mm(:ss)" time as the locale writes it: "오후 9:30", "9:30 PM", "21:30". "" for anything that isn't a time. */
export function formatTime(time: string, options: FormatTimeOptions = {}): string {
  const s = secondsOf(time);
  if (s === null) return "";
  return formatter(options).format(new Date(2000, 0, 1, Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60));
}

/** The shape of a time in the locale as a hint: "HH:mm", "오전 h:mm", "h:mm AM". */
export function timePattern(options: FormatTimeOptions = {}): string {
  const f = formatter(options);
  const h12 = f.resolvedOptions().hourCycle === "h12";
  return f
    .formatToParts(new Date(2000, 0, 1, 9, 30, 15))
    .map((p) => (p.type === "hour" ? (h12 ? "h" : "HH") : p.type === "minute" ? "mm" : p.type === "second" ? "ss" : p.value))
    .join("");
}

/** The times from `min` to `max` (default the whole day) every `step` minutes, counted from midnight. */
export function timeSlots(step: number, min?: string, max?: string, seconds = false): string[] {
  const every = Math.max(1, Math.round(step)) * 60;
  const lo = (min && secondsOf(min)) || 0;
  const hi = max ? secondsOf(max) ?? 86399 : 86399;
  const out: string[] = [];
  for (let t = Math.ceil(lo / every) * every; t <= hi; t += every) out.push(timeOf(t, seconds));
  return out;
}
