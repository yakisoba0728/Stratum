import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { scaleLinear } from "./scale.js";
import { formatUnit, type ChartUnit } from "./units.js";
import { ChartPath, barPath, linePath } from "./paths.js";
import { chartMessages } from "./messages.js";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface SparklineProps extends Omit<ComponentProps<"svg">, "children" | "width" | "height"> {
  /** The values, oldest first. Null leaves a gap. */
  data: (number | null | undefined)[];
  /** line (default), area (a line with a wash under it) or bar. */
  variant?: "line" | "area" | "bar";
  /** Width in px. Default: the parent's width (it fills it, and follows it). */
  width?: number;
  /** Height in px (default 32). */
  height?: number;
  /**
   * Colour: "current" (default) takes the text colour around it (so `.stat-chart`'s accent, or a tone you set), or a
   * tone: accent, success, warning, danger, neutral.
   */
  tone?: "current" | "accent" | "success" | "warning" | "danger" | "neutral";
  /** A dot on the last value (default true for line and area). */
  showLast?: boolean;
  /** Small marks at the lowest and highest values. */
  showMinMax?: boolean;
  /** Keep 0 in range (default: true for bars, false for lines: a sparkline shows the shape). */
  zero?: boolean;
  /** Fixed ends of the value range. */
  domain?: [number, number];
  curve?: "linear" | "monotone" | "step";
  /**
   * The accessible name ("주간 방문자"): the sparkline becomes an image named by it and a summary of its lowest,
   * highest and last values. Without it, the sparkline is decoration and hidden from assistive technology (the numbers
   * beside it carry the meaning).
   */
  label?: string;
  unit?: ChartUnit;
  formatValue?: (value: number) => string;
  locale?: string;
}

/**
 * A small trend line (or area, or bars) with no axes: for a stat tile, a table cell or a list row. It fills its
 * parent's width by default and draws in the current text colour, so `Stat.Chart` (which sets the accent colour)
 * takes it as it is. The last value gets a dot; `showMinMax` marks the extremes. Named with `label`, it reads as an
 * image with a short summary; without, it is hidden from assistive technology.
 */
export function Sparkline({
  data, variant = "line", width: widthProp, height = 32, tone = "current", showLast, showMinMax = false, zero, domain, curve = "linear",
  label, unit, formatValue, locale: localeProp, className, style, ref, ...rest
}: SparklineProps) {
  const m = useMessages(chartMessages);
  const locale = useIntlLocale(localeProp);
  const el = useRef<SVGSVGElement>(null);
  const merged = useMergedRefs(el, ref);
  const [measured, setMeasured] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    const node = el.current;
    if (widthProp || !node || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const w = Math.round(node.getBoundingClientRect().width);
      if (w > 0) setMeasured(w);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(node);
    return () => ro.disconnect();
  }, [widthProp]);
  const width = widthProp ?? measured ?? 120;
  // Morph on new data only: the first measurement and a resize redraw in place.
  const drawnSize = useRef(`${width}x${height}`);
  const animate = drawnSize.current === `${width}x${height}`;
  useIsoLayoutEffect(() => { drawnSize.current = `${width}x${height}`; });

  const values = data.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
  const nums = values.filter((v): v is number => v != null);
  const bar = variant === "bar";
  let lo = nums.length ? Math.min(...nums) : 0, hi = nums.length ? Math.max(...nums) : 1;
  if (zero ?? bar) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (domain) [lo, hi] = domain;
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = bar ? 0 : 3; // room for the dot and the line's width
  const y = scaleLinear([lo, hi], [height - pad, pad]);
  const n = values.length;
  const slot = n ? width / n : width;
  const x = bar ? (i: number) => i * slot : scaleLinear([0, Math.max(1, n - 1)], [pad, width - pad]);
  const pts = values.map((v, i): [number, number] | null => (v == null ? null : [x(i), y(v)]));
  const line = bar ? "" : linePath(pts, curve);
  let area = "";
  if (variant === "area") {
    const base = y(Math.max(lo, Math.min(0, hi)));
    let run: [number, number][] = [];
    const close = () => {
      if (run.length > 1) area += `${linePath(run, curve)}L${run.at(-1)![0]},${base}L${run[0]![0]},${base}Z`;
      run = [];
    };
    for (const p of pts) (p ? run.push(p) : close());
    close();
  }
  const bars = bar
    ? values.map((v, i) => {
      if (v == null) return null;
      const w = Math.max(1, Math.min(8, slot * 0.7));
      return barPath(i * slot + (slot - w) / 2, w, y(Math.max(lo, Math.min(0, hi))), y(v), 1.5);
    })
    : [];

  let lastIdx = -1;
  for (let i = n - 1; i >= 0; i--) if (values[i] != null) { lastIdx = i; break; }
  const minIdx = nums.length ? values.indexOf(Math.min(...nums)) : -1;
  const maxIdx = nums.length ? values.indexOf(Math.max(...nums)) : -1;
  const dotLast = (showLast ?? !bar) && lastIdx >= 0 && !bar;

  const fmt = (v: number) => (formatValue ? formatValue(v) : formatUnit(v, unit, { locale }));
  const summary = nums.length ? m.sparkline({ min: fmt(Math.min(...nums)), max: fmt(Math.max(...nums)), last: fmt(values[lastIdx]!) }) : m.empty;
  const a11y = label
    ? { role: "img" as const, "aria-label": `${label}: ${summary}` }
    : { "aria-hidden": true as const, focusable: "false" as const };

  return (
    <svg
      ref={merged}
      className={cx("sparkline", className)}
      data-variant={variant}
      data-tone={tone === "current" ? undefined : tone}
      width={widthProp ?? "100%"}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ ...style } as CSSProperties}
      {...a11y}
      {...rest}
    >
      {variant === "area" && <ChartPath className="sparkline-area" d={area} animate={animate} />}
      {!bar && <ChartPath className="sparkline-line" d={line} animate={animate} />}
      {bars.map((d, i) => d && <ChartPath key={i} className="sparkline-bar" data-last={i === lastIdx ? "" : undefined} d={d} animate={animate} />)}
      {showMinMax && minIdx >= 0 && maxIdx >= 0 && !bar && (
        <>
          <circle className="sparkline-extreme" cx={pts[minIdx]![0]} cy={pts[minIdx]![1]} r={2} />
          <circle className="sparkline-extreme" cx={pts[maxIdx]![0]} cy={pts[maxIdx]![1]} r={2} />
        </>
      )}
      {dotLast && <circle className="sparkline-dot" cx={pts[lastIdx]![0]} cy={pts[lastIdx]![1]} r={2.5} />}
    </svg>
  );
}
