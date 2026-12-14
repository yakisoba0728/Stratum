import { useMemo, type CSSProperties, type ReactNode } from "react";
import { useMessages } from "../locale/LocaleProvider.js";
import { ChartBase, useChart, type ChartBaseProps, type ChartSeries } from "./ChartBase.js";
import { ChartPath, arcPath } from "./paths.js";
import { chartMessages } from "./messages.js";

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  /** A palette slot (1–8) or any CSS colour. Default: the slice's place. */
  color?: number | string;
}

export interface DonutChartProps
  extends Omit<ChartBaseProps, "data" | "series" | "x" | "y" | "children" | "navigation" | "axes" | "stacked" | "orientation" | "thresholds" | "annotations" | "onRangeSelect" | "xInterval" | "syncId" | "crosshair" | "height"> {
  /** The parts of the whole, in order (clockwise from the top). Up to eight read well; fold the rest into "Other". */
  data: DonutSlice[];
  /** donut (default): a ring with the total in the middle. pie: a full disc. */
  variant?: "donut" | "pie";
  /** Height (and the ring's diameter) in px (default 200). */
  size?: number;
  /** What the middle of a donut says: the total (default), your own node, or nothing (false). */
  total?: ReactNode | false;
  /** The word under the total (default "합계" / "Total"). */
  totalLabel?: ReactNode;
}

function DonutMarks({ variant, total, totalLabel }: { variant: "donut" | "pie"; total: ReactNode | false | undefined; totalLabel: ReactNode }) {
  const c = useChart();
  const { width, height, visible, active } = c;
  const cx = width / 2, cy = height / 2;
  const r = Math.max(8, Math.min(width, height) / 2 - 4);
  const inner = variant === "pie" ? 0 : r * 0.64;
  const values = visible.map((s) => Math.max(0, c.value(0, s.key) ?? 0));
  const sum = values.reduce((a, b) => a + b, 0);
  const arcs = useMemo(() => {
    let a = 0;
    return visible.map((s, i) => {
      const span = sum > 0 ? (values[i]! / sum) * Math.PI * 2 : 0;
      const d = arcPath(cx, cy, r, inner, a, a + span);
      a += span;
      return { s, d, empty: span === 0 };
    });
  }, [visible, values.join(","), sum, cx, cy, r, inner]);
  const focus = active?.series ?? null;
  return (
    <>
      {arcs.map(({ s, d, empty }) => !empty && (
        <ChartPath
          key={s.key}
          className="chart-arc"
          data-series={s.key}
          data-hit=""
          data-slot={s.slot || undefined}
          data-dim={(focus && focus !== s.key) ? "" : undefined}
          d={d}
          animate={c.animate}
          style={{ "--series": s.colorValue } as CSSProperties}
        />
      ))}
      {variant === "donut" && total !== false && (
        <g>
          <text className="chart-donut-total" x={cx} y={cy} dy={totalLabel ? "-0.1em" : "0.35em"} textAnchor="middle">{total ?? c.format(sum)}</text>
          {totalLabel && <text className="chart-donut-caption" x={cx} y={cy} dy="1.6em" textAnchor="middle">{totalLabel}</text>}
        </g>
      )}
    </>
  );
}

/**
 * Parts of a whole on ChartBase: a ring with the total in the middle, or a pie. The legend hides slices (the rest
 * close the gap), hovering or the arrow keys pick one and the tooltip gives its value and share, and the table view
 * lists every part with its share. Keep it to a handful of parts: past eight, fold the smallest into "Other".
 */
export function DonutChart({ data, variant = "donut", size = 200, total, totalLabel, legend = true, ...rest }: DonutChartProps) {
  const m = useMessages(chartMessages);
  const series: ChartSeries[] = useMemo(() => data.map((d) => ({ key: d.key, label: d.label, color: d.color })), [data]);
  const row = useMemo(() => [Object.fromEntries([["__part", ""], ...data.map((d) => [d.key, d.value])])], [data]);
  return (
    <ChartBase
      {...rest}
      data={row}
      series={series}
      x={{ key: "__part", type: "band", hide: true }}
      axes={false}
      navigation="series"
      legend={legend}
      height={size}
    >
      <DonutMarks variant={variant} total={total} totalLabel={totalLabel ?? (total === undefined ? m.total : null)} />
    </ChartBase>
  );
}
