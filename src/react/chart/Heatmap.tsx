import {
  memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent,
} from "react";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { formatTimestamp, timeInterval, timeTicks, type TimeIntervalUnit } from "./scale.js";
import { formatUnit, unitTicks, type ChartUnit } from "./units.js";
import { chartMessages } from "./messages.js";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface HeatmapRow {
  key: string;
  label: string;
}

export interface HeatmapCell {
  rowIndex: number;
  columnIndex: number;
  row: HeatmapRow;
  /** The column's position: epoch ms on a time axis, else its key. */
  column: number | string;
  value: number | null;
}

export interface HeatmapProps extends Omit<ComponentProps<"div">, "children"> {
  /** The rows (hosts, services…): keys with labels, or plain strings used as both. */
  rows: (string | HeatmapRow)[];
  /** The columns: times (Date, epoch ms or ISO string) or category keys. */
  columns: (number | Date | string)[];
  /** time: labels on calendar boundaries (default when the columns are dates or numbers). band: each column's own name. */
  columnType?: "time" | "band";
  /** `values[row][column]`; null or missing shows as "no value" (hatched). */
  values: (number | null | undefined)[][];
  /** The colour scale's ends. Default: 0–100 for percent, else the data's lowest to highest. */
  domain?: [number, number];
  unit?: ChartUnit;
  formatValue?: (value: number) => string;
  /** Writes a column's position (time: epoch ms). */
  formatColumn?: (column: number | string) => string;
  /** The grid's accessible name (or aria-label / aria-labelledby). */
  label?: string;
  description?: string;
  /** Height of a row in px (default 24). */
  cellHeight?: number;
  /** The narrowest a column gets before the grid scrolls sideways (default 8). */
  minCellWidth?: number;
  /** Past this height the grid scrolls; the column labels stay at the top and the row labels at the side. */
  maxHeight?: number;
  /** The colour legend under the grid (default true). */
  legend?: boolean;
  utc?: boolean;
  hour12?: boolean;
  locale?: string;
  /** A cell was clicked or Enter was pressed on it. */
  onCellClick?: (cell: HeatmapCell) => void;
  /** The focused (or hovered) cell changed. */
  onActiveCellChange?: (cell: HeatmapCell | null) => void;
}

const textWidth = (s: string) => {
  let w = 0;
  for (const ch of s) w += /[ᄀ-ᇿ㄰-㆏가-힯一-鿿]/.test(ch) ? 12 : 7;
  return w;
};

interface CellsProps { values: (number | null | undefined)[][]; rows: number; cols: number; cw: number; ch: number; lo: number; hi: number; hatch: string }
/** Every cell, as one memoised SVG: it redraws only when the data, the size or the scale changes. */
const Cells = memo(function Cells({ values, rows, cols, cw, ch, lo, hi, hatch }: CellsProps) {
  const gap = cw >= 6 ? 1 : 0;
  const span = hi - lo || 1;
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = values[r]?.[c];
      const ok = typeof v === "number" && Number.isFinite(v);
      const t = ok ? Math.max(0, Math.min(1, (v - lo) / span)) : 0;
      out.push(
        <rect
          key={r * cols + c}
          className={ok ? "heatmap-cell" : "heatmap-cell heatmap-cell-missing"}
          x={c * cw}
          y={r * ch}
          width={Math.max(0.5, cw - gap)}
          height={ch - 1}
          fill={ok ? undefined : `url(#${hatch})`}
          style={ok ? ({ "--t": t.toFixed(3) } as CSSProperties) : undefined}
        />,
      );
    }
  }
  return <>{out}</>;
});

/**
 * A grid of values coloured by size: rows (hosts, services) by columns (time buckets), for spotting where and when a
 * resource ran hot. The colour runs along one hue from the surface (low) to a deep accent (high), the same in both
 * themes, with a legend under it; a missing value is hatched, not coloured. The column labels stay at the top and the
 * row labels at the side as the grid scrolls.
 *
 * It is a grid (WAI-ARIA grid pattern) with one tab stop: the arrow keys move between cells, Home/End to a row's ends,
 * Ctrl+Home/End to the corners, PageUp/PageDown five rows; each cell reads its row, column and value. Only the cell in
 * focus is in the DOM (with `aria-rowindex`/`aria-colindex` against the full counts), so a grid of thousands of cells
 * stays light; the cells themselves are one SVG.
 */
export function Heatmap({
  rows: rowsProp, columns, columnType, values, domain, unit, formatValue, formatColumn, label, description, cellHeight = 24,
  minCellWidth = 8, maxHeight, legend = true, utc, hour12, locale: localeProp, onCellClick, onActiveCellChange,
  className, style, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, ...rest
}: HeatmapProps) {
  const m = useMessages(chartMessages);
  const locale = useIntlLocale(localeProp);
  const uid = useId().replace(/:/g, "");
  const rows = useMemo(() => rowsProp.map((r) => (typeof r === "string" ? { key: r, label: r } : r)), [rowsProp]);
  const type = columnType ?? (columns.length && typeof columns[0] !== "string" ? "time" : "band");
  const cols = useMemo(
    () => columns.map((c) => (type === "band" ? String(c) : c instanceof Date ? c.getTime() : typeof c === "string" ? Date.parse(c) : c)),
    [columns, type],
  );
  const nR = rows.length, nC = cols.length;

  // ——— Scale ———
  let lo = Infinity, hi = -Infinity;
  for (const row of values) for (const v of row) if (typeof v === "number" && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
  if (unit === "percent" && !domain) { lo = Math.min(0, lo); hi = Math.max(100, hi); }
  if (domain) [lo, hi] = domain;
  const ticks = unitTicks(lo, hi, unit, 4, { locale });
  if (!domain && unit !== "percent") { lo = ticks.min; hi = ticks.max; }

  const fmt = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? m.noValue : formatValue ? formatValue(v) : formatUnit(v, unit, { locale }));
  const precision: TimeIntervalUnit = useMemo(() => {
    if (type === "band") return "minute";
    let gap = Infinity;
    for (let i = 1; i < cols.length; i++) gap = Math.min(gap, (cols[i] as number) - (cols[i - 1] as number));
    return gap < 6e4 ? "second" : gap < 864e5 ? "minute" : "day";
  }, [cols, type]);
  const colLabel = (c: number) => {
    const v = cols[c];
    if (v === undefined) return "";
    if (formatColumn) return formatColumn(v);
    return type === "time" ? formatTimestamp(v as number, { locale, utc, hour12, precision }) : String(v);
  };

  // ——— Size ———
  const scroll = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    const el = scroll.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const read = () => el.clientWidth > 0 && setMeasured(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const width = measured ?? 600;
  const rowHead = Math.min(Math.round(width * 0.4), Math.max(40, ...rows.map((r) => textWidth(r.label))) + 16);
  const cw = Math.max(minCellWidth, Math.floor(((width - rowHead) / Math.max(1, nC)) * 2) / 2);
  const ch = cellHeight;
  const W = cw * nC, H = ch * nR;
  const headH = 24;

  // Column labels: calendar ticks (time) or every column that has room (band).
  const colTicks = useMemo(() => {
    if (!nC) return [];
    if (type === "time") {
      const xs = cols as number[];
      const interval = timeInterval(xs[0]!, xs[nC - 1]!, Math.max(2, Math.floor(W / 90)));
      return timeTicks(xs[0]!, xs[nC - 1]!, { locale, utc, hour12, interval }).map((t) => {
        // The column that tick falls in (the last one starting at or before it).
        let c = 0;
        while (c + 1 < nC && xs[c + 1]! <= t.value) c++;
        return { c, label: formatColumn ? formatColumn(t.value) : t.label, major: t.major };
      });
    }
    const widest = Math.max(...(cols as string[]).map((c) => textWidth(formatColumn ? formatColumn(c) : c)));
    const every = Math.max(1, Math.ceil((widest + 8) / cw));
    return (cols as string[]).flatMap((c, i) => (i % every ? [] : [{ c: i, label: formatColumn ? formatColumn(c) : c, major: false }]));
  }, [cols, nC, type, W, cw, locale, utc, hour12, formatColumn]);

  // ——— Active cell ———
  const [active, setActiveState] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [shown, setShown] = useState<{ r: number; c: number; by: "pointer" | "keyboard" } | null>(null); // tooltip
  const cellEl = useRef<HTMLDivElement>(null);
  const focusAfter = useRef(false);
  const cellAt = (r: number, c: number): HeatmapCell => ({ rowIndex: r, columnIndex: c, row: rows[r]!, column: cols[c]!, value: (() => { const v = values[r]?.[c]; return typeof v === "number" && Number.isFinite(v) ? v : null; })() });
  const move = (r: number, c: number) => {
    const next = { r: Math.max(0, Math.min(nR - 1, r)), c: Math.max(0, Math.min(nC - 1, c)) };
    focusAfter.current = true;
    setActiveState(next);
    setShown({ ...next, by: "keyboard" });
    onActiveCellChange?.(cellAt(next.r, next.c));
  };
  // A new cell element for each position (keyed), focused after it renders, so assistive technology reads the move.
  useIsoLayoutEffect(() => {
    if (!focusAfter.current) return;
    focusAfter.current = false;
    cellEl.current?.focus({ preventScroll: true });
    cellEl.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active.r, active.c]);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const { r, c } = active;
    const k = e.key;
    const ctrl = e.ctrlKey || e.metaKey;
    let next: [number, number] | null = null;
    if (k === "ArrowRight") next = [r, c + (getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1)];
    else if (k === "ArrowLeft") next = [r, c + (getComputedStyle(e.currentTarget).direction === "rtl" ? 1 : -1)];
    else if (k === "ArrowDown") next = [r + 1, c];
    else if (k === "ArrowUp") next = [r - 1, c];
    else if (k === "Home") next = ctrl ? [0, 0] : [r, 0];
    else if (k === "End") next = ctrl ? [nR - 1, nC - 1] : [r, nC - 1];
    else if (k === "PageDown") next = [r + 5, c];
    else if (k === "PageUp") next = [r - 5, c];
    else if (k === "Enter" || k === " ") {
      e.preventDefault();
      onCellClick?.(cellAt(r, c));
      return;
    } else if (k === "Escape" && shown) {
      e.preventDefault();
      setShown(null);
      return;
    }
    if (!next) return;
    e.preventDefault();
    move(next[0], next[1]);
  };

  const cellsBox = useRef<HTMLDivElement>(null);
  // Set for the click that moves focus to a cell (the focus lands in that click's render), cleared by the next frame.
  const pressed = useRef(false);
  const hit = (e: { clientX: number; clientY: number }) => {
    const b = cellsBox.current!.getBoundingClientRect();
    const rtl = getComputedStyle(cellsBox.current!).direction === "rtl";
    const x = rtl ? b.right - e.clientX : e.clientX - b.left;
    const c = Math.floor(x / cw), r = Math.floor((e.clientY - b.top) / ch);
    return r >= 0 && r < nR && c >= 0 && c < nC ? { r, c } : null;
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hit(e);
    if (!h) return setShown(null);
    if (shown?.r !== h.r || shown?.c !== h.c || shown.by !== "pointer") {
      setShown({ ...h, by: "pointer" });
      onActiveCellChange?.(cellAt(h.r, h.c));
    }
  };

  // ——— Tooltip position (in the root's box) ———
  const rootEl = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(rootEl, ref);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; side: "start" | "end" } | null>(null);
  useIsoLayoutEffect(() => {
    if (!shown || !cellsBox.current || !rootEl.current) return setTipPos(null);
    const root = rootEl.current.getBoundingClientRect(), box = cellsBox.current.getBoundingClientRect();
    const rtl = getComputedStyle(rootEl.current).direction === "rtl";
    const cellLeft = rtl ? box.right - (shown.c + 1) * cw : box.left + shown.c * cw;
    const left = cellLeft - root.left + cw / 2;
    const top = box.top - root.top + shown.r * ch + ch / 2;
    setTipPos({ left, top, side: left > root.width * 0.6 ? "start" : "end" });
  }, [shown, cw, ch, width]);

  const hatch = `${uid}-hatch`;
  const hintId = `${uid}-hint`, descId = `${uid}-desc`;
  const tipCell = shown ? cellAt(shown.r, shown.c) : null;
  const t = (v: number) => Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1)));

  return (
    <div ref={merged} className={cx("heatmap", className)} style={style} {...rest}>
      <div ref={scroll} className="heatmap-scroll" onScroll={() => setShown((s) => (s?.by === "pointer" ? null : s && { ...s }))} style={{ maxHeight, "--heatmap-row-w": `${rowHead}px`, "--heatmap-head-h": `${headH}px` } as CSSProperties}>
        <div className="heatmap-grid" style={{ gridTemplateColumns: `${rowHead}px ${W}px`, gridTemplateRows: `${headH}px ${H}px` }}>
          <div className="heatmap-corner" aria-hidden="true" />
          <div className="heatmap-cols" aria-hidden="true">
            {colTicks.map((tk, i) => (
              <span key={i} className="heatmap-col-label" data-major={tk.major ? "" : undefined} style={{ insetInlineStart: tk.c * cw } as CSSProperties}>{tk.label}</span>
            ))}
          </div>
          <div className="heatmap-rows" aria-hidden="true">
            {rows.map((r, i) => (
              <span key={r.key} className="heatmap-row-label" data-active={(shown?.r === i) ? "" : undefined} style={{ height: ch }}>{r.label}</span>
            ))}
          </div>
          <div ref={cellsBox} className="heatmap-cells" onPointerMove={onPointerMove} onPointerLeave={() => shown?.by === "pointer" && setShown(null)}
            onClick={(e) => {
              const h = hit(e);
              if (!h) return;
              pressed.current = true;
              requestAnimationFrame(() => void (pressed.current = false));
              move(h.r, h.c);
              onCellClick?.(cellAt(h.r, h.c));
            }}
          >
            <svg className="heatmap-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
              <defs>
                <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect className="heatmap-hatch-bg" width="6" height="6" />
                  <line className="heatmap-hatch" x1="0" y1="0" x2="0" y2="6" />
                </pattern>
              </defs>
              <Cells values={values} rows={nR} cols={nC} cw={cw} ch={ch} lo={lo} hi={hi} hatch={hatch} />
              {shown && <rect className="heatmap-hover" x={shown.c * cw - 0.5} y={shown.r * ch - 0.5} width={cw} height={ch} />}
            </svg>
            {nR > 0 && nC > 0 && (
              <div
                role="grid"
                className="heatmap-a11y"
                aria-label={ariaLabelledby ? undefined : ariaLabel ?? label}
                aria-labelledby={ariaLabelledby}
                aria-describedby={cx(description ? descId : undefined, hintId, ariaDescribedby) || undefined}
                aria-rowcount={nR + 1}
                aria-colcount={nC + 1}
                onKeyDown={onKeyDown}
              >
                <div role="row" aria-rowindex={1} className="heatmap-sr">
                  <div role="columnheader" aria-colindex={active.c + 2}>{colLabel(active.c)}</div>
                </div>
                <div role="row" aria-rowindex={active.r + 2}>
                  <div role="rowheader" aria-colindex={1} className="heatmap-sr">{rows[active.r]?.label}</div>
                  <div
                    key={`${active.r}-${active.c}`}
                    ref={cellEl}
                    role="gridcell"
                    aria-colindex={active.c + 2}
                    tabIndex={0}
                    className="heatmap-focus"
                    style={{ insetInlineStart: active.c * cw, top: active.r * ch, width: cw, height: ch } as CSSProperties}
                    // Focus that a click put here leaves the tip to the pointer, which hides it on leaving (no sticky tip).
                    onFocus={() => setShown({ ...active, by: pressed.current ? "pointer" : "keyboard" })}
                    onBlur={() => setShown((s) => (s?.by === "keyboard" ? null : s))}
                  >
                    <span className="heatmap-sr">{fmt(values[active.r]?.[active.c])}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {tipCell && tipPos && (
        <div className="chart-tooltip heatmap-tooltip" aria-hidden="true" data-side={tipPos.side} style={{ left: tipPos.left, top: tipPos.top }}>
          <div className="chart-tooltip-title">{colLabel(tipCell.columnIndex)}</div>
          <div className="chart-tooltip-row">
            <span className="chart-swatch" style={tipCell.value == null ? undefined : ({ background: `color-mix(in oklab, var(--heatmap-high) ${(t(tipCell.value) * 100).toFixed(1)}%, var(--heatmap-low))` } as CSSProperties)} data-missing={tipCell.value == null ? "" : undefined} />
            <span className="chart-tooltip-label">{tipCell.row.label}</span>
            <span className="chart-tooltip-value">{fmt(tipCell.value)}</span>
          </div>
        </div>
      )}
      {legend && (
        <div className="heatmap-legend">
          <div className="heatmap-scale">
            <span className="heatmap-ramp" aria-hidden="true" />
            <div className="heatmap-scale-ticks">
              {ticks.ticks.filter((v) => v >= lo && v <= hi).map((v) => (
                <span key={v} style={{ insetInlineStart: `${t(v) * 100}%` } as CSSProperties} data-edge={t(v) <= 0 ? "start" : t(v) >= 1 ? "end" : undefined}>{ticks.format(v)}</span>
              ))}
            </div>
          </div>
          <span className="heatmap-missing-key"><span className="heatmap-missing-swatch" aria-hidden="true" />{m.noValue}</span>
        </div>
      )}
      {description && <p id={descId} className="heatmap-sr">{description}</p>}
      <p id={hintId} className="heatmap-sr">{m.heatmapHint}</p>
    </div>
  );
}
