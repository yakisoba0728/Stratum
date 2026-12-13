// Scales and ticks for the charts: linear, time and band. Plain functions with no DOM or React, so a server component,
// a Gantt chart or a timeline can use the same axes. Times are epoch milliseconds (a Date is accepted where noted).

export interface LinearScale {
  /** Domain value → range position. */
  (value: number): number;
  domain: [number, number];
  range: [number, number];
  /** Range position → domain value. */
  invert(position: number): number;
}

/** A straight map from `domain` to `range`. A zero-width domain maps everything to the middle of the range. */
export function scaleLinear(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0;
  const f = ((v: number) => (span === 0 ? (r0 + r1) / 2 : r0 + ((v - d0) / span) * (r1 - r0))) as LinearScale;
  f.domain = [d0, d1];
  f.range = [r0, r1];
  f.invert = (p: number) => (r1 === r0 ? d0 : d0 + ((p - r0) / (r1 - r0)) * span);
  return f;
}

/** A round step near `span / count`: 1, 2 or 5 times a power of ten. */
export function niceStep(span: number, count = 5): number {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const raw = span / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * power;
}

/** Decimals a round step needs (0.5 → 1, 0.02 → 2, 5 → 0). */
export const stepDecimals = (step: number) => (step > 0 ? Math.max(0, Math.min(10, -Math.floor(Math.log10(step) + 1e-9))) : 0);

export interface NiceTicks {
  /** The domain widened to whole steps. */
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

/**
 * Round ticks covering `min`–`max`, about `count` of them, and the domain widened to the first and last. A single
 * value gets a step either side (0 → 0–1).
 */
export function niceTicks(min: number, max: number, count = 5): NiceTicks {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, step: 1, ticks: [0, 1] };
  if (min > max) [min, max] = [max, min];
  if (min === max) {
    if (min === 0) max = 1;
    else {
      const pad = Math.abs(min) * 0.1;
      min -= pad;
      max += pad;
    }
  }
  const step = niceStep(max - min, count);
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const digits = stepDecimals(step);
  const ticks: number[] = [];
  for (let i = 0, v = lo; v <= hi + step / 2 && i < 1000; i++, v = lo + i * step) ticks.push(Number(v.toFixed(digits)));
  return { min: ticks[0]!, max: ticks.at(-1)!, step, ticks };
}

// ——— Band ———

export interface BandScale {
  /** The start of a key's band, or NaN for a key not in the domain. */
  (key: string): number;
  domain: string[];
  range: [number, number];
  /** Width of one band (without the padding between bands). */
  bandwidth: number;
  /** Distance from one band's start to the next. */
  step: number;
  /** The index of the band at a position (clamped to the domain). */
  indexAt(position: number): number;
}

/**
 * Equal bands for categories along `range`. `padding` (0–1) is the share of each step left between bands; the same
 * half-gap sits before the first and after the last.
 */
export function scaleBand(domain: string[], range: [number, number], padding = 0.2): BandScale {
  const [r0, r1] = range;
  const n = Math.max(1, domain.length);
  const step = (r1 - r0) / n;
  const bandwidth = step * (1 - padding);
  const index = new Map(domain.map((k, i) => [k, i]));
  const f = ((key: string) => {
    const i = index.get(key);
    return i === undefined ? NaN : r0 + i * step + (step - bandwidth) / 2;
  }) as BandScale;
  f.domain = domain;
  f.range = [r0, r1];
  f.bandwidth = bandwidth;
  f.step = step;
  f.indexAt = (p: number) => Math.max(0, Math.min(domain.length - 1, Math.floor((p - r0) / (step || 1))));
  return f;
}

// ——— Time ———

export type TimeIntervalUnit = "millisecond" | "second" | "minute" | "hour" | "day" | "week" | "month" | "year";

export interface TimeInterval {
  unit: TimeIntervalUnit;
  step: number;
}

const APPROX: Record<TimeIntervalUnit, number> = {
  millisecond: 1, second: 1e3, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6, year: 31536e6,
};
// The intervals ticks may fall on, finest first.
const INTERVALS: TimeInterval[] = [
  ...[1, 2, 5, 10, 20, 50, 100, 200, 500].map((step) => ({ unit: "millisecond" as const, step })),
  ...[1, 2, 5, 10, 15, 30].map((step) => ({ unit: "second" as const, step })),
  ...[1, 2, 5, 10, 15, 30].map((step) => ({ unit: "minute" as const, step })),
  ...[1, 2, 3, 6, 12].map((step) => ({ unit: "hour" as const, step })),
  ...[1, 2].map((step) => ({ unit: "day" as const, step })),
  { unit: "week", step: 1 },
  ...[1, 2, 3, 6].map((step) => ({ unit: "month" as const, step })),
  ...[1, 2, 5, 10, 20, 50, 100].map((step) => ({ unit: "year" as const, step })),
];

/** Roughly how long an interval is, in ms (a month counts as 30 days). */
export const intervalMs = (i: TimeInterval) => APPROX[i.unit] * i.step;

/** The calendar interval that puts closest to `count` ticks between `start` and `end` (compared on a log scale). */
export function timeInterval(start: number, end: number, count = 6): TimeInterval {
  const target = Math.abs(end - start) / Math.max(1, count);
  let best = INTERVALS[0]!;
  for (const i of INTERVALS) {
    if (Math.abs(Math.log(intervalMs(i) / target)) < Math.abs(Math.log(intervalMs(best) / target))) best = i;
  }
  return best;
}

/** Date parts in local time, or in UTC with `utc`. */
function parts(t: number, utc: boolean) {
  const d = new Date(t);
  return utc
    ? { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), ms: d.getUTCMilliseconds(), wd: d.getUTCDay() }
    : { y: d.getFullYear(), mo: d.getMonth(), d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds(), ms: d.getMilliseconds(), wd: d.getDay() };
}
const make = (utc: boolean, y: number, mo = 0, d = 1, h = 0, mi = 0, s = 0, ms = 0) =>
  utc ? Date.UTC(y, mo, d, h, mi, s, ms) : new Date(y, mo, d, h, mi, s, ms).getTime();

/** The start of the interval `t` falls in (weeks start on Monday). */
export function floorTime(t: number, interval: TimeInterval, utc = false): number {
  const p = parts(t, utc);
  const k = interval.step;
  switch (interval.unit) {
    case "millisecond": return Math.floor(t / k) * k;
    case "second": return make(utc, p.y, p.mo, p.d, p.h, p.mi, Math.floor(p.s / k) * k);
    case "minute": return make(utc, p.y, p.mo, p.d, p.h, Math.floor(p.mi / k) * k);
    case "hour": return make(utc, p.y, p.mo, p.d, Math.floor(p.h / k) * k);
    case "day": return make(utc, p.y, p.mo, 1 + Math.floor((p.d - 1) / k) * k);
    case "week": return make(utc, p.y, p.mo, p.d - ((p.wd + 6) % 7));
    case "month": return make(utc, p.y, Math.floor(p.mo / k) * k);
    case "year": return make(utc, Math.floor(p.y / k) * k);
  }
}

/** `t` moved by `n` intervals (calendar-aware: a day is a calendar day across a DST change). */
export function addTime(t: number, interval: TimeInterval, n = 1, utc = false): number {
  const p = parts(t, utc);
  const k = interval.step * n;
  switch (interval.unit) {
    case "millisecond": return t + k;
    case "second": return t + k * 1e3;
    case "minute": return t + k * 6e4;
    case "hour": return utc ? t + k * 36e5 : make(false, p.y, p.mo, p.d, p.h + k, p.mi, p.s, p.ms);
    case "day": return make(utc, p.y, p.mo, p.d + k, p.h, p.mi, p.s, p.ms);
    case "week": return make(utc, p.y, p.mo, p.d + 7 * k, p.h, p.mi, p.s, p.ms);
    case "month": return make(utc, p.y, p.mo + k, p.d, p.h, p.mi, p.s, p.ms);
    case "year": return make(utc, p.y + k, p.mo, p.d, p.h, p.mi, p.s, p.ms);
  }
}

/** Which calendar boundary a time sits on: a new year, month, day, hour or minute (or none). */
export type TimeBoundary = "year" | "month" | "day" | "hour" | "minute" | "none";
export function timeBoundary(t: number, utc = false): TimeBoundary {
  const p = parts(t, utc);
  if (p.ms || p.s) return "none";
  if (p.mi) return "minute";
  if (p.h) return "hour";
  if (p.d !== 1) return "day";
  return p.mo ? "month" : "year";
}

export interface TimeTick {
  value: number;
  /** The label for this tick, in the locale: a time, or the date/month/year where a new one starts. */
  label: string;
  /** The calendar boundary it sits on. Ticks at a new day (or coarser) are major: the axis may draw them stronger. */
  boundary: TimeBoundary;
  major: boolean;
}

export interface TimeFormatOptions {
  locale?: string;
  /** Align ticks and read the calendar in UTC instead of local time. */
  utc?: boolean;
  /** 12-hour clock ("2 PM") instead of 24-hour ("14:00"). Default false: dashboards read better on a 24-hour clock. */
  hour12?: boolean;
}

const formats = new Map<string, Intl.DateTimeFormat>();
/** A cached DateTimeFormat; a malformed locale falls back to Korean. */
export function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formats.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(locale, options);
    } catch {
      f = new Intl.DateTimeFormat("ko-KR", options);
    }
    formats.set(key, f);
  }
  return f;
}

const clock = (o: TimeFormatOptions): Intl.DateTimeFormatOptions => (o.hour12 ? { hour12: true } : { hourCycle: "h23" });

/**
 * A tick's label: the time within a day, the date at a new day, the month at a new month, the year at a new year. So
 * an axis across midnight reads "22:00, 23:00, 12월 15일, 01:00", in the locale's own words and order.
 */
export function formatTimeTick(t: number, interval: TimeInterval, options: TimeFormatOptions = {}): string {
  const { locale = "ko-KR", utc = false } = options;
  const tz = utc ? { timeZone: "UTC" } : {};
  const b = timeBoundary(t, utc);
  const fine = intervalMs(interval) < 864e5;
  if (b === "year" || interval.unit === "year") return dateFormat(locale, { year: "numeric", ...tz }).format(t);
  if (b === "month" || interval.unit === "month") return dateFormat(locale, { month: "short", ...tz }).format(t);
  if (!fine || b === "day") return dateFormat(locale, { month: "short", day: "numeric", ...tz }).format(t);
  const seconds = interval.unit === "second" || interval.unit === "millisecond";
  return dateFormat(locale, { hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}), ...clock(options), ...tz }).format(t);
}

/** A full time for a tooltip or a table: the date and the time, to the second when the data is that fine. */
export function formatTimestamp(t: number, options: TimeFormatOptions & { precision?: TimeIntervalUnit } = {}): string {
  const { locale = "ko-KR", utc = false, precision = "minute" } = options;
  const tz = utc ? { timeZone: "UTC" } : {};
  if (precision === "year") return dateFormat(locale, { year: "numeric", ...tz }).format(t);
  if (precision === "month") return dateFormat(locale, { year: "numeric", month: "short", ...tz }).format(t);
  if (precision === "day" || precision === "week") return dateFormat(locale, { year: "numeric", month: "short", day: "numeric", ...tz }).format(t);
  const seconds = precision === "second" || precision === "millisecond";
  return dateFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}), ...clock(options), ...tz }).format(t);
}

/**
 * Ticks between `start` and `end` on calendar boundaries (whole minutes, hours, days, months), about `count` of them,
 * each with a label in the locale (`formatTimeTick`).
 */
export function timeTicks(start: number | Date, end: number | Date, options: TimeFormatOptions & { count?: number; interval?: TimeInterval } = {}): TimeTick[] {
  let a = +start, b = +end;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return [];
  if (a > b) [a, b] = [b, a];
  const { utc = false } = options;
  const interval = options.interval ?? timeInterval(a, b, options.count ?? 6);
  const out: TimeTick[] = [];
  let t = floorTime(a, interval, utc);
  if (t < a) t = addTime(t, interval, 1, utc);
  for (let i = 0; t <= b && i < 500; i++) {
    const boundary = timeBoundary(t, utc);
    out.push({ value: t, label: formatTimeTick(t, interval, options), boundary, major: boundary === "day" || boundary === "month" || boundary === "year" });
    const next = addTime(t, interval, 1, utc);
    // Re-floor so steps stay on the grid (a 2-day step restarts at the 1st of each month).
    const floored = floorTime(next, interval, utc);
    t = floored > t ? floored : next;
  }
  return out;
}

export interface TimeScale extends LinearScale {
  /** Ticks on calendar boundaries, labelled in the locale. */
  ticks(count?: number): TimeTick[];
  /** The interval those ticks use for `count`. */
  interval(count?: number): TimeInterval;
}

/** A linear scale over time (epoch ms or Dates) whose ticks fall on calendar boundaries. */
export function scaleTime(domain: [number | Date, number | Date], range: [number, number], options: TimeFormatOptions = {}): TimeScale {
  const d: [number, number] = [+domain[0], +domain[1]];
  const s = scaleLinear(d, range) as TimeScale;
  s.interval = (count = 6) => timeInterval(d[0], d[1], count);
  s.ticks = (count = 6) => timeTicks(d[0], d[1], { ...options, count });
  return s;
}

// ——— Days and weeks (shared with Gantt and StageBar) ———

const weekStarts = new Map<string, number>();
/**
 * The day a week starts on in `locale`, 0 (Sunday) to 6 (Saturday), from Intl.Locale's week info: Sunday for ko-KR and
 * en-US, Monday for en-GB or de-DE. Where the runtime has no week info, Sunday.
 */
export function weekStartOf(locale = "ko-KR"): number {
  let day = weekStarts.get(locale);
  if (day === undefined) {
    day = 0;
    try {
      const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
      const first = l.getWeekInfo?.().firstDay ?? l.weekInfo?.firstDay;
      if (first) day = first % 7;
    } catch {
      /* a malformed locale keeps Sunday */
    }
    weekStarts.set(locale, day);
  }
  return day;
}

/** Midnight at the start of `t`'s day (local, or UTC with `utc`). */
export function startOfDay(t: number | Date, utc = false): number {
  const p = parts(+t, utc);
  return make(utc, p.y, p.mo, p.d);
}

/** Midnight at the start of `t`'s week; the week starts on `weekStartsOn` (0 = Sunday), or the locale's day. */
export function startOfWeek(t: number | Date, options: { weekStartsOn?: number; locale?: string; utc?: boolean } = {}): number {
  const { utc = false } = options;
  const first = options.weekStartsOn ?? weekStartOf(options.locale);
  const p = parts(+t, utc);
  return make(utc, p.y, p.mo, p.d - ((p.wd - first + 7) % 7));
}

/** A calendar range: the day or the week around `t`, `[start, end)`. Days are calendar days, so DST days stay whole. */
export function calendarRange(view: "day" | "week", t: number | Date, options: { weekStartsOn?: number; locale?: string; utc?: boolean } = {}): { start: number; end: number } {
  const { utc = false } = options;
  const start = view === "day" ? startOfDay(t, utc) : startOfWeek(t, options);
  return { start, end: addTime(start, { unit: "day", step: view === "day" ? 1 : 7 }, 1, utc) };
}
