// Pure date-text helpers (no React, no clock, no DOM): a server component can call them.

export type DateInput = Date | string | number;

export interface FormatRelativeOptions {
  /** `"auto"` says 어제 / 지난주 / 작년; `"always"` says 1일 전 / 1주 전 / 1년 전. */
  numeric?: "auto" | "always";
  /** From this far away (ms, either direction) the absolute date is shown instead. */
  threshold?: number;
  /** How the absolute date reads past `threshold`. Default `{ dateStyle: "medium" }` ("2026. 11. 29."). */
  format?: Intl.DateTimeFormatOptions;
  /** The time zone of the absolute date (relative text doesn't depend on one). */
  timeZone?: string;
  /** What under 45 seconds ago says. Default: "방금" in Korean, the locale's own word for now otherwise. */
  justNow?: string;
}

export const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const toTime = (d: DateInput) => (d instanceof Date ? d.getTime() : typeof d === "number" ? d : new Date(d).getTime());

// Formatters are cached (lists re-render every tick). Created on first use, so importing this module does nothing.
let cache: Map<string, Intl.RelativeTimeFormat | Intl.DateTimeFormat> | undefined;
function cached<T extends Intl.RelativeTimeFormat | Intl.DateTimeFormat>(kind: "r" | "d", locale: string, options: object): T {
  const key = `${kind}|${locale}|${JSON.stringify(options)}`;
  cache ??= new Map();
  let f = cache.get(key);
  if (!f) {
    const make = (l: string) => (kind === "r" ? new Intl.RelativeTimeFormat(l, options) : new Intl.DateTimeFormat(l, options));
    try {
      f = make(locale);
    } catch {
      f = make("ko-KR"); // a malformed tag
    }
    cache.set(key, f);
  }
  return f as T;
}

/** The absolute date and time of `date` in `locale` ("2026년 11월 29일 일요일 오후 3:04"), or "" for an invalid date. */
export function formatAbsolute(date: DateInput, locale = "ko-KR", format: Intl.DateTimeFormatOptions = { dateStyle: "full", timeStyle: "short" }, timeZone?: string) {
  const t = toTime(date);
  return Number.isNaN(t) ? "" : cached<Intl.DateTimeFormat>("d", locale, { ...format, timeZone }).format(t);
}

/**
 * How long ago (or until) `date` is from `now`, in `locale`: "방금", "3분 전", "5시간 전", "어제", "지난주", "3개월 후".
 * The unit comes from the elapsed time (under 45 seconds → 방금, under 45 minutes → minutes, under 22 hours → hours,
 * under 7 days → days, under 26 days → weeks, under 320 days → months, then years), not from calendar days, so the
 * answer doesn't depend on the time zone. Returns "" for an invalid date.
 */
export function formatRelative(date: DateInput, now: DateInput = Date.now(), locale = "ko-KR", options: FormatRelativeOptions = {}): string {
  const t = toTime(date), n = toTime(now);
  if (Number.isNaN(t) || Number.isNaN(n)) return "";
  const diff = t - n, abs = Math.abs(diff), sign = diff < 0 ? -1 : 1;
  if (options.threshold != null && abs >= options.threshold) return formatAbsolute(t, locale, options.format ?? { dateStyle: "medium" }, options.timeZone);
  const rtf = cached<Intl.RelativeTimeFormat>("r", locale, { numeric: options.numeric ?? "auto" });
  const say = (v: number, unit: Intl.RelativeTimeFormatUnit) => rtf.format(sign * Math.max(1, Math.round(v)), unit);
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
