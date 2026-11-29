// Meter regions, as the HTML <meter> element defines them. Pure (no React): a server component may call it.

export interface MeterRange {
  min?: number;
  max?: number;
  low?: number;
  high?: number;
  optimum?: number;
}

/**
 * How good a value is, from the `low`, `high` and `optimum` thresholds (the HTML `<meter>` rules): "success" in the
 * optimum's region, "warning" one region away, "danger" two away (only possible when the optimum is in the low or the
 * high region). Without `low` and `high` there are no regions: "neutral".
 */
export function meterTone(value: number, { min = 0, max = 100, low, high, optimum }: MeterRange = {}): "success" | "warning" | "danger" | "neutral" {
  if (low === undefined && high === undefined) return "neutral";
  if (!(max > min)) max = min + 1;
  const lo = Math.min(Math.max(low ?? min, min), max);
  const hi = Math.min(Math.max(high ?? max, lo), max);
  const opt = Math.min(Math.max(optimum ?? (min + max) / 2, min), max);
  const v = Math.min(Math.max(value, min), max);
  const region = (x: number) => (x < lo ? 0 : x > hi ? 2 : 1);
  const d = Math.abs(region(v) - region(opt));
  return d === 0 ? "success" : d === 1 ? "warning" : "danger";
}
