// Time ranges for dashboards: each end is either a relative expression ("now-15m", "now/d", "now-1d/d") or an absolute
// moment in ISO form ("2026-12-14T09:00", "2026-12-14T00:00:00.000Z"). Pure functions, no React: safe on a server.
//
// Expressions (Grafana's date math): "now", then any number of steps, each `+N<unit>` / `-N<unit>` (move) or `/<unit>`
// (round to the start of the unit; at the `to` end, to its end). Units: s m h d w M y (M is months, m minutes).
// "now/d" → "now/d" is today; "now-1d/d" → "now-1d/d" yesterday; "now/w" → "now" this week so far.

/** A range of time: each end a relative expression or an absolute ISO moment. */
export interface TimeRange { from: string; to: string }

/** Where zone-less moments and rounding live: the browser's local time or UTC. */
export type TimeZoneMode = "local" | "UTC";

export interface ResolveOptions {
  /** Zone-less moments and `/d`, `/w`… rounding in local time (default) or UTC. */
  timeZone?: TimeZoneMode;
  /** The first day of the week for `/w`: 0 = Sunday … 6 = Saturday (default 1, Monday). */
  weekStartsOn?: number;
}

/** A unit of date math: seconds, minutes, hours, days, weeks, months (M), years. */
export type TimeUnit = "s" | "m" | "h" | "d" | "w" | "M" | "y";
const MS: Partial<Record<TimeUnit, number>> = { s: 1e3, m: 6e4, h: 36e5 };

/** Calendar fields of a Date in local time or UTC, read and written alike. */
function fields(d: Date, utc: boolean) {
  const get = (f: "FullYear" | "Month" | "Date" | "Hours" | "Minutes" | "Seconds" | "Milliseconds" | "Day") =>
    (d as unknown as Record<string, () => number>)[`get${utc ? "UTC" : ""}${f}`]!.call(d);
  return {
    y: get("FullYear"), M: get("Month"), d: get("Date"), h: get("Hours"), m: get("Minutes"), s: get("Seconds"), ms: get("Milliseconds"), day: get("Day"),
  };
}
function build(utc: boolean, y: number, M: number, d: number, h = 0, m = 0, s = 0, ms = 0): Date {
  if (utc) {
    const t = new Date(0);
    t.setUTCFullYear(y, M, d);
    t.setUTCHours(h, m, s, ms);
    return t;
  }
  const t = new Date(2000, 0, 1);
  t.setFullYear(y, M, d); // setFullYear: years 0–99 stay themselves
  t.setHours(h, m, s, ms);
  return t;
}

function add(date: Date, n: number, unit: TimeUnit, utc: boolean): Date {
  const ms = MS[unit];
  // Seconds, minutes and hours are elapsed time (6 hours ago is 6 hours ago across a DST change); days and longer
  // are calendar steps (a day ago is the same clock time yesterday).
  if (ms) return new Date(date.getTime() + n * ms);
  const f = fields(date, utc);
  if (unit === "d" || unit === "w") return build(utc, f.y, f.M, f.d + n * (unit === "w" ? 7 : 1), f.h, f.m, f.s, f.ms);
  // Months and years keep the day inside the month (Jan 31 + 1 month → Feb 28/29).
  const months = f.M + n * (unit === "y" ? 12 : 1);
  const last = build(utc, f.y, months + 1, 0).getTime();
  const lastDay = fields(new Date(last), utc).d;
  return build(utc, f.y, months, Math.min(f.d, lastDay), f.h, f.m, f.s, f.ms);
}

function startOf(date: Date, unit: TimeUnit, utc: boolean, weekStartsOn: number): Date {
  const f = fields(date, utc);
  switch (unit) {
    case "s": return build(utc, f.y, f.M, f.d, f.h, f.m, f.s);
    case "m": return build(utc, f.y, f.M, f.d, f.h, f.m);
    case "h": return build(utc, f.y, f.M, f.d, f.h);
    case "d": return build(utc, f.y, f.M, f.d);
    case "w": return build(utc, f.y, f.M, f.d - ((f.day - weekStartsOn + 7) % 7));
    case "M": return build(utc, f.y, f.M, 1);
    case "y": return build(utc, f.y, 0, 1);
  }
}

const STEP = /([+-])(\d+)([smhdwMy])|\/([smhdwMy])/y;

/** Whether text is a relative expression (it starts with "now"), well-formed or not. */
export const isRelative = (text: string) => /^\s*now/.test(text);

/**
 * A relative expression at `now`, or null when it isn't one. `roundUp` (the `to` end) rounds to the end of the unit
 * (its last millisecond) instead of its start.
 */
export function parseRelative(expr: string, now: Date, roundUp = false, options: ResolveOptions = {}): Date | null {
  const s = expr.replace(/\s+/g, "");
  if (!s.startsWith("now")) return null;
  const utc = options.timeZone === "UTC";
  const week = options.weekStartsOn ?? 1;
  let d = new Date(now.getTime());
  STEP.lastIndex = 3;
  while (STEP.lastIndex < s.length) {
    const at = STEP.lastIndex;
    const m = STEP.exec(s);
    if (!m || m.index !== at) return null;
    if (m[4]) {
      const unit = m[4] as TimeUnit;
      d = startOf(d, unit, utc, week);
      if (roundUp) d = new Date(add(d, 1, unit, utc).getTime() - 1);
    } else {
      d = add(d, (m[1] === "-" ? -1 : 1) * Number(m[2]), m[3] as TimeUnit, utc);
    }
  }
  return d;
}

const ABS = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/** Whether an absolute moment names its own offset ("…Z", "…+09:00"), so it is the same instant in any time zone. */
export const hasOffset = (text: string) => !!ABS.exec(text.trim())?.[8];

/**
 * An absolute moment, or null: "YYYY-MM-DD", "YYYY-MM-DD HH:mm", "YYYY-MM-DDTHH:mm:ss(.sss)", with an optional "Z" or
 * "+09:00". Without an offset it is a wall-clock time in `timeZone` (local by default).
 */
export function parseAbsolute(text: string, options: ResolveOptions = {}): Date | null {
  const m = ABS.exec(text.trim());
  if (!m) return null;
  const [y, M, d, h = 0, min = 0, s = 0] = [m[1], m[2], m[3], m[4], m[5], m[6]].map((x) => (x === undefined ? undefined : Number(x))) as number[];
  const ms = m[7] ? Number(m[7].slice(0, 3).padEnd(3, "0")) : 0;
  if (M! < 1 || M! > 12 || d! < 1 || h! > 23 || min! > 59 || s! > 59) return null;
  const zone = m[8];
  if (zone) {
    const sign = zone.toUpperCase() === "Z" ? 0 : zone[0] === "-" ? -1 : 1;
    const [oh, om] = zone.toUpperCase() === "Z" ? [0, 0] : [Number(zone.slice(1, 3)), Number(zone.slice(-2).replace(/^[+-]/, "") || 0)];
    if (oh > 23 || om > 59) return null;
    const t = build(true, y!, M! - 1, d!, h, min, s, ms);
    if (fields(t, true).d !== d) return null; // "2026-02-30"
    return new Date(t.getTime() - sign * (oh * 60 + (zone.length > 3 ? om : 0)) * 6e4);
  }
  const utc = options.timeZone === "UTC";
  const t = build(utc, y!, M! - 1, d!, h, min, s, ms);
  return fields(t, utc).d === d ? t : null;
}

/** One end at `now`: an expression or an absolute moment; null when it is neither. */
export function resolveTime(text: string, now: Date = new Date(), roundUp = false, options: ResolveOptions = {}): Date | null {
  return isRelative(text) ? parseRelative(text, now, roundUp, options) : parseAbsolute(text, options);
}

/**
 * The two Dates a range stands for at `now` (default: this moment), or null when an end can't be read. The `to` end
 * rounds up: "now/d" there is the end of today. Safe to call on a server (mind its time zone for zone-less moments).
 */
export function resolveTimeRange(range: TimeRange, now: Date = new Date(), options: ResolveOptions = {}): { from: Date; to: Date } | null {
  const from = resolveTime(range.from, now, false, options);
  const to = resolveTime(range.to, now, true, options);
  return from && to ? { from, to } : null;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** A Date as an absolute value: "YYYY-MM-DDTHH:mm:ss" in local time, or with a "Z" in UTC. */
export function toAbsolute(date: Date, timeZone: TimeZoneMode = "local"): string {
  const f = fields(date, timeZone === "UTC");
  return `${pad(f.y, 4)}-${pad(f.M + 1)}-${pad(f.d)}T${pad(f.h)}:${pad(f.m)}:${pad(f.s)}${timeZone === "UTC" ? "Z" : ""}`;
}

/** A Date as text to edit: "YYYY-MM-DD HH:mm" (":ss" when not zero) in the time zone. */
export function toEditable(date: Date, timeZone: TimeZoneMode = "local"): string {
  const f = fields(date, timeZone === "UTC");
  return `${pad(f.y, 4)}-${pad(f.M + 1)}-${pad(f.d)} ${pad(f.h)}:${pad(f.m)}${f.s ? `:${pad(f.s)}` : ""}`;
}

/**
 * Text typed for one end, as a value: an expression as written (spaces dropped), a shorthand duration ("15m", "2h",
 * "7d") as "now-15m", an absolute moment as `toAbsolute` writes it. null when it is none of these.
 */
export function readRangeEnd(text: string, timeZone: TimeZoneMode = "local", now: Date = new Date()): string | null {
  const s = text.trim();
  const short = /^(\d+)\s*([smhdwMy])$/.exec(s);
  if (short) return `now-${short[1]}${short[2]}`;
  if (isRelative(s)) {
    const e = s.replace(/\s+/g, "");
    return parseRelative(e, now) ? e : null;
  }
  // An absolute value keeps an offset it was given; otherwise it is written in the picker's zone.
  const d = parseAbsolute(s, { timeZone });
  return d ? (hasOffset(s) ? s : toAbsolute(d, timeZone)) : null;
}

/** A value's end as text to edit: an expression stays as it is, a moment becomes "YYYY-MM-DD HH:mm" in the zone. */
export function editableEnd(value: string, timeZone: TimeZoneMode = "local"): string {
  if (isRelative(value)) return value;
  const d = parseAbsolute(value, { timeZone });
  return d ? toEditable(d, timeZone) : value;
}

/**
 * The range moved by its own length, earlier (-1) or later (+1), as absolute moments: "the hour before" this one.
 * null when the range can't be read.
 */
export function shiftTimeRange(range: TimeRange, direction: -1 | 1, now: Date = new Date(), options: ResolveOptions = {}): TimeRange | null {
  const r = resolveTimeRange(range, now, options);
  if (!r) return null;
  const span = r.to.getTime() - r.from.getTime();
  const tz = options.timeZone ?? "local";
  return { from: toAbsolute(new Date(r.from.getTime() + direction * span), tz), to: toAbsolute(new Date(r.to.getTime() + direction * span), tz) };
}

/**
 * The range made `factor` times as long around its middle (default 2: zoom out). A range that ends now and starts a
 * duration before ("now-1h" → "now") stays relative and ends now ("now-2h" → "now"); others become absolute and, if they
 * ended in the past, don't reach past now.
 */
export function zoomTimeRange(range: TimeRange, factor = 2, now: Date = new Date(), options: ResolveOptions = {}): TimeRange | null {
  const last = /^now-(\d+)([smhdwMy])$/.exec(range.from.replace(/\s+/g, ""));
  if (last && range.to.replace(/\s+/g, "") === "now" && Number.isInteger(Number(last[1]) * factor)) {
    return { from: `now-${Number(last[1]) * factor}${last[2]}`, to: "now" };
  }
  const r = resolveTimeRange(range, now, options);
  if (!r) return null;
  const tz = options.timeZone ?? "local";
  const span = r.to.getTime() - r.from.getTime();
  const mid = r.from.getTime() + span / 2;
  let from = mid - (span * factor) / 2, to = mid + (span * factor) / 2;
  if (r.to.getTime() <= now.getTime() && to > now.getTime()) {
    from -= to - now.getTime();
    to = now.getTime();
  }
  return { from: toAbsolute(new Date(from), tz), to: toAbsolute(new Date(to), tz) };
}

/** The words a range is described in: what LocaleProvider's `timeRangePicker` section carries. */
export interface TimeRangeWords {
  /** "지난 15분" / "Last 15 minutes". */
  last: (amount: number, unit: TimeUnit) => string;
  /** "다음 1시간" / "Next 1 hour". */
  next: (amount: number, unit: TimeUnit) => string;
  today: string;
  yesterday: string;
  todaySoFar: string;
  thisWeek: string;
  thisWeekSoFar: string;
  lastWeek: string;
  thisMonth: string;
  lastMonth: string;
  /** The word for a lone "now" end. */
  now: string;
  /** Between two ends that are no named range ("~"). */
  between: string;
}

const KO_UNITS: Record<TimeUnit, string> = { s: "초", m: "분", h: "시간", d: "일", w: "주", M: "개월", y: "년" };
const EN_UNITS: Record<TimeUnit, [string, string]> = {
  s: ["second", "seconds"], m: ["minute", "minutes"], h: ["hour", "hours"], d: ["day", "days"], w: ["week", "weeks"], M: ["month", "months"], y: ["year", "years"],
};
const en = (n: number, u: TimeUnit) => `${n} ${EN_UNITS[u][n === 1 ? 0 : 1]}`;

export const timeRangeWordsKo: TimeRangeWords = {
  last: (n, u) => `지난 ${n}${KO_UNITS[u]}`,
  next: (n, u) => `다음 ${n}${KO_UNITS[u]}`,
  today: "오늘",
  yesterday: "어제",
  todaySoFar: "오늘 지금까지",
  thisWeek: "이번 주",
  thisWeekSoFar: "이번 주 지금까지",
  lastWeek: "지난주",
  thisMonth: "이번 달",
  lastMonth: "지난달",
  now: "지금",
  between: " ~ ",
};
export const timeRangeWordsEn: TimeRangeWords = {
  last: (n, u) => `Last ${en(n, u)}`,
  next: (n, u) => `Next ${en(n, u)}`,
  today: "Today",
  yesterday: "Yesterday",
  todaySoFar: "Today so far",
  thisWeek: "This week",
  thisWeekSoFar: "This week so far",
  lastWeek: "Previous week",
  thisMonth: "This month",
  lastMonth: "Previous month",
  now: "now",
  between: " to ",
};

const NAMED: Record<string, keyof TimeRangeWords> = {
  "now/d|now/d": "today",
  "now-1d/d|now-1d/d": "yesterday",
  "now/d|now": "todaySoFar",
  "now/w|now/w": "thisWeek",
  "now/w|now": "thisWeekSoFar",
  "now-1w/w|now-1w/w": "lastWeek",
  "now/M|now/M": "thisMonth",
  "now-1M/M|now-1M/M": "lastMonth",
};

export interface FormatTimeRangeOptions {
  /** Date and time formatting, and the words when `words` isn't given (Korean for "ko…", else English). */
  locale?: string;
  timeZone?: TimeZoneMode;
  words?: TimeRangeWords;
}

/**
 * A range as people read it: "지난 1시간" / "Last 1 hour", "오늘" / "Today", absolute ranges in the locale's date
 * format ("2026. 12. 14. 오전 9:00 ~ 오후 6:00"). Ends that are neither show as written.
 */
export function formatTimeRange(range: TimeRange, options: FormatTimeRangeOptions = {}): string {
  let locale = options.locale ?? "ko-KR";
  try {
    Intl.getCanonicalLocales(locale);
  } catch {
    locale = "ko-KR";
  }
  const words = options.words ?? (/^ko\b/i.test(locale) ? timeRangeWordsKo : timeRangeWordsEn);
  const from = range.from.replace(/\s+/g, ""), to = range.to.replace(/\s+/g, "");
  const named = NAMED[`${from}|${to}`];
  if (named) return words[named] as string;
  const last = /^now-(\d+)([smhdwMy])$/.exec(from);
  if (last && to === "now") return words.last(Number(last[1]), last[2] as TimeUnit);
  const next = /^now\+(\d+)([smhdwMy])$/.exec(to);
  if (next && from === "now") return words.next(Number(next[1]), next[2] as TimeUnit);

  const utc = options.timeZone === "UTC";
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: utc ? "UTC" : undefined });
  const a = isRelative(range.from) ? null : parseAbsolute(range.from, options);
  const b = isRelative(range.to) ? null : parseAbsolute(range.to, options);
  if (a && b && a <= b && typeof fmt.formatRange === "function") return fmt.formatRange(a, b);
  const end = (text: string, d: Date | null) => (d ? fmt.format(d) : text.trim() === "now" ? words.now : text.trim());
  return `${end(range.from, a)}${words.between}${end(range.to, b)}`;
}

/** The ranges offered by default: the last 5 minutes to 30 days, today, yesterday, this week. */
export const defaultTimeRangePresets: TimeRange[] = [
  { from: "now-5m", to: "now" },
  { from: "now-15m", to: "now" },
  { from: "now-1h", to: "now" },
  { from: "now-6h", to: "now" },
  { from: "now-24h", to: "now" },
  { from: "now-7d", to: "now" },
  { from: "now-30d", to: "now" },
  { from: "now/d", to: "now/d" },
  { from: "now-1d/d", to: "now-1d/d" },
  { from: "now/w", to: "now/w" },
];

/** Whether two ranges are written the same (spaces aside). */
export const sameRange = (a: TimeRange, b: TimeRange) =>
  a.from.replace(/\s+/g, "") === b.from.replace(/\s+/g, "") && a.to.replace(/\s+/g, "") === b.to.replace(/\s+/g, "");
