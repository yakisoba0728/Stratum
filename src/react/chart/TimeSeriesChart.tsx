import { useMemo, type CSSProperties } from "react";
import { ChartBase, useChart, type ChartBaseProps, type ChartDatum, type ChartXAxis } from "./ChartBase.js";
import { ChartPath, linePath, segment, stepBack } from "./paths.js";
import { downsampleIndices } from "./downsample.js";
import type { LinearScale } from "./scale.js";

export interface TimeSeriesChartProps<T extends object = ChartDatum>
  extends Omit<ChartBaseProps<T>, "x" | "stacked" | "onRangeSelect" | "children" | "navigation" | "axes" | "xInterval" | "orientation"> {
  /** The time field (a key, or the full axis: key, domain, utc, hour12, format). Default "time". */
  x?: string | ChartXAxis;
  /** line (default), area (a wash under each line) or stacked (areas piled up: parts of a total). */
  variant?: "line" | "area" | "stacked";
  /** How points join: straight (default), monotone (smooth without overshoot) or step (a value holds until the next). */
  curve?: "linear" | "monotone" | "step";
  /** A dot on every point: true, false, or "auto" (default: only when there are few enough to tell apart). */
  points?: boolean | "auto";
  /** Drag across the plot (or Shift+arrows, Enter) to pick a time range: zoom with it, or hand it to a range picker. */
  onRangeSelect?: (range: { start: Date; end: Date }) => void;
}

/** The marks of a time series: areas, then lines, then dots and the crosshair's markers. */
function TimeSeriesMarks({ variant, curve, points }: { variant: "line" | "area" | "stacked"; curve: "linear" | "monotone" | "step"; points: boolean | "auto" }) {
  const c = useChart();
  const { plot, visible, stack, data, xValues, active } = c;
  const vs = c.valueScale;
  const cs = c.categoryScale as LinearScale;
  const visibleKeys = visible.map((s) => s.key).join("\u0000");
  const drawn = useMemo(() => {
    const xs = xValues as number[];
    const cols = visible.map((s) => data.map((_, i) => c.value(i, s.key)));
    const idx = downsampleIndices(xs, cols, Math.max(1, Math.round(plot.width)));
    const baseY = vs(Math.max(vs.domain[0], Math.min(0, vs.domain[1])));
    return visible.map((s) => {
      const range = stack?.get(s.key);
      const top = idx.map((i): [number, number] | null => {
        const v = range ? range[i]?.[1] : c.value(i, s.key);
        return v == null ? null : [cs(xs[i]!), vs(v)];
      });
      let area: string | null = null;
      if (variant !== "line") {
        // Each unbroken run closes down to its baseline: zero, or the layer under it when stacked.
        let d = "";
        let run: number[] = [];
        const close = () => {
          if (run.length) {
            const upper = run.map((i): [number, number] => [cs(xs[i]!), vs(range ? range[i]![1] : c.value(i, s.key)!)]);
            const lower = run.map((i): [number, number] => [cs(xs[i]!), range ? vs(range[i]![0]) : baseY]).reverse();
            const up = segment(upper, curve);
            const down = curve === "step" ? stepBack(lower) : segment(lower, curve).replace(/^M/, "L");
            d += `${up}${down}Z`;
          }
          run = [];
        };
        for (const i of idx) {
          const v = range ? range[i] : c.value(i, s.key);
          if (v == null) close();
          else run.push(i);
        }
        close();
        area = d;
      }
      return { key: s.key, line: linePath(top, curve), area, dots: top };
    });
    // vs and cs are rebuilt each render; their domains and ranges are what matter.
  }, [data, xValues, visibleKeys, stack, variant, curve, plot.width, plot.height, plot.left, plot.top, vs.domain[0], vs.domain[1], cs.domain[0], cs.domain[1]]);

  const showPoints = points === true || (points === "auto" && data.length <= Math.max(2, plot.width / 24));
  const focus = active?.series ?? null;
  return (
    <>
      {variant !== "line" && drawn.map((d, i) => {
        const s = visible[i]!;
        return <ChartPath key={`a-${d.key}`} className="chart-area" data-series={s.key} data-stacked={variant === "stacked" ? "" : undefined} data-dim={(focus && focus !== s.key) ? "" : undefined} d={d.area ?? ""} animate={c.animate} style={{ "--series": s.colorValue } as CSSProperties} />;
      })}
      {drawn.map((d, i) => {
        const s = visible[i]!;
        return <ChartPath key={`l-${d.key}`} className="chart-line" data-series={s.key} data-slot={s.slot || undefined} data-dim={(focus && focus !== s.key) ? "" : undefined} d={d.line} animate={c.animate} style={{ "--series": s.colorValue } as CSSProperties} />;
      })}
      {showPoints && drawn.map((d, i) => {
        const s = visible[i]!;
        return (
          <g key={`p-${d.key}`} data-series={s.key} data-dim={(focus && focus !== s.key) ? "" : undefined} style={{ "--series": s.colorValue } as CSSProperties}>
            {d.dots.map((p, j) => p && <circle key={j} className="chart-dot" cx={p[0]} cy={p[1]} r={3} />)}
          </g>
        );
      })}
      {active && visible.map((s) => {
        const range = stack?.get(s.key);
        const v = range ? range[active.index]?.[1] : c.value(active.index, s.key);
        if (v == null) return null;
        const [px, py] = c.point(active.index, v);
        return <circle key={`m-${s.key}`} className="chart-dot" data-active data-series={s.key} cx={px} cy={py} r={focus === s.key ? 5 : 4} style={{ "--series": s.colorValue } as CSSProperties} />;
      })}
    </>
  );
}

/**
 * Values over time: lines, washed areas or stacked areas on ChartBase, with a time axis whose ticks fall on minute,
 * hour and day boundaries in the locale. A null (or missing) value breaks the line. Thousands of points draw as a few
 * per pixel (first, last, lowest and highest of each column), so peaks survive; the tooltip and table still read
 * every point. Thresholds draw limit lines (and tint past them), annotations mark deploys and incidents, and dragging
 * across the plot calls `onRangeSelect` with the times.
 */
export function TimeSeriesChart<T extends object = ChartDatum>({ x = "time", variant = "line", curve = "linear", points = "auto", onRangeSelect, ...rest }: TimeSeriesChartProps<T>) {
  const axis: ChartXAxis = typeof x === "string" ? { key: x, type: "time" } : { type: "time", ...x };
  return (
    <ChartBase<T>
      {...rest}
      x={axis}
      stacked={variant === "stacked"}
      onRangeSelect={onRangeSelect && (({ start, end }) => onRangeSelect({ start: new Date(start), end: new Date(end) }))}
    >
      <TimeSeriesMarks variant={variant} curve={curve} points={points} />
    </ChartBase>
  );
}
