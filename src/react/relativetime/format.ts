// Pure date-text helpers (no React, no clock, no DOM): a server component can call them.

import { weekStart } from "../datepicker/dates.js";

export type DateInput = Date | string | number;

export interface FormatRelativeOptions {
  /**
   * `"auto"` says 어제 / 지난주 / 작년 when the date really is in the calendar day / week / month / year that word names,
   * and 1일 전 / 1주 전 / 1년 전 otherwise; `"always"` always says the number. Weeks start on the locale's first day, as
   * Calendar's do: Sunday in ko-KR and en-US, Monday in en-GB and de-DE.
   */
  numeric?: "auto" | "always";
  /** From this far away (ms, either direction) the absolute date is shown instead. */
  threshold?: number;
  /** How the absolute date reads past `threshold`. Default `{ dateStyle: "medium" }` ("2026. 11. 29."). */
  format?: Intl.DateTimeFormatOptions;
  /** The time zone of the absolute date, and of the calendar that `numeric: "auto"` words follow. Default: the runtime's. */
  timeZone?: string;
  /** What under 45 seconds ago says. Default: "방금" in Korean, the locale's own word for now otherwise. */
  justNow?: string;
}

export const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** Epoch ms, or NaN for anything that isn't a date (NaN, ±Infinity, beyond a Date's range: formatters throw on those). */
export const toTime = (d: DateInput) => {
  const t = d instanceof Date ? d.getTime() : typeof d === "number" ? d : new Date(d).getTime();
  return Math.abs(t) <= 8.64e15 ? t : NaN;
};

// Formatters are cached (lists re-render every tick). Created on first use, so importing this module does nothing.
let cache: Map<string, Intl.RelativeTimeFormat | Intl.DateTimeFormat> | undefined;
function cached<T extends Intl.RelativeTimeFormat | Intl.DateTimeFormat>(kind: "r" | "d", locale: string, options: object): T {
  const key = `${kind}|${locale}|${JSON.stringify(options)}`;
  cache ??= new Map();
  let f = cache.get(key);
  if (!f) {
    const make = (l: string, o: object) => (kind === "r" ? new Intl.RelativeTimeFormat(l, o) : new Intl.DateTimeFormat(l, o));
    // A malformed tag falls back to Korean; an unknown time zone to the runtime's.
    const tries: [string, object][] = [[locale, options], ["ko-KR", options], [locale, { ...options, timeZone: undefined }], ["ko-KR", { ...options, timeZone: undefined }]];
    for (const [l, o] of tries) {
      try {
        f = make(l, o);
        break;
      } catch {
        // the next try
      }
    }
    f ??= make("ko-KR", {});
    cache.set(key, f);
  }
  return f as T;
}

/** A day number (days since 1970-01-01) of `t`'s calendar date in `timeZone`, its month number and its year. */
function calendarOf(t: number, timeZone: string | undefined) {
  const options = { year: "numeric", month: "numeric", day: "numeric", calendar: "gregory", numberingSystem: "latn", timeZone } as const;
  const f = cached<Intl.DateTimeFormat>("d", "en-US", options);
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, +x.value]));
  // A year before 1 reads as era "BC" with a positive year; such dates only need to differ, not be exact.
  return { day: Date.UTC(p.year, p.month - 1, p.day) / DAY, month: p.year * 12 + p.month, year: p.year };
}
// The locale's first day of the week, cached (lists re-render every tick). A malformed tag formats in Korean (see
// `cached`), so its weeks are Korean too.
let firstDays: Map<string, number> | undefined;
function firstDayOf(locale: string) {
  firstDays ??= new Map();
  let day = firstDays.get(locale);
  if (day === undefined) {
    let tag = "ko-KR";
    try {
      tag = Intl.getCanonicalLocales(locale)[0] ?? tag;
    } catch {
      // malformed: Korean
    }
    day = weekStart(tag);
    firstDays.set(locale, day);
  }
  return day;
}

/** How many calendar units `t` is from `n`: days, weeks (from the locale's first day of the week, `firstDay`: 0 = Sunday),
 * months or years. */
function calendarDiff(unit: "day" | "week" | "month" | "year", t: number, n: number, timeZone: string | undefined, firstDay: number) {
  const a = calendarOf(t, timeZone), b = calendarOf(n, timeZone);
  // Day 3 (1970-01-04) was a Sunday, so day 3 + firstDay starts a week.
  if (unit === "week") return Math.floor((a.day - 3 - firstDay) / 7) - Math.floor((b.day - 3 - firstDay) / 7);
  return a[unit] - b[unit];
}

/** The absolute date and time of `date` in `locale` ("2026년 11월 29일 일요일 오후 3:04"), or "" for an invalid date. */
export function formatAbsolute(date: DateInput, locale = "ko-KR", format: Intl.DateTimeFormatOptions = { dateStyle: "full", timeStyle: "short" }, timeZone?: string) {
  const t = toTime(date);
  return Number.isNaN(t) ? "" : cached<Intl.DateTimeFormat>("d", locale, { ...format, timeZone }).format(t);
}

/**
 * How long ago (or until) `date` is from `now`, in `locale`: "방금", "3분 전", "5시간 전", "어제", "지난주", "3개월 후".
 * The unit and number come from the elapsed time (under 45 seconds → 방금, under 45 minutes → minutes, under 22 hours →
 * hours, under 7 days → days, under 26 days → weeks, under 320 days → months, then years), not from calendar days. A
 * word like 어제 / 작년 (`numeric: "auto"`) is used only when the calendar agrees, in `timeZone`: 22 hours earlier on the
 * same day says "1일 전", and January says "11개월 전" in December, not "작년". Weeks start on `locale`'s first day of the
 * week (Calendar's rule): a Sunday is 지난주 from the next Monday in ko-KR, but the week before last in de-DE. Returns ""
 * for an invalid date.
 */
export function formatRelative(date: DateInput, now: DateInput = Date.now(), locale = "ko-KR", options: FormatRelativeOptions = {}): string {
  const t = toTime(date), n = toTime(now);
  if (Number.isNaN(t) || Number.isNaN(n)) return "";
  const diff = t - n, abs = Math.abs(diff), sign = diff < 0 ? -1 : 1;
  if (options.threshold != null && abs >= options.threshold) return formatAbsolute(t, locale, options.format ?? { dateStyle: "medium" }, options.timeZone);
  const rtf = cached<Intl.RelativeTimeFormat>("r", locale, { numeric: options.numeric ?? "auto" });
  const say = (v: number, unit: Intl.RelativeTimeFormatUnit) => {
    const k = sign * Math.max(1, Math.round(v));
    // "auto" turns ±1 (and Korean ±2 days) into a calendar word: say the number unless the calendar is that far away.
    const calendar = unit === "day" || unit === "week" || unit === "month" || unit === "year";
    if (calendar && rtf.resolvedOptions().numeric === "auto" && calendarDiff(unit, t, n, options.timeZone, firstDayOf(locale)) !== k)
      return cached<Intl.RelativeTimeFormat>("r", locale, { numeric: "always" }).format(k, unit);
    return rtf.format(k, unit);
  };
  if (abs < 45 * SECOND) {
    if (sign > 0 && abs >= SECOND) return say(abs / SECOND, "second");
    return options.justNow ?? (/^ko\b/i.test(rtf.resolvedOptions().locale) ? "방금" : cached<Intl.RelativeTimeFormat>("r", locale, { numeric: "auto" }).format(0, "second"));
  }
  if (abs < 45 * MINUTE) return say(abs / MINUTE, "minute");
  if (abs < 22 * HOUR) return say(abs / HOUR, "hour");
  if (abs < 7 * DAY) return say(abs / DAY, "day");
  if (abs < 26 * DAY) return say(abs / (7 * DAY), "week");
  if (abs < 320 * DAY) return say(abs / (30.44 * DAY), "month");
  return say(abs / (365.25 * DAY), "year");
}
