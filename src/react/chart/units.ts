// Units for chart values: one formatter for the axis, the tooltip, the legend and the table, so "72%", "120 ms" and
// "1.5 GB" read the same everywhere. Plain functions (no DOM), in the locale through Intl.
import { niceTicks, stepDecimals, type NiceTicks } from "./scale.js";

/**
 * How a value is written:
 * - `"percent"`: 0–100 → "72%".
 * - `"ratio"`: 0–1 → "72%".
 * - `"ms"`: milliseconds → "120 ms", and "1.2 s" from a second up.
 * - `"s"`: seconds → "45 s", "2.5 min" from a minute up, "350 ms" under a second.
 * - `"bytes"`: → B, KB, MB, GB, TB (steps of 1024, as FileUpload's sizes).
 * - `"bytes/s"`: the same per second.
 * - `"bits/s"`: → bit/s, kbit/s, Mbit/s, Gbit/s (steps of 1000).
 * - `"number"` (or none): a plain number.
 * - Any other text ("req/s", "°C", "건"): the number, a space, then the text.
 */
export type ChartUnit = "number" | "percent" | "ratio" | "ms" | "s" | "bytes" | "bytes/s" | "bits/s" | (string & {});

export interface UnitFormatOptions {
  locale?: string;
  /** Short forms for large plain numbers ("12K", "1.2만"), as axis ticks use. */
  compact?: boolean;
  /** At most this many decimals (default: 1 under 10, else 0; percent under 10 also 1). */
  maximumFractionDigits?: number;
  /** At least this many decimals (axis ticks pass the step's, so 0.5 and 1.0 line up as 0.5 and 1). */
  minimumFractionDigits?: number;
}

const numberFormats = new Map<string, Intl.NumberFormat>();
/** A cached NumberFormat; a malformed locale (or a unit the engine lacks) falls back to Korean, then to plain. */
export function numberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = numberFormats.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale, options);
    } catch {
      try {
        f = new Intl.NumberFormat("ko-KR", options);
      } catch {
        f = new Intl.NumberFormat("ko-KR");
      }
    }
    numberFormats.set(key, f);
  }
  return f;
}

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"];
const BIT_UNITS = ["bit", "kilobit", "megabit", "gigabit", "terabit"];

/** The scaled unit a value (or a whole axis, given its largest value) is written in. */
export interface UnitStep {
  /** Multiply a value in this unit by `factor` to get the raw value. */
  factor: number;
  /** An Intl unit ("megabyte", "megabyte-per-second", "second"), "percent" for share units, or null for a number. */
  intl: string | null;
  /** Text after the number for units Intl doesn't know ("req/s"). */
  suffix?: string;
}

/** The unit step a magnitude is best written in: 1536 bytes → kilobytes, 2400 ms → seconds. */
export function unitStep(unit: ChartUnit | undefined, magnitude: number): UnitStep {
  const m = Math.abs(magnitude);
  switch (unit) {
    case undefined:
    case "number":
      return { factor: 1, intl: null };
    case "percent":
      return { factor: 1, intl: "percent" };
    case "ratio":
      return { factor: 0.01, intl: "percent" };
    case "ms":
      return m >= 1000 ? { factor: 1000, intl: "second" } : { factor: 1, intl: "millisecond" };
    case "s":
      return m >= 60 ? { factor: 60, intl: "minute" } : m > 0 && m < 1 ? { factor: 0.001, intl: "millisecond" } : { factor: 1, intl: "second" };
    case "bytes":
    case "bytes/s": {
      let i = 0;
      while (m >= 1024 ** (i + 1) && i < BYTE_UNITS.length - 1) i++;
      return { factor: 1024 ** i, intl: BYTE_UNITS[i]! + (unit === "bytes/s" ? "-per-second" : "") };
    }
    case "bits/s": {
      let i = 0;
      while (m >= 1000 ** (i + 1) && i < BIT_UNITS.length - 1) i++;
      return { factor: 1000 ** i, intl: `${BIT_UNITS[i]}-per-second` };
    }
    default:
      return { factor: 1, intl: null, suffix: unit };
  }
}

/** Writes `value` (in raw units) in a given unit step. */
export function formatInStep(value: number, step: UnitStep, options: UnitFormatOptions = {}): string {
  const { locale = "ko-KR", compact = false } = options;
  const v = value / step.factor;
  const abs = Math.abs(v);
  const max = options.maximumFractionDigits ?? (abs > 0 && abs < 10 ? 1 : 0);
  const min = Math.min(max, options.minimumFractionDigits ?? 0);
  const digits = { maximumFractionDigits: max, minimumFractionDigits: min };
  if (step.intl === "percent") return numberFormat(locale, { style: "percent", ...digits }).format(v / 100);
  if (step.intl) return numberFormat(locale, { style: "unit", unit: step.intl, unitDisplay: "short", ...digits }).format(v);
  const n = numberFormat(locale, compact && abs >= 10000 ? { notation: "compact", maximumFractionDigits: 1 } : digits).format(v);
  return step.suffix ? `${n} ${step.suffix}` : n;
}

/**
 * Writes a value with its unit, in the locale, in the unit that suits its size: `formatUnit(1572864, "bytes")` is
 * "1.5 MB" in English, `formatUnit(72, "percent")` "72%". Null, undefined and NaN give "".
 */
export function formatUnit(value: number | null | undefined, unit?: ChartUnit, options: UnitFormatOptions = {}): string {
  if (value == null || !Number.isFinite(value)) return "";
  return formatInStep(value, unitStep(unit, value), options);
}

export interface UnitTicks extends NiceTicks {
  /** The unit step every tick is written in (one unit along the whole axis: "0 GB, 0.5 GB, 1 GB"). */
  unitStep: UnitStep;
  /** Formats a tick (or any value on this axis) in that step, with the step's decimals. */
  format: (value: number) => string;
}

/**
 * Round ticks for an axis in a unit: the step is round in the unit the axis is written in (256 MB, not 268,435,456
 * bytes), and every label shares that unit.
 */
export function unitTicks(min: number, max: number, unit: ChartUnit | undefined, count = 5, options: UnitFormatOptions = {}): UnitTicks {
  const step = unitStep(unit, Math.max(Math.abs(min), Math.abs(max)));
  const t = niceTicks(min / step.factor, max / step.factor, count);
  const decimals = stepDecimals(t.step);
  const scaled = { ...t, min: t.min * step.factor, max: t.max * step.factor, step: t.step * step.factor, ticks: t.ticks.map((v) => v * step.factor) };
  return {
    ...scaled,
    unitStep: step,
    format: (v) => formatInStep(v, step, { compact: true, ...options, maximumFractionDigits: decimals, minimumFractionDigits: 0 }),
  };
}

// ——— Durations (ms · s · m), shared by StageBar and anything that times steps ———

export type DurationUnit = "millisecond" | "second" | "minute" | "hour";
const DURATION_MS: Record<DurationUnit, number> = { millisecond: 1, second: 1e3, minute: 6e4, hour: 36e5 };

/** The unit a span of `ms` reads best in: ms under 1 s, seconds under 1 min, minutes under 1 h, then hours. */
export const durationUnit = (ms: number): DurationUnit => {
  const a = Math.abs(ms);
  return a < 1e3 ? "millisecond" : a < 6e4 ? "second" : a < 36e5 ? "minute" : "hour";
};

/**
 * A duration in the locale's short unit words: "320ms", "4.2초" / "4.2 sec", "2분 5초" / "2 min 5 sec". Under a minute
 * it is one unit (seconds keep a decimal under 10 s); from a minute up, two (minutes and seconds, hours and minutes).
 * `unit` forces one unit for every value (an axis).
 */
export function formatDuration(ms: number, options: { locale?: string; unit?: DurationUnit; maximumFractionDigits?: number; signed?: boolean } = {}): string {
  const { locale = "ko-KR", signed = false } = options;
  if (!Number.isFinite(ms)) return "–";
  const sign = signed && ms > 0 ? "+" : ms < 0 ? "-" : "";
  const a = Math.abs(ms);
  const fmt = (v: number, unit: DurationUnit, digits: number) =>
    numberFormat(locale, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: digits }).format(v);
  if (options.unit) return sign + fmt(a / DURATION_MS[options.unit], options.unit, options.maximumFractionDigits ?? (options.unit === "millisecond" ? 0 : 1));
  const unit = durationUnit(a);
  if (unit === "millisecond") return sign + fmt(a, unit, options.maximumFractionDigits ?? 0);
  if (unit === "second") return sign + fmt(a / 1e3, unit, options.maximumFractionDigits ?? (a < 1e4 ? 1 : 0));
  const big: DurationUnit = unit === "minute" ? "minute" : "hour", small: DurationUnit = unit === "minute" ? "second" : "minute";
  const whole = Math.floor(a / DURATION_MS[big]);
  const rest = Math.round((a - whole * DURATION_MS[big]) / DURATION_MS[small]);
  // 59.6 s rounds up to the next minute.
  const [w, r] = rest >= 60 ? [whole + 1, 0] : [whole, rest];
  return sign + (r ? `${fmt(w, big, 0)} ${fmt(r, small, 0)}` : fmt(w, big, 0));
}

/** Round ticks from 0 to past `max` ms in one unit (ms, s, min or h), each labelled in it: for a duration axis. */
export function durationTicks(max: number, count = 5, options: { locale?: string } = {}): { ticks: number[]; max: number; unit: DurationUnit; format: (ms: number) => string } {
  const unit = durationUnit(max > 0 ? max * 0.999 : 0);
  const f = DURATION_MS[unit];
  const nice = niceTicks(0, Math.max(max, f) / f, count);
  const ticks = nice.ticks.map((t) => t * f);
  const digits = stepDecimals(nice.step);
  return { ticks, max: nice.max * f, unit, format: (ms) => formatDuration(ms, { locale: options.locale, unit, maximumFractionDigits: digits }) };
}
