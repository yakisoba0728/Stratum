import { useMemo, type CSSProperties } from "react";
import { ChartBase, useChart, type ChartBaseProps, type ChartDatum, type ChartXAxis } from "./ChartBase.js";
import { ChartPath, barPath } from "./paths.js";

export interface BarChartProps<T extends object = ChartDatum>
  extends Omit<ChartBaseProps<T>, "x" | "children" | "navigation" | "axes" | "xInterval" | "onRangeSelect"> {
  /** The category field (a key: categories in a band), or the full axis. `type: "time"` puts bars on time intervals. */
  x: string | ChartXAxis;
  /** Bars pile up per category (parts of a total) instead of standing side by side. */
  stacked?: boolean;
  /** On a time axis: how long each bar's interval is, in ms. Default: the smallest gap between the data's times. */
  interval?: number;
  /** The thickest a bar gets, in px (default 24: bars never fill their slot). */
  maxBarSize?: number;
}

function BarMarks({ stacked, maxBarSize }: { stacked: boolean; maxBarSize: number }) {
  const c = useChart();
  const { visible, stack, data, active, horizontal, slot, valueScale: vs } = c;
  const visibleKeys = visible.map((s) => s.key).join("\u0000");
  const bars = useMemo(() => {
    const out: { key: string; i: number; d: string; series: (typeof visible)[number] }[] = [];
    const zero = vs(Math.max(vs.domain[0], Math.min(0, vs.domain[1])));
    // A time interval's slot has no padding of its own: leave a fifth of it as air.
    const inner = c.xType === "band" ? slot : slot * 0.8;
    const lead = (slot - inner) / 2;
    for (let i = 0; i < data.length; i++) {
      const start = c.pos(i) + lead;
      if (stacked) {
        const w = Math.min(maxBarSize, inner);
        const x0 = start + (inner - w) / 2;
        // The outermost piece on each side of zero gets the rounded end.
        let lastPos = -1, lastNeg = -1;
        visible.forEach((s, j) => {
          const r = stack?.get(s.key)?.[i];
          if (r && r[1] > r[0]) lastPos = j;
          if (r && r[1] < r[0]) lastNeg = j;
        });
        visible.forEach((s, j) => {
          const r = stack?.get(s.key)?.[i];
          if (!r) return;
          const b = vs(r[0]), e = vs(r[1]);
          const sign = Math.sign(e - b) || 1;
          // A 2px surface gap below every piece that doesn't sit on the baseline.
          const b2 = r[0] === 0 ? b : b + sign * 2;
          const e2 = Math.abs(e - b) <= 2 && r[0] !== 0 ? b2 : e;
          out.push({ key: s.key, i, series: s, d: barPath(x0, w, b2, e2, j === lastPos || j === lastNeg ? 4 : 0, horizontal) });
        });
      } else {
        const n = Math.max(1, visible.length);
        const gap = n > 1 ? 2 : 0;
        const w = Math.max(1, Math.min(maxBarSize, (inner - gap * (n - 1)) / n));
        const group = w * n + gap * (n - 1);
        const x0 = start + (inner - group) / 2;
        visible.forEach((s, j) => {
          const v = c.value(i, s.key);
          if (v == null) return;
          out.push({ key: s.key, i, series: s, d: barPath(x0 + j * (w + gap), w, zero, vs(v), 4, horizontal) });
        });
      }
    }
    return out;
  }, [data, visibleKeys, stack, stacked, maxBarSize, slot, horizontal, c.plot.width, c.plot.height, c.plot.left, c.plot.top, vs.domain[0], vs.domain[1], c.xValues]);

  const focus = active?.series ?? null;
  return (
    <>
      {bars.map((b) => (
        <ChartPath
          key={`${b.key}-${b.i}`}
          className="chart-bar"
          data-series={b.key}
          data-hit=""
          data-slot={b.series.slot || undefined}
          data-dim={(active && (active.index !== b.i || (focus && focus !== b.key)) && active.source !== "sync") ? "" : undefined}
          d={b.d}
          animate={c.animate}
          style={{ "--series": b.series.colorValue } as CSSProperties}
        />
      ))}
    </>
  );
}

/** The smallest gap between sorted times (the default bar interval). */
function smallestGap(values: unknown[]): number {
  const xs = values.map((v) => (v instanceof Date ? v.getTime() : typeof v === "string" ? Date.parse(v) : Number(v))).filter(Number.isFinite).sort((a, b) => a - b);
  let gap = Infinity;
  for (let i = 1; i < xs.length; i++) if (xs[i]! > xs[i - 1]!) gap = Math.min(gap, xs[i]! - xs[i - 1]!);
  return Number.isFinite(gap) ? gap : 36e5;
}

/**
 * Bars on ChartBase: side by side per category (grouped) or piled up (`stacked`), standing (vertical, default) or
 * lying (`orientation="horizontal"`: categories down the side, for long names). Categories are a band by default; on a
 * time axis (`x: { key, type: "time" }`) each bar covers its interval (`interval`, or the data's step), so hourly or
 * daily counts line up with a TimeSeriesChart above them. Bars cap at 24px and leave the rest of their slot as air; a
 * rounded end marks the value, a square base sits on zero, and stacked pieces are split by a 2px gap.
 */
export function BarChart<T extends object = ChartDatum>({ x, stacked = false, interval, maxBarSize = 24, ...rest }: BarChartProps<T>) {
  const axis: ChartXAxis = typeof x === "string" ? { key: x, type: "band" } : { type: "band", ...x };
  const step = axis.type === "band" ? undefined : interval ?? smallestGap(rest.data.map((d) => (d as Record<string, unknown>)[axis.key]));
  return (
    <ChartBase<T> {...rest} x={axis} stacked={stacked} xInterval={step} crosshair={rest.crosshair ?? true}>
      <BarMarks stacked={stacked} maxBarSize={maxBarSize} />
    </ChartBase>
  );
}
