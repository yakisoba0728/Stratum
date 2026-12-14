import {
  createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import {
  formatTimestamp, niceTicks, scaleBand, scaleLinear, stepDecimals, timeInterval, timeTicks,
  type BandScale, type LinearScale, type TimeIntervalUnit,
} from "./scale.js";
import { formatUnit, numberFormat, unitTicks, type ChartUnit } from "./units.js";
import { publishSync, subscribeSync, type SyncValue } from "./sync.js";
import { chartMessages } from "./messages.js";

// Server render runs no layout effect; this one runs only in the browser and is quiet on the server.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type ChartDatum = Record<string, unknown>;

export interface ChartSeries {
  /** The field of each datum that holds this series' values (a number, or null for no value). */
  key: string;
  /** Its name in the legend, the tooltip and the table. */
  label: string;
  /**
   * A palette slot (1–8: `--chart-1`…`--chart-8`) or any CSS colour. Default: the series' place in the list. Series
   * past the eighth take the neutral `--chart-other`: fold them into "Other" rather than inventing a ninth hue.
   */
  color?: number | string;
}

export interface ChartXAxis {
  /** The field of each datum that holds its position: a time (Date, epoch ms or ISO string), a number or a category. */
  key: string;
  /** time: calendar ticks. linear: round numbers. band: one slot per category. */
  type?: "time" | "linear" | "band";
  /** The visible range (time and linear). Default: the data's first to last. */
  domain?: [number | Date, number | Date];
  /** Its name, as the table's first column header. */
  label?: string;
  /** Writes a position for the ticks, the tooltip and the table (time: epoch ms). */
  format?: (value: number | string) => string;
  /** About how many ticks. Default: as many as fit (one per ~90px). */
  tickCount?: number;
  /** Hide the axis (ticks and labels); the data still lines up. */
  hide?: boolean;
  /** Read times in UTC instead of local time (ticks fall on UTC hours and days). */
  utc?: boolean;
  /** 12-hour clock in time labels. Default false (24-hour). */
  hour12?: boolean;
}

export interface ChartYAxis {
  /** Fixed ends; "auto" (or leaving one out) takes the data's. Default: round ends around the data. */
  domain?: [number | "auto", number | "auto"];
  /** Keep 0 in the range (default true: bars and areas need their baseline, lines read honestly from it). */
  zero?: boolean;
  /** About how many ticks. Default: as many as fit (one per ~48px). */
  tickCount?: number;
  /** Hide the value axis labels (the grid stays). */
  hide?: boolean;
}

export interface ChartThreshold {
  /** Where the line sits, in the value axis' units. */
  value: number;
  /** Its name, written at the end of the line and read in the summary ("경고", "SLO"). */
  label?: string;
  /** neutral: a baseline or target. warning and danger: limits. */
  tone?: "neutral" | "success" | "warning" | "danger";
  /** Tint the region past the line: above (for a limit not to cross) or below. */
  fill?: "above" | "below";
}

export interface ChartAnnotation {
  /** Where it starts on the x axis (a time, number or category). */
  start: number | Date | string;
  /** Where it ends; without it, a single line (a deploy at one moment). */
  end?: number | Date | string;
  /** Its name, written at the top and shown in the tooltip when the crosshair is inside it. */
  label: string;
  tone?: "neutral" | "accent" | "warning" | "danger";
}

/** The point (and series) the crosshair is on. `source` says what put it there. */
export interface ChartActive {
  index: number;
  series: string | null;
  source: "pointer" | "keyboard" | "sync";
}

export interface ChartSeriesState extends ChartSeries {
  /** The CSS colour the marks use. */
  colorValue: string;
  /** 1–8, 0 for "other" or a custom colour (forced colours use it to pick a dash pattern). */
  slot: number;
  hidden: boolean;
  /** Position among all series (stable as others hide). */
  order: number;
}

export interface ChartPlot { left: number; top: number; width: number; height: number }

/** What a chart's marks draw with: the scales, the data in plot coordinates and the crosshair. Read with `useChart()`. */
export interface ChartContextValue<T = ChartDatum> {
  data: T[];
  series: ChartSeriesState[];
  visible: ChartSeriesState[];
  /** The SVG's size in px. */
  width: number;
  height: number;
  plot: ChartPlot;
  /** Categories run down the side (horizontal bars). */
  horizontal: boolean;
  xType: "time" | "linear" | "band";
  /** Each datum's position on the category axis: epoch ms for time, a number or a category key. */
  xValues: (number | string)[];
  /** Category axis scale: value → px along the category axis (a BandScale for band axes). */
  categoryScale: LinearScale | BandScale;
  /** Value axis scale: value → px along the value axis. */
  valueScale: LinearScale;
  /** Px along the category axis where datum `i` starts (band and interval bars) or sits (points). */
  pos(i: number): number;
  /** Width of one slot along the category axis: the band, or the interval for time bars (0 for points). */
  slot: number;
  /** Datum `i`'s value for a series (null when missing or not a number). */
  value(i: number, key: string): number | null;
  /** For stacked charts: each visible series' [from, to] per datum (null where its value is). */
  stack: Map<string, ([number, number] | null)[]> | null;
  /** Px of datum i, value v: [x, y] in the SVG, whatever the orientation (the slot's middle). */
  point(i: number, v: number): [number, number];
  active: ChartActive | null;
  setActive(active: Omit<ChartActive, "source"> | null, source?: ChartActive["source"]): void;
  /** Writes a value with the chart's unit (tooltip style: the unit that suits each value). */
  format(value: number | null | undefined): string;
  /** Writes datum i's position (tooltip and table style). */
  formatX(i: number): string;
  /** A prefix for ids inside the SVG (defs, clip paths). */
  id: string;
  /** Whether changes should animate (motion allowed and the data not huge). */
  animate: boolean;
}

const ChartContext = createContext<ChartContextValue<never> | null>(null);

/** The chart a custom mark sits in (inside `ChartBase`'s children). */
export function useChart<T = ChartDatum>(): ChartContextValue<T> {
  const c = useContext(ChartContext);
  if (!c) throw new Error("useChart must be used inside ChartBase (or a chart built on it).");
  return c as unknown as ChartContextValue<T>;
}

export interface ChartBaseProps<T extends object = ChartDatum> extends Omit<ComponentProps<"div">, "children" | "onSelect"> {
  data: T[];
  series: ChartSeries[];
  x: ChartXAxis;
  y?: ChartYAxis;
  /** vertical (default): categories along the bottom, values up. horizontal: categories down the side, values across. */
  orientation?: "vertical" | "horizontal";
  /** Values pile up per datum (stacked areas and bars): the value axis covers the sums. */
  stacked?: boolean;
  /** How values are written on the axis, in the tooltip and the table: "percent", "ms", "bytes", "req/s"… */
  unit?: ChartUnit;
  /** Writes a value yourself (tooltip, table, summary); the axis still uses `unit` for round ticks. */
  formatValue?: (value: number) => string;
  /** The chart's accessible name (or give aria-label / aria-labelledby). */
  label?: string;
  /** More about the chart for assistive technology (what it shows, the takeaway). */
  description?: string;
  /** Height of the drawing in px (default 240). The width follows the container; give `width` to fix it. */
  height?: number;
  width?: number;
  /** Show the legend (default: with two or more series). Its items hide and show series. */
  legend?: boolean;
  /** The tooltip at the crosshair (default true). */
  tooltip?: boolean;
  /** The crosshair line (default true). */
  crosshair?: boolean;
  /** Charts with the same id show the crosshair at the same x together. */
  syncId?: string;
  /** Data is on its way: a "loading" note over the plot (existing marks dim). */
  loading?: boolean;
  /** Text over an empty plot. */
  emptyLabel?: ReactNode;
  /** Series hidden from view (legend). Controlled with `onHiddenSeriesChange`. */
  hiddenSeries?: string[];
  defaultHiddenSeries?: string[];
  onHiddenSeriesChange?: (hidden: string[]) => void;
  /** The "show as table" button under the chart (default true). */
  table?: boolean;
  /** Horizontal lines (baselines, targets, limits), optionally tinting the region past them. */
  thresholds?: ChartThreshold[];
  /** Spans (or moments) along the x axis: deploys, incidents, maintenance windows. */
  annotations?: ChartAnnotation[];
  /**
   * Drag across the plot (or Shift+arrows, then Enter) to pick a range of the x axis: called with its ends (epoch ms
   * on a time axis). Time and linear axes only.
   */
  onRangeSelect?: (range: { start: number; end: number }) => void;
  /** Bars on a time or linear axis span [x, x + interval) (ms on a time axis); the axis makes room for the last. */
  xInterval?: number;
  /** index (default): the arrow keys move along the data. series: they move between series (one datum: a donut). */
  navigation?: "index" | "series";
  /** Draw no axes or grid (a donut). */
  axes?: boolean;
  /** Locale of numbers and dates. Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
  /** Called as the crosshair moves (pointer, keyboard or a synced chart). */
  onActiveChange?: (active: ChartActive | null) => void;
  /** Your own tooltip body, in place of the rows of values. */
  renderTooltip?: (active: ChartActive, chart: ChartContextValue<T>) => ReactNode;
  /** The marks: elements that read `useChart()`, or a function of the chart. Drawn inside the SVG, in plot space. */
  children?: ReactNode | ((chart: ChartContextValue<T>) => ReactNode);
}

/** A datum's x as a number (time: epoch ms) or a category key. */
function readX(v: unknown, type: "time" | "linear" | "band"): number | string {
  if (type === "band") return String(v);
  if (v instanceof Date) return v.getTime();
  if (typeof v === "string" && type === "time") return Date.parse(v);
  return Number(v);
}
const readY = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Last index whose x is at or before `x` (sorted xs), or -1. */
function bisect(xs: number[], x: number) {
  let lo = 0, hi = xs.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid]! <= x) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}
/** Index of the x nearest `x` (sorted xs). */
export function nearestIndex(xs: number[], x: number): number {
  if (!xs.length) return -1;
  const i = bisect(xs, x);
  if (i < 0) return 0;
  if (i >= xs.length - 1) return xs.length - 1;
  return x - xs[i]! <= xs[i + 1]! - x ? i : i + 1;
}

/** The finest calendar unit a time series steps in (its smallest gap), for tooltip and table precision. */
function precisionOf(xs: number[]): TimeIntervalUnit {
  let gap = Infinity;
  for (let i = 1; i < xs.length; i++) gap = Math.min(gap, xs[i]! - xs[i - 1]!);
  if (!Number.isFinite(gap)) return "minute";
  return gap < 6e4 ? "second" : gap < 864e5 ? "minute" : gap < 2592e6 * 0.9 ? "day" : gap < 31536e6 * 0.9 ? "month" : "year";
}

const seriesColor = (s: ChartSeries, i: number): { colorValue: string; slot: number } => {
  if (typeof s.color === "string") return { colorValue: s.color, slot: 0 };
  const slot = s.color ?? i + 1;
  return slot >= 1 && slot <= 8 ? { colorValue: `var(--chart-${slot})`, slot } : { colorValue: "var(--chart-other)", slot: 0 };
};

/** Approximate width of a text in px at the axis size (12px): enough to lay out without measuring (same on the server). */
const textWidth = (s: string) => {
  let w = 0;
  for (const ch of s) w += /[ᄀ-ᇿ㄰-㆏가-힯぀-ヿ一-鿿]/.test(ch) ? 12 : /[0-9]/.test(ch) ? 7 : /[\s.,:]/.test(ch) ? 3.5 : 7;
  return w;
};

/**
 * The frame every chart stands on: measures its width, lays out the axes (linear, time or band, with ticks and labels
 * in the locale and the chart's unit), the grid, thresholds and annotations, and gives the marks scales through
 * `useChart()`. It also owns what every chart shares: the legend (which hides series), the tooltip and crosshair (by
 * pointer and keyboard, synced across charts with `syncId`), the "show as table" view, a summary for assistive
 * technology, and the empty and loading states. TimeSeriesChart, BarChart and DonutChart are marks on it; build your
 * own by passing marks as children.
 *
 * Keyboard: the plot is one tab stop. ←/→ (↑/↓ for horizontal bars) move along the data, Home/End to the ends,
 * PageUp/PageDown by a tenth; ↑/↓ pick a series; Esc clears. With `onRangeSelect`, Shift+←/→ marks a range and Enter
 * picks it. Each move is announced.
 */
export function ChartBase<T extends object = ChartDatum>(props: ChartBaseProps<T>) {
  const m = useMessages(chartMessages);
  const {
    data, series: seriesProp, x, y = {}, orientation = "vertical", stacked = false, unit, formatValue, label, description,
    height = 240, width: widthProp, legend, tooltip = true, crosshair = true, syncId, loading = false, emptyLabel,
    hiddenSeries: hiddenProp, defaultHiddenSeries, onHiddenSeriesChange, table = true, thresholds = [], annotations = [],
    onRangeSelect, xInterval, navigation = "index", axes = true, locale: localeProp, onActiveChange, renderTooltip, children,
    className, style, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, ...rest
  } = props;
  const locale = useIntlLocale(localeProp);
  const uid = useId().replace(/:/g, "");
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const rootRef = useMergedRefs(root, ref);

  // ——— Size ———
  const [measured, setMeasured] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    const el = frame.current;
    if (widthProp || !el || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setMeasured(w);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [widthProp]);
  const width = widthProp ?? measured ?? 600;
  const horizontal = orientation === "horizontal";
  // Marks morph when the data changes, not when the box does: the first measurement (from the 600px guess) and a
  // resize redraw in place. Otherwise a line would sweep in on load, and a resized chart would lag behind its box.
  const drawnSize = useRef(`${width}x${height}`);
  const resized = drawnSize.current !== `${width}x${height}`;
  useIsoLayoutEffect(() => { drawnSize.current = `${width}x${height}`; });

  // ——— Series ———
  const [hidden, setHidden] = useControllable<string[]>(hiddenProp, defaultHiddenSeries ?? [], onHiddenSeriesChange);
  const series: ChartSeriesState[] = useMemo(
    () => seriesProp.map((s, i) => ({ ...s, ...seriesColor(s, i), hidden: hidden.includes(s.key), order: i })),
    [seriesProp, hidden],
  );
  const visible = useMemo(() => series.filter((s) => !s.hidden), [series]);

  // ——— Data ———
  const xType = x.type ?? "time";
  const xValues = useMemo(() => data.map((d) => readX((d as Record<string, unknown>)[x.key], xType)), [data, x.key, xType]);
  const numericX = xType === "band" ? [] : (xValues as number[]);
  const valueOf = useMemo(() => {
    const cols = new Map<string, (number | null)[]>();
    for (const s of seriesProp) cols.set(s.key, data.map((d) => readY((d as Record<string, unknown>)[s.key])));
    return cols;
  }, [data, seriesProp]);
  const value = (i: number, key: string) => valueOf.get(key)?.[i] ?? null;

  const stack = useMemo(() => {
    if (!stacked) return null;
    const out = new Map<string, ([number, number] | null)[]>();
    const pos = new Array<number>(data.length).fill(0), neg = new Array<number>(data.length).fill(0);
    for (const s of visible) {
      out.set(s.key, data.map((_, i) => {
        const v = valueOf.get(s.key)?.[i];
        if (v == null) return null;
        const base = v >= 0 ? pos : neg;
        const from = base[i]!;
        base[i] = from + v;
        return [from, from + v];
      }));
    }
    return out;
  }, [stacked, visible, data, valueOf]);

  const empty = !data.length || visible.every((s) => (valueOf.get(s.key) ?? []).every((v) => v == null));

  // ——— Value domain ———
  let vMin = Infinity, vMax = -Infinity;
  if (stack) {
    for (const col of stack.values()) for (const r of col) if (r) { vMin = Math.min(vMin, r[0], r[1]); vMax = Math.max(vMax, r[0], r[1]); }
  } else {
    for (const s of visible) for (const v of valueOf.get(s.key) ?? []) if (v != null) { vMin = Math.min(vMin, v); vMax = Math.max(vMax, v); }
  }
  for (const t of thresholds) { vMin = Math.min(vMin, t.value); vMax = Math.max(vMax, t.value); }
  if (!Number.isFinite(vMin)) { vMin = 0; vMax = unit === "percent" ? 100 : unit === "ratio" ? 1 : 1; }
  if (y.zero ?? true) { vMin = Math.min(0, vMin); vMax = Math.max(0, vMax); }
  const [dMin, dMax] = y.domain ?? ["auto", "auto"];
  if (typeof dMin === "number") vMin = dMin;
  if (typeof dMax === "number") vMax = dMax;

  // ——— Layout ———
  const valueLength0 = horizontal ? width : height; // first guess for the tick count
  const vTicks = unitTicks(vMin, vMax, unit, y.tickCount ?? Math.max(2, Math.floor(valueLength0 / (horizontal ? 90 : 48))), { locale });
  const valueDomain: [number, number] = [typeof dMin === "number" ? dMin : vTicks.min, typeof dMax === "number" ? dMax : vTicks.max];
  const tickLabels = vTicks.ticks.filter((t) => t >= valueDomain[0] - 1e-9 && t <= valueDomain[1] + 1e-9).map((t) => ({ t, label: vTicks.format(t) }));

  const timeOpts = { locale, utc: x.utc, hour12: x.hour12 };
  const precision = xType === "time" ? precisionOf(numericX) : "minute";
  const formatX = (i: number): string => {
    const v = xValues[i];
    if (v === undefined) return "";
    if (x.format) return x.format(v);
    if (xType === "time") return formatTimestamp(v as number, { ...timeOpts, precision });
    if (xType === "linear") return numberFormat(locale, { maximumFractionDigits: 2 }).format(v as number);
    return String(v);
  };
  const format = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? m.noValue : formatValue ? formatValue(v) : formatUnit(v, unit, { locale }));

  const showValueAxis = axes && !y.hide;
  const showCatAxis = axes && !x.hide;
  const catLabelsForMargin = horizontal && xType === "band" ? (xValues as string[]).map((v, i) => (x.format ? x.format(v) : String(xValues[i]))) : [];
  const annotationRoom = annotations.length && !horizontal ? 18 : 0;
  const margin = axes
    ? horizontal
      ? { top: 8 + annotationRoom, right: 16, bottom: showValueAxis ? 24 : 8, left: showCatAxis ? Math.min(width * 0.4, Math.max(24, ...catLabelsForMargin.map(textWidth)) + 12) : 8 }
      : { top: 10 + annotationRoom, right: 12, bottom: showCatAxis ? 26 : 8, left: showValueAxis ? Math.max(...tickLabels.map((l) => textWidth(l.label)), 8) + 12 : 8 }
    : { top: 0, right: 0, bottom: 0, left: 0 };
  const plot: ChartPlot = {
    left: margin.left, top: margin.top,
    width: Math.max(1, width - margin.left - margin.right), height: Math.max(1, height - margin.top - margin.bottom),
  };
  const catRange: [number, number] = horizontal ? [plot.top, plot.top + plot.height] : [plot.left, plot.left + plot.width];
  const valRange: [number, number] = horizontal ? [plot.left, plot.left + plot.width] : [plot.top + plot.height, plot.top];
  const valueScale = scaleLinear(valueDomain, valRange);

  let categoryScale: LinearScale | BandScale;
  let slot = 0;
  let xDomain: [number, number] = [0, 1];
  if (xType === "band") {
    categoryScale = scaleBand(xValues as string[], catRange, 0.28);
    slot = categoryScale.bandwidth;
  } else {
    const finite = numericX.filter(Number.isFinite);
    const lo = x.domain ? +x.domain[0] : finite.length ? Math.min(...finite) : 0;
    let hi = x.domain ? +x.domain[1] : finite.length ? Math.max(...finite) : 1;
    if (xInterval && !x.domain) hi += xInterval;
    xDomain = lo === hi ? [lo - (xInterval || 1), hi + (xInterval || 1)] : [lo, hi];
    categoryScale = scaleLinear(xDomain, catRange);
    slot = xInterval ? Math.abs(categoryScale(xDomain[0] + xInterval) - categoryScale(xDomain[0])) : 0;
  }
  const pos = (i: number) => {
    const v = xValues[i]!;
    return xType === "band" ? (categoryScale as BandScale)(v as string) : (categoryScale as LinearScale)(v as number);
  };
  const point = (i: number, v: number): [number, number] => {
    const c = pos(i) + slot / 2, p = valueScale(v);
    return horizontal ? [p, c] : [c, p];
  };

  // ——— Crosshair / active ———
  const [own, setOwn] = useState<ChartActive | null>(null);
  const [synced, setSynced] = useState<ChartActive | null>(null);
  const active = own ?? synced;
  const sourceId = useRef(Symbol("chart"));
  const latest = useRef({ xValues, numericX, xType, onActiveChange, syncId });
  latest.current = { xValues, numericX, xType, onActiveChange, syncId };
  const setActive = (a: Omit<ChartActive, "source"> | null, source: ChartActive["source"] = "pointer") => {
    const next = a && a.index >= 0 && a.index < data.length ? { ...a, source } : null;
    setOwn((prev) => (prev?.index === next?.index && prev?.series === next?.series && prev?.source === next?.source ? prev : next));
    if (syncId) publishSync(syncId, next ? (xValues[next.index] as SyncValue) : null, sourceId.current);
    onActiveChange?.(next);
  };
  useEffect(() => {
    if (!syncId) return;
    return subscribeSync(syncId, (v, source) => {
      if (source === sourceId.current) return;
      const l = latest.current;
      if (v == null) return setSynced(null);
      const index = l.xType === "band" ? l.xValues.indexOf(String(v)) : typeof v === "number" ? nearestIndex(l.numericX, v) : -1;
      const next: ChartActive | null = index >= 0 ? { index, series: null, source: "sync" } : null;
      setSynced(next);
      l.onActiveChange?.(next);
    });
  }, [syncId]);

  // ——— Live announcement (keyboard only) ———
  const [live, setLive] = useState("");
  const describe = (a: Omit<ChartActive, "source">) => {
    if (navigation === "series") {
      const s = series.find((s) => s.key === a.series);
      return s ? `${s.label}: ${format(value(a.index, s.key))}` : "";
    }
    const rows = (a.series ? visible.filter((s) => s.key === a.series) : visible).map((s) => `${s.label} ${format(value(a.index, s.key))}`);
    const notes = annotationsAt(a.index).map((n) => n.label);
    return [formatX(a.index), [...rows, ...notes].join(", ")].filter(Boolean).join(": ");
  };

  // ——— Annotations ———
  const annX = (v: number | Date | string) => (xType === "band" ? String(v) : readX(v, xType));
  const annotationsAt = (i: number) => annotations.filter((a) => {
    const v = xValues[i];
    if (v === undefined) return false;
    if (xType === "band") {
      const keys = xValues as string[];
      const s = keys.indexOf(String(a.start)), e = a.end === undefined ? s : keys.indexOf(String(a.end));
      return i >= Math.min(s, e) && i <= Math.max(s, e) && s >= 0;
    }
    const s = annX(a.start) as number, e = a.end === undefined ? s : (annX(a.end) as number);
    const half = xInterval ?? 0;
    return (v as number) + half >= Math.min(s, e) && (v as number) <= Math.max(s, e);
  });

  // ——— Range selection ———
  const selectable = !!onRangeSelect && xType !== "band" && navigation === "index";
  const [selection, setSelection] = useState<{ from: number; to: number; source: "pointer" | "keyboard" } | null>(null); // domain values
  const dragFrom = useRef<{ v: number; px: number; moved: boolean } | null>(null);
  const commitSelection = (from: number, to: number) => {
    const start = Math.min(from, to), end = Math.max(from, to);
    setSelection(null);
    if (end > start) {
      onRangeSelect?.({ start, end });
      setLive(m.rangeSelected(xType === "time" ? formatTimestamp(start, { ...timeOpts, precision }) : String(start), xType === "time" ? formatTimestamp(end, { ...timeOpts, precision }) : String(end)));
    }
  };

  // ——— Pointer ———
  const local = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    const k = width / (r.width || width);
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * ((height / (r.height || height)) || 1) };
  };
  const [pointerAt, setPointerAt] = useState<{ x: number; y: number } | null>(null);
  const indexAtPx = (px: number) => {
    if (xType === "band") return (categoryScale as BandScale).indexAt(px);
    const v = (categoryScale as LinearScale).invert(px);
    if (xInterval) return Math.max(0, bisect(numericX, v));
    return nearestIndex(numericX, v);
  };
  /** The series of the mark under the pointer, when it is one marks flag as a target (`data-hit`: bars, arcs). */
  const hitSeries = (e: { target: EventTarget | null }) => (e.target instanceof Element ? e.target.closest("[data-hit]")?.getAttribute("data-series") ?? null : null);
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (empty) return;
    if (navigation === "series") {
      const hit = hitSeries(e);
      setPointerAt(hit ? local(e) : null);
      if (hit) setActive({ index: 0, series: hit }, "pointer");
      else if (own?.source === "pointer") setActive(null);
      return;
    }
    const p = local(e);
    const c = horizontal ? p.y : p.x;
    const inside = p.x >= plot.left - 4 && p.x <= plot.left + plot.width + 4 && p.y >= plot.top - 4 && p.y <= plot.top + plot.height + 4;
    const drag = dragFrom.current;
    if (drag) {
      const v = (categoryScale as LinearScale).invert(Math.max(catRange[0], Math.min(catRange[1], c)));
      if (Math.abs(c - drag.px) > 3) drag.moved = true;
      if (drag.moved) setSelection({ from: drag.v, to: v, source: "pointer" });
    }
    if (!inside) {
      if (own?.source === "pointer" && !drag) leave();
      return;
    }
    setPointerAt(p);
    setActive({ index: indexAtPx(c), series: hitSeries(e) }, "pointer");
  };
  const leave = () => {
    setPointerAt(null);
    if (own?.source !== "keyboard") setActive(null);
  };
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!selectable || e.button !== 0 || e.pointerType === "touch") return;
    const p = local(e);
    const c = horizontal ? p.y : p.x;
    if (c < catRange[0] || c > catRange[1]) return;
    dragFrom.current = { v: (categoryScale as LinearScale).invert(c), px: c, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.preventDefault(); // no text selection while dragging
  };
  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragFrom.current;
    dragFrom.current = null;
    if (!drag || !drag.moved) return setSelection(null);
    const p = local(e);
    const c = Math.max(catRange[0], Math.min(catRange[1], horizontal ? p.y : p.x));
    if (Math.abs(c - drag.px) < 4) return setSelection(null);
    commitSelection(drag.v, (categoryScale as LinearScale).invert(c));
  };

  // ——— Keyboard ———
  const onKeyDown = (e: ReactKeyboardEvent<SVGSVGElement>) => {
    if (empty) return;
    const k = e.key;
    const n = data.length;
    const cur = own ?? { index: n - 1, series: null, source: "keyboard" as const };
    const keys = visible.map((s) => s.key);
    const step = (dir: 1 | -1) => {
      if (!keys.length) return null;
      const i = keys.indexOf(cur.series ?? "");
      if (i < 0) return (dir > 0 ? keys[0] : keys.at(-1)) ?? null;
      const j = i + dir;
      // Along the data, stepping past the first or last series goes back to all of them.
      if (navigation === "index" && (j < 0 || j >= keys.length)) return null;
      return keys[(j + keys.length) % keys.length] ?? null;
    };
    const clamp = (i: number) => Math.max(0, Math.min(n - 1, i));
    let next: Omit<ChartActive, "source"> | null | undefined;
    const prevKey = horizontal ? "ArrowUp" : "ArrowLeft", nextKey = horizontal ? "ArrowDown" : "ArrowRight";
    const seriesPrev = horizontal ? "ArrowLeft" : "ArrowUp", seriesNext = horizontal ? "ArrowRight" : "ArrowDown";
    if (navigation === "series") {
      if (k === "ArrowRight" || k === "ArrowDown") next = { index: 0, series: step(1) };
      else if (k === "ArrowLeft" || k === "ArrowUp") next = { index: 0, series: step(-1) };
      else if (k === "Home") next = { index: 0, series: keys[0] ?? null };
      else if (k === "End") next = { index: 0, series: keys.at(-1) ?? null };
    } else if (selectable && e.shiftKey && (k === prevKey || k === nextKey)) {
      const i = clamp(cur.index + (k === nextKey ? 1 : -1));
      const anchor = selection?.source === "keyboard" ? selection.from : (numericX[cur.index] as number);
      setSelection({ from: anchor, to: numericX[i] as number, source: "keyboard" });
      next = { index: i, series: cur.series };
    } else if (k === "Enter" && selection?.source === "keyboard") {
      e.preventDefault();
      return commitSelection(selection.from, selection.to);
    } else if (k === prevKey || k === nextKey) next = { index: own ? clamp(cur.index + (k === nextKey ? 1 : -1)) : n - 1, series: cur.series };
    else if (k === "Home") next = { index: 0, series: cur.series };
    else if (k === "End") next = { index: n - 1, series: cur.series };
    else if (k === "PageUp" || k === "PageDown") next = { index: clamp(cur.index + (k === "PageDown" ? 1 : -1) * Math.max(1, Math.round(n / 10))), series: cur.series };
    else if (k === seriesPrev || k === seriesNext) next = { index: cur.index, series: step(k === seriesNext ? 1 : -1) };
    else if (k === "Escape") {
      if (!own && !selection) return;
      e.preventDefault();
      setSelection(null);
      setActive(null);
      setLive("");
      return;
    }
    if (next === undefined) return;
    e.preventDefault();
    if (!(e.shiftKey && selectable)) setSelection((s) => (s?.source === "keyboard" ? null : s));
    setPointerAt(null);
    setActive(next, "keyboard");
    if (next) setLive(describe(next));
  };
  const onFocus = () => {
    if (own || empty) return;
    // Start at the latest datum (the end of a time series), or the first series of a donut.
    const start = navigation === "series" ? { index: 0, series: visible[0]?.key ?? null } : { index: data.length - 1, series: null };
    setActive(start, "keyboard");
    setLive(describe(start));
  };
  const onBlur = () => {
    if (own?.source === "keyboard") setActive(null);
    setSelection((s) => (s?.source === "keyboard" ? null : s));
  };

  // ——— Table toggle ———
  const [tableOpen, setTableOpen] = useState(false);

  // ——— Ticks on the category axis ———
  const catLength = horizontal ? plot.height : plot.width;
  let catTicks: { at: number; label: string; major?: boolean }[] = [];
  if (showCatAxis && data.length) {
    if (xType === "time") {
      const interval = timeInterval(xDomain[0], xDomain[1], x.tickCount ?? Math.max(2, Math.floor(catLength / 90)));
      catTicks = timeTicks(xDomain[0], xDomain[1], { ...timeOpts, interval })
        .map((t) => ({ at: (categoryScale as LinearScale)(t.value), label: x.format ? x.format(t.value) : t.label, major: t.major }));
    } else if (xType === "linear") {
      const t = niceTicks(xDomain[0], xDomain[1], x.tickCount ?? Math.max(2, Math.floor(catLength / 80)));
      const nf = numberFormat(locale, { maximumFractionDigits: stepDecimals(t.step) });
      catTicks = t.ticks.filter((v) => v >= xDomain[0] && v <= xDomain[1]).map((v) => ({ at: (categoryScale as LinearScale)(v), label: x.format ? x.format(v) : nf.format(v) }));
    } else {
      const band = categoryScale as BandScale;
      const widest = Math.max(1, ...(xValues as string[]).map((v) => textWidth(x.format ? x.format(v) : v)));
      const every = horizontal ? Math.max(1, Math.ceil(18 / band.step)) : Math.max(1, Math.ceil((widest + 8) / band.step));
      catTicks = (xValues as string[]).flatMap((v, i) => (i % every ? [] : [{ at: band(v) + band.bandwidth / 2, label: x.format ? x.format(v) : v }]));
    }
  }

  const ctx: ChartContextValue<T> = {
    data, series, visible, width, height, plot, horizontal, xType, xValues, categoryScale, valueScale, pos, slot, value, stack, point,
    active, setActive, format, formatX, id: uid, animate: data.length <= 1500 && !resized,
  };

  // ——— Summary ———
  const summary = empty
    ? m.empty
    : navigation === "series"
    ? visible.map((s) => `${s.label} ${format(value(0, s.key))}`).join(", ")
    : m.summary({
      series: visible.map((s) => s.label),
      from: formatX(0),
      to: formatX(data.length - 1),
      count: data.length,
      thresholds: thresholds.filter((t) => t.label).map((t) => `${t.label} ${format(t.value)}`),
    });
  const summaryId = `${uid}-summary`;
  const hintId = `${uid}-hint`;

  // ——— Tooltip placement ———
  const tooltipOn = tooltip && own && own.source !== "sync" && !empty;
  let tip: { left: number; top: number; side: "start" | "end" } | null = null;
  if (tooltipOn && own) {
    const scaleX = (measured ?? width) / width;
    let ax: number, ay: number;
    if (navigation === "series") {
      // By the pointer; from the keyboard, beside the ring (to its end if there's room, else to its start).
      const roomEnd = width / 2 + height / 2 + 150 < width;
      ax = pointerAt?.x ?? (roomEnd ? width / 2 + height / 2 : width / 2 - height / 2);
      ay = pointerAt?.y ?? height / 2;
    } else {
      const c = pos(own.index) + slot / 2;
      const vals = visible.map((s) => (stack ? stack.get(s.key)?.[own.index]?.[1] : value(own.index, s.key))).filter((v): v is number => v != null);
      const peak = vals.length ? valueScale(horizontal ? Math.max(...vals) : Math.max(...vals)) : (horizontal ? plot.left : plot.top);
      ax = horizontal ? (pointerAt?.x ?? peak) : c;
      ay = horizontal ? c : (pointerAt?.y ?? Math.max(plot.top, peak));
    }
    const side = navigation === "series" && !pointerAt ? (ax > width / 2 ? "end" : "start") : ax > width * 0.62 ? "start" : "end";
    tip = { left: ax * scaleX, top: ay, side };
  }

  const crossAt = active && crosshair && navigation === "index" && !empty ? pos(active.index) + slot / 2 : null;
  const tones = { neutral: "neutral", success: "success", warning: "warning", danger: "danger", accent: "accent" } as const;
  const marks = typeof children === "function" ? children(ctx) : children;
  const legendOn = legend ?? series.length > 1;
  const legendButtons = legendOn && (
    <div className="chart-legend" role="group" aria-label={m.legend}>
      {series.map((s) => (
        <button
          key={s.key}
          type="button"
          className="chart-legend-item"
          aria-pressed={!s.hidden}
          data-slot={s.slot || undefined}
          style={{ "--series": s.colorValue } as CSSProperties}
          onClick={() => setHidden(s.hidden ? hidden.filter((k) => k !== s.key) : [...hidden, s.key])}
        >
          <span className="chart-swatch" aria-hidden />
          {s.label}
        </button>
      ))}
    </div>
  );

  const selPx = selection ? [(categoryScale as LinearScale)(selection.from), (categoryScale as LinearScale)(selection.to)].sort((a, b) => a - b) as [number, number] : null;

  return (
    <div
      ref={rootRef}
      className={cx("chart", className)}
      data-loading={loading ? "" : undefined}
      data-empty={empty ? "" : undefined}
      data-orientation={horizontal ? "horizontal" : undefined}
      aria-busy={loading || undefined}
      style={style}
      {...rest}
    >
      {legendButtons}
      <div ref={frame} className="chart-frame" style={{ height }}>
        <svg
          ref={svg}
          className="chart-svg"
          width={widthProp ?? "100%"}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          role="group"
          aria-roledescription={m.roledescription}
          aria-label={ariaLabelledby ? undefined : ariaLabel ?? label}
          aria-labelledby={ariaLabelledby}
          aria-describedby={cx(summaryId, description ? `${uid}-desc` : undefined, !empty ? hintId : undefined, ariaDescribedby) || undefined}
          tabIndex={empty ? undefined : 0}
          data-selectable={selectable ? "" : undefined}
          onPointerMove={onPointerMove}
          onPointerLeave={() => !dragFrom.current && leave()}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { dragFrom.current = null; setSelection(null); }}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          <defs>
            <clipPath id={`${uid}-clip`}>
              <rect x={plot.left - 2} y={plot.top - 4} width={plot.width + 4} height={plot.height + 6} />
            </clipPath>
          </defs>
          <g aria-hidden="true">
            {/* Annotations: spans (or lines) behind everything, their names along the top. */}
            {!empty && annotations.map((a, i) => {
              const s = annX(a.start), e = a.end === undefined ? undefined : annX(a.end);
              const at = (v: number | string) => (xType === "band" ? (categoryScale as BandScale)(v as string) + slot / 2 : (categoryScale as LinearScale)(v as number));
              let p0 = at(s), p1 = e === undefined ? p0 : at(e);
              if (xType === "band" && e !== undefined) { p0 -= slot / 2; p1 += slot / 2; }
              if (!Number.isFinite(p0) || !Number.isFinite(p1)) return null;
              [p0, p1] = [Math.max(catRange[0], Math.min(p0, p1)), Math.min(catRange[1], Math.max(p0, p1))];
              if (p1 < catRange[0] || p0 > catRange[1]) return null;
              return (
                <g key={i} className="chart-annotation" data-tone={tones[a.tone ?? "neutral"]}>
                  {p1 - p0 > 1
                    ? horizontal
                      ? <rect className="chart-annotation-band" x={plot.left} y={p0} width={plot.width} height={p1 - p0} />
                      : <rect className="chart-annotation-band" x={p0} y={plot.top} width={p1 - p0} height={plot.height} />
                    : horizontal
                      ? <line className="chart-annotation-line" x1={plot.left} x2={plot.left + plot.width} y1={p0} y2={p0} />
                      : <line className="chart-annotation-line" x1={p0} x2={p0} y1={plot.top} y2={plot.top + plot.height} />}
                  {!horizontal && (
                    <text className="chart-annotation-label" x={Math.min(p0 + 4, plot.left + plot.width - 4)} y={plot.top - 6} textAnchor={p0 + 4 > plot.left + plot.width - 60 ? "end" : "start"}>
                      {a.label}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Band highlight under the marks (bars). */}
            {active && navigation === "index" && crosshair && !empty && slot > 0 && (
              horizontal
                ? <rect className="chart-band-highlight" x={plot.left} y={pos(active.index) - (xType === "band" ? (categoryScale as BandScale).step - slot : 0) / 2} width={plot.width} height={xType === "band" ? (categoryScale as BandScale).step : slot} />
                : <rect className="chart-band-highlight" x={pos(active.index) - (xType === "band" ? (categoryScale as BandScale).step - slot : 0) / 2} y={plot.top} width={xType === "band" ? (categoryScale as BandScale).step : slot} height={plot.height} />
            )}
            {/* Grid along the value axis. */}
            {axes && !empty && tickLabels.map(({ t }) => {
              const p = valueScale(t);
              return horizontal
                ? <line key={t} className="chart-grid" data-zero={t === 0 ? "" : undefined} x1={p} x2={p} y1={plot.top} y2={plot.top + plot.height} />
                : <line key={t} className="chart-grid" data-zero={t === 0 ? "" : undefined} x1={plot.left} x2={plot.left + plot.width} y1={p} y2={p} />;
            })}
            {/* Threshold regions. */}
            {!empty && thresholds.map((t, i) => {
              if (!t.fill) return null;
              const p = valueScale(t.value);
              const [a, b] = horizontal
                ? (t.fill === "above" ? [p, plot.left + plot.width] : [plot.left, p])
                : (t.fill === "above" ? [plot.top, p] : [p, plot.top + plot.height]);
              const lo = Math.max(horizontal ? plot.left : plot.top, Math.min(a, b)), hi = Math.min(horizontal ? plot.left + plot.width : plot.top + plot.height, Math.max(a, b));
              if (hi <= lo) return null;
              return horizontal
                ? <rect key={i} className="chart-threshold-fill" data-tone={t.tone ?? "neutral"} x={lo} y={plot.top} width={hi - lo} height={plot.height} />
                : <rect key={i} className="chart-threshold-fill" data-tone={t.tone ?? "neutral"} x={plot.left} y={lo} width={plot.width} height={hi - lo} />;
            })}
          </g>
          <g className="chart-marks" clipPath={axes ? `url(#${uid}-clip)` : undefined} aria-hidden="true">
            <ChartContext value={ctx as unknown as ChartContextValue<never>}>{!empty && marks}</ChartContext>
          </g>
          <g aria-hidden="true">
            {/* Threshold lines and their names, over the marks' fills. */}
            {!empty && thresholds.map((t, i) => {
              const p = valueScale(t.value);
              if (p < (horizontal ? plot.left : plot.top) - 0.5 || p > (horizontal ? plot.left + plot.width : plot.top + plot.height) + 0.5) return null;
              const text = [t.label, format(t.value)].filter(Boolean).join(" ");
              return (
                <g key={i} className="chart-threshold" data-tone={t.tone ?? "neutral"}>
                  {horizontal
                    ? <line x1={p} x2={p} y1={plot.top} y2={plot.top + plot.height} />
                    : <line x1={plot.left} x2={plot.left + plot.width} y1={p} y2={p} />}
                  {horizontal
                    ? <text x={p - 4} y={plot.top + 10} textAnchor="end">{text}</text>
                    : <text x={plot.left + plot.width - 4} y={p - 5} textAnchor="end">{text}</text>}
                </g>
              );
            })}
            {/* Axes. */}
            {showValueAxis && !empty && tickLabels.map(({ t, label: l }) => {
              const p = valueScale(t);
              return horizontal
                ? <text key={t} className="chart-tick" x={p} y={plot.top + plot.height + 16} textAnchor={p >= plot.left + plot.width - 1 ? "end" : "middle"}>{l}</text>
                : <text key={t} className="chart-tick" x={plot.left - 8} y={p} dy="0.32em" textAnchor="end">{l}</text>;
            })}
            {axes && (
              horizontal
                ? <line className="chart-axis" x1={valueScale(Math.max(valueDomain[0], Math.min(0, valueDomain[1])))} x2={valueScale(Math.max(valueDomain[0], Math.min(0, valueDomain[1])))} y1={plot.top} y2={plot.top + plot.height} />
                : <line className="chart-axis" x1={plot.left} x2={plot.left + plot.width} y1={valueScale(Math.max(valueDomain[0], Math.min(0, valueDomain[1])))} y2={valueScale(Math.max(valueDomain[0], Math.min(0, valueDomain[1])))} />
            )}
            {catTicks.map((t, i) => (
              horizontal
                ? <text key={i} className="chart-tick" x={plot.left - 8} y={t.at} dy="0.32em" textAnchor="end">{t.label}</text>
                : <text key={i} className="chart-tick" data-major={t.major ? "" : undefined} x={t.at} y={plot.top + plot.height + 18} textAnchor={t.at < plot.left + 20 && xType !== "band" ? "start" : t.at > plot.left + plot.width - 20 && xType !== "band" ? "end" : "middle"}>{t.label}</text>
            ))}
            {/* Crosshair. */}
            {crossAt != null && slot === 0 && (
              horizontal
                ? <line className="chart-crosshair" x1={plot.left} x2={plot.left + plot.width} y1={crossAt} y2={crossAt} />
                : <line className="chart-crosshair" x1={crossAt} x2={crossAt} y1={plot.top} y2={plot.top + plot.height} />
            )}
            {/* The range being picked. */}
            {selPx && (
              horizontal
                ? <rect className="chart-selection" x={plot.left} y={selPx[0]} width={plot.width} height={Math.max(1, selPx[1] - selPx[0])} />
                : <rect className="chart-selection" x={selPx[0]} y={plot.top} width={Math.max(1, selPx[1] - selPx[0])} height={plot.height} />
            )}
          </g>
        </svg>
        {(empty || loading) && (
          <div className="chart-state" style={{ insetInlineStart: plot.left, insetBlockStart: plot.top, width: plot.width, height: plot.height } as CSSProperties} aria-hidden={!loading || undefined}>
            {loading ? m.loading : emptyLabel ?? m.empty}
          </div>
        )}
        {tip && own && (
          <div className="chart-tooltip" aria-hidden="true" data-side={tip.side} style={{ left: tip.left, top: tip.top }}>
            {renderTooltip ? renderTooltip(own, ctx) : <TooltipBody ctx={ctx} active={own} navigation={navigation} annotations={annotationsAt(own.index)} />}
          </div>
        )}
      </div>
      <p id={summaryId} className="chart-sr">{summary}</p>
      {description && <p id={`${uid}-desc`} className="chart-sr">{description}</p>}
      {!empty && <p id={hintId} className="chart-sr">{selectable ? `${m.hint} ${m.rangeHint}` : m.hint}</p>}
      <div className="chart-sr" aria-live="polite">{live}</div>
      {table && !empty && (
        <div className="chart-footer">
          <button type="button" className="chart-table-toggle" aria-expanded={tableOpen} aria-controls={tableOpen ? `${uid}-table` : undefined} onClick={() => setTableOpen((o) => !o)}>
            {tableOpen ? m.hideTable : m.showTable}
          </button>
        </div>
      )}
      {table && tableOpen && !empty && <ChartTable ctx={ctx} id={`${uid}-table`} caption={label ?? ariaLabel} xLabel={x.label ?? m.x} navigation={navigation} />}
    </div>
  );
}

function TooltipBody<T>({ ctx, active, navigation, annotations }: { ctx: ChartContextValue<T>; active: ChartActive; navigation: "index" | "series"; annotations: ChartAnnotation[] }) {
  if (navigation === "series") {
    const s = ctx.series.find((s) => s.key === active.series);
    if (!s) return null;
    const v = ctx.value(active.index, s.key);
    const total = ctx.visible.reduce((sum, t) => sum + Math.max(0, ctx.value(active.index, t.key) ?? 0), 0);
    return (
      <>
        <div className="chart-tooltip-row" data-active style={{ "--series": s.colorValue } as CSSProperties} data-slot={s.slot || undefined}>
          <span className="chart-swatch" />
          <span className="chart-tooltip-label">{s.label}</span>
          <span className="chart-tooltip-value">{ctx.format(v)}</span>
        </div>
        {v != null && total > 0 && <div className="chart-tooltip-note">{share(Math.max(0, v) / total)}</div>}
      </>
    );
  }
  return (
    <>
      <div className="chart-tooltip-title">{ctx.formatX(active.index)}</div>
      {ctx.visible.map((s) => (
        <div key={s.key} className="chart-tooltip-row" data-active={active.series === s.key ? "" : undefined} style={{ "--series": s.colorValue } as CSSProperties} data-slot={s.slot || undefined}>
          <span className="chart-swatch" />
          <span className="chart-tooltip-label">{s.label}</span>
          <span className="chart-tooltip-value">{ctx.format(ctx.value(active.index, s.key))}</span>
        </div>
      ))}
      {annotations.map((a, i) => (
        <div key={i} className="chart-tooltip-note" data-tone={a.tone ?? "neutral"}>{a.label}</div>
      ))}
    </>
  );
}
const share = (r: number) => `${Math.round(r * 1000) / 10}%`;

function ChartTable<T>({ ctx, id, caption, xLabel, navigation }: { ctx: ChartContextValue<T>; id: string; caption?: string; xLabel: string; navigation: "index" | "series" }) {
  const m = useMessages(chartMessages);
  // One datum (a donut): the series are the rows, with each one's share.
  if (navigation === "series" || ctx.data.length === 1) {
    const total = ctx.series.reduce((s, t) => s + Math.max(0, ctx.value(0, t.key) ?? 0), 0);
    return (
      <div className="chart-table-wrap" id={id}>
        <table className="chart-table">
          {caption && <caption>{caption}</caption>}
          <thead><tr><th scope="col">{m.series}</th><th scope="col">{m.value}</th><th scope="col">{m.share}</th></tr></thead>
          <tbody>
            {ctx.series.map((s) => {
              const v = ctx.value(0, s.key);
              return <tr key={s.key}><th scope="row">{s.label}</th><td>{ctx.format(v)}</td><td>{v != null && total > 0 ? share(Math.max(0, v) / total) : m.noValue}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div className="chart-table-wrap" id={id}>
      <table className="chart-table">
        {caption && <caption>{caption}</caption>}
        <thead><tr><th scope="col">{xLabel}</th>{ctx.series.map((s) => <th key={s.key} scope="col">{s.label}</th>)}</tr></thead>
        <tbody>
          {ctx.data.map((_, i) => (
            <tr key={i}><th scope="row">{ctx.formatX(i)}</th>{ctx.series.map((s) => <td key={s.key}>{ctx.format(ctx.value(i, s.key))}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
