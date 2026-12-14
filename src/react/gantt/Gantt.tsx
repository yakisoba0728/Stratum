import {
  useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { inlineStep, isRtl } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { addTime, calendarRange, dateFormat, floorTime, formatTimestamp, timeInterval, timeTicks, type TimeIntervalUnit } from "../chart/scale.js";
import { toMs, type GanttTime } from "./recurrence.js";
import { ganttMessages } from "./messages.js";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type GanttTone = "accent" | "neutral" | "success" | "warning" | "danger";

export interface GanttRow {
  key: string;
  label: string;
  /** A second line under the name (a host's role, a team). */
  description?: string;
}

export interface GanttItem {
  id: string;
  /** The row's key. */
  row: string;
  start: GanttTime;
  /** Without an end the item is a milestone (a point in time). */
  end?: GanttTime;
  label: string;
  /** Colour of the bar. Maintenance defaults to warning, the rest to accent. */
  tone?: GanttTone;
  /**
   * "task" (default), "maintenance" (hatched, with a wrench and the word "maintenance" for assistive technology: never
   * colour alone) or "milestone" (a diamond at `start`).
   */
  kind?: "task" | "maintenance" | "milestone";
  /** Share done, 0–1: the bar fills to it and its name says it. */
  progress?: number;
  /** More about it, in the tooltip and the item's accessible name. */
  description?: string;
}

/** A maintenance window: a hatched band down the rows it covers (all of them by default), named in the header. */
export interface GanttWindow {
  start: GanttTime;
  end: GanttTime;
  label: string;
  /** Only these rows (keys). */
  rows?: string[];
}

export interface GanttRange {
  start: Date;
  end: Date;
}

export interface GanttProps extends Omit<ComponentProps<"div">, "children" | "onChange"> {
  rows: (string | GanttRow)[];
  items: GanttItem[];
  windows?: GanttWindow[];
  /** The default period and the step of the previous/next buttons: a day or a week. Default "week". */
  view?: "day" | "week";
  /** A day inside the default period. Defaults to `now`, else the current time. */
  date?: GanttTime;
  /** The time span shown (controlled). Each end is a Date, epoch ms or an ISO string. */
  range?: { start: GanttTime; end: GanttTime };
  defaultRange?: { start: GanttTime; end: GanttTime };
  /** The span moved: buttons, PageUp/PageDown, +/−, dragging the background, Ctrl+wheel (zoom), Shift+wheel (pan). */
  onRangeChange?: (range: GanttRange) => void;
  /**
   * The "now" line. On the server give it (or `null` for none) so the markup matches; left out, the browser draws it
   * after hydration and moves it each minute.
   */
  now?: GanttTime | null;
  /** The first day of the week, 0 (Sunday) to 6. Defaults to the locale's (Sunday for ko-KR and en-US). */
  weekStartsOn?: number;
  /** The shortest and longest span zooming reaches, in ms. Default 1 hour and 92 days. */
  minSpan?: number;
  maxSpan?: number;
  /** Previous / today / next and zoom buttons over the chart. Default true. */
  toolbar?: boolean;
  /** The accessible name. */
  label?: string;
  description?: string;
  /** The text over the row names. Default "대상" / "Resource". */
  rowHeader?: ReactNode;
  /** Height of one bar lane, px. Default 32. */
  laneHeight?: number;
  /** The timeline never gets narrower than this (px); below it the chart scrolls sideways with the row names fixed. */
  minTimelineWidth?: number;
  /** Scrolls vertically past this height, with the time header fixed. */
  maxHeight?: number;
  utc?: boolean;
  hour12?: boolean;
  locale?: string;
  /** Click, Enter or Space on an item. */
  onItemClick?: (item: GanttItem) => void;
  onActiveItemChange?: (item: GanttItem | null) => void;
  renderTooltip?: (item: GanttItem) => ReactNode;
}

interface Placed {
  item: GanttItem;
  start: number;
  end: number;
  milestone: boolean;
  lane: number;
  row: number;
}

const rowOf = (r: string | GanttRow): GanttRow => (typeof r === "string" ? { key: r, label: r } : r);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const DAY = 864e5;

/** A day count when `span` is whole calendar days (give or take a DST hour), else 0. */
const wholeDays = (start: number, end: number, utc: boolean) => {
  const n = Math.round((end - start) / DAY);
  return n >= 1 && Math.abs(addTime(start, { unit: "day", step: 1 }, n, utc) - end) < 1 ? n : 0;
};

/** Pack each row's items into lanes so overlapping ones sit one under another. */
function placeItems(items: GanttItem[], rows: GanttRow[], from: number, to: number) {
  const byRow = new Map(rows.map((r, i) => [r.key, i]));
  const placed: Placed[] = [];
  const lanes = rows.map(() => 1);
  const groups = rows.map(() => [] as Placed[]);
  const pointSpan = (to - from) * 0.03; // a milestone's diamond and label take some room
  for (const item of items) {
    const row = byRow.get(item.row);
    if (row === undefined) continue;
    const start = toMs(item.start);
    const milestone = item.kind === "milestone" || item.end == null;
    const end = milestone ? start : toMs(item.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;
    if (milestone ? start < from || start > to : end <= from || start >= to) continue;
    groups[row]!.push({ item, start, end, milestone, lane: 0, row });
  }
  groups.forEach((g, r) => {
    g.sort((a, b) => a.start - b.start || b.end - a.end);
    const ends: number[] = [];
    for (const p of g) {
      const e = p.milestone ? p.start + pointSpan : p.end;
      let lane = ends.findIndex((x) => x <= p.start);
      if (lane < 0) lane = ends.length;
      ends[lane] = e;
      p.lane = lane;
      placed.push(p);
    }
    lanes[r] = Math.max(1, ends.length);
  });
  return { placed, lanes, groups };
}

const WrenchIcon = () => (
  <svg className="gantt-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M10.6 1.6a4 4 0 0 0-4.9 5.2L1.9 10.6a1.5 1.5 0 0 0 0 2.1l1.4 1.4a1.5 1.5 0 0 0 2.1 0l3.8-3.8a4 4 0 0 0 5.2-4.9l-2.3 2.3-2.1-.6-.6-2.1z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);
const Chevron = ({ back }: { back?: boolean }) => (
  <svg className="gantt-icon gantt-chevron" data-back={back ? "" : undefined} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const PlusMinus = ({ plus }: { plus?: boolean }) => (
  <svg className="gantt-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d={plus ? "M3.5 8h9M8 3.5v9" : "M3.5 8h9"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * A schedule on a time axis: rows (services, hosts, people) with bars for what happens when — maintenance windows
 * hatched and named, a "now" line, progress, milestones. The axis is the charts' time scale (calendar ticks in the
 * locale). Arrow keys move between bars; the previous/next/zoom buttons, PageUp/PageDown, +/−, dragging the background
 * and Ctrl+wheel move the span (onRangeChange).
 */
export function Gantt(props: GanttProps) {
  const {
    rows: rowsProp, items, windows = [], view = "week", date, range: rangeProp, defaultRange, onRangeChange, now: nowProp,
    weekStartsOn, minSpan = 36e5, maxSpan = 92 * DAY, toolbar = true, label, description, rowHeader, laneHeight = 32,
    minTimelineWidth = 560, maxHeight, utc = false, hour12, locale: localeProp, onItemClick, onActiveItemChange, renderTooltip,
    className, style, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, ...rest
  } = props;
  const m = useMessages(ganttMessages);
  const locale = useIntlLocale(localeProp);
  const uid = useId();
  const rows = useMemo(() => rowsProp.map(rowOf), [rowsProp]);

  // ——— Now ———
  const [clientNow, setClientNow] = useState<number | null>(null);
  useEffect(() => {
    if (nowProp !== undefined) return;
    setClientNow(Date.now());
    const id = setInterval(() => setClientNow(Date.now()), 60e3);
    return () => clearInterval(id);
  }, [nowProp]);
  const now = nowProp === null ? null : nowProp !== undefined ? toMs(nowProp) : clientNow;

  // ——— Range ———
  const weekOpts = { weekStartsOn, locale, utc };
  const [initial] = useState(() => {
    const r = defaultRange ?? calendarRange(view, toMs(date ?? nowProp ?? Date.now()), weekOpts);
    return { start: toMs(r.start), end: toMs(r.end) };
  });
  const cStart = rangeProp ? toMs(rangeProp.start) : NaN, cEnd = rangeProp ? toMs(rangeProp.end) : NaN;
  const controlled = useMemo(() => (rangeProp ? { start: cStart, end: cEnd } : undefined), [!!rangeProp, cStart, cEnd]); // eslint-disable-line react-hooks/exhaustive-deps
  const [range, setRangeState] = useControllable(controlled, initial);
  const from = range.start, to = Math.max(range.end, range.start + 1);
  const span = to - from;
  const [announce, setAnnounce] = useState("");
  const setRange = (start: number, end: number, say = false) => {
    if (end - start < minSpan) { const c = (start + end) / 2; start = c - minSpan / 2; end = c + minSpan / 2; }
    if (end - start > maxSpan) { const c = (start + end) / 2; start = c - maxSpan / 2; end = c + maxSpan / 2; }
    start = Math.round(start); end = Math.round(end);
    if (start === from && end === to) return;
    setRangeState({ start, end });
    onRangeChange?.({ start: new Date(start), end: new Date(end) });
    if (say) setAnnounce(m.showing(rangeText(start, end)));
  };
  const shift = (dir: 1 | -1) => {
    const days = wholeDays(from, to, utc);
    if (days) setRange(addTime(from, { unit: "day", step: days }, dir, utc), addTime(to, { unit: "day", step: days }, dir, utc), true);
    else setRange(from + dir * span, to + dir * span, true);
  };
  const goToday = () => {
    const t = now ?? Date.now();
    const days = wholeDays(from, to, utc);
    if (days === 1 || days === 7) {
      const r = calendarRange(days === 1 ? "day" : "week", t, weekOpts);
      setRange(r.start, r.end, true);
    } else setRange(t - span / 2, t + span / 2, true);
  };
  const zoom = (factor: number, at = (from + to) / 2, say = false) => {
    const next = clamp(span * factor, minSpan, maxSpan);
    const share = (at - from) / span;
    setRange(at - share * next, at - share * next + next, say);
  };

  // ——— Geometry (percentages, so the server draws the same and RTL mirrors by itself) ———
  const pct = (t: number) => ((t - from) / span) * 100;
  const { placed, lanes, groups } = useMemo(() => placeItems(items, rows, from, to), [items, rows, from, to]);
  const scaleEl = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    const el = scaleEl.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const read = () => el.clientWidth > 0 && setMeasured(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const trackW = measured ?? 720;

  // ——— Axis: major cells (days, months or years) and minor ticks inside them ———
  const axis = useMemo(() => {
    const unit: TimeIntervalUnit = span <= 35 * DAY ? "day" : span <= 730 * DAY ? "month" : "year";
    const iv = { unit, step: 1 };
    const tz = utc ? { timeZone: "UTC" } : {};
    const dayFmt = (t: number, first: boolean) => {
      const short = span > 2 * DAY;
      const p = utc ? new Date(t).getUTCDate() : new Date(t).getDate();
      return dateFormat(locale, short && !first && p !== 1 ? { weekday: "short", day: "numeric", ...tz } : { month: "short", day: "numeric", weekday: "short", ...tz }).format(t);
    };
    const fmt = (t: number, first: boolean) =>
      unit === "day" ? dayFmt(t, first) : unit === "month" ? dateFormat(locale, { year: first || (utc ? new Date(t).getUTCMonth() : new Date(t).getMonth()) === 0 ? "numeric" : undefined, month: "short", ...tz }).format(t) : dateFormat(locale, { year: "numeric", ...tz }).format(t);
    const cells: { start: number; end: number; label: string | null; weekend: boolean }[] = [];
    // Labels on every cell while they fit; when cells get narrow, on every second, third… one.
    const every = Math.max(1, Math.ceil(72 / Math.max(1, (trackW * addTime(0, iv, 1, true)) / span)));
    let t = floorTime(from, iv, utc);
    for (let i = 0; t < to && i < 800; i++) {
      const next = addTime(t, iv, 1, utc);
      const wd = utc ? new Date(t).getUTCDay() : new Date(t).getDay();
      cells.push({ start: t, end: next, label: i % every === 0 ? fmt(t, i === 0) : null, weekend: unit === "day" && (wd === 0 || wd === 6) });
      t = next;
    }
    const interval = timeInterval(from, to, Math.max(2, Math.floor(trackW / 64)));
    const finer = (interval.unit === "hour" || interval.unit === "minute") && unit === "day" ? interval : interval.unit === "day" && unit === "month" ? interval : null;
    const minor = finer
      ? timeTicks(from, to, { interval: finer, locale, utc, hour12 }).filter((k) => k.value > from && k.value < to && !cells.some((c) => c.start === k.value))
      : [];
    // A minor tier only where its labels fit (under ~40px apart they would collide).
    const minorLabels = minor.length > 0 && trackW / (span / (finer ? addTime(0, finer, 1, true) : 1)) >= 40;
    return { cells, minor, minorLabels };
  }, [from, to, span, locale, utc, hour12, trackW]);

  // ——— Text ———
  const timeOpts = { locale, utc, hour12 };
  function rangeText(a: number, b: number) {
    const days = wholeDays(a, b, utc);
    const tz = utc ? { timeZone: "UTC" } : {};
    if (days) {
      const f = dateFormat(locale, { year: "numeric", month: "short", day: "numeric", ...tz });
      return days === 1 ? f.format(a) : f.formatRange(a, b - 1);
    }
    return dateFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", ...(hour12 ? { hour12: true } : { hourCycle: "h23" as const }), ...tz }).formatRange(a, b);
  }
  const spanText = (a: number, b: number) => {
    const sameDay = wholeDays(a, b, utc) === 0 && Math.abs(b - a) < DAY && formatTimestamp(a, { ...timeOpts, precision: "day" }) === formatTimestamp(b, { ...timeOpts, precision: "day" });
    const tz = utc ? { timeZone: "UTC" } : {};
    if (sameDay) return `${formatTimestamp(a, timeOpts)}–${dateFormat(locale, { hour: "2-digit", minute: "2-digit", ...(hour12 ? { hour12: true } : { hourCycle: "h23" as const }), ...tz }).format(b)}`;
    return m.span(formatTimestamp(a, timeOpts), formatTimestamp(b, timeOpts));
  };
  const pctText = (p: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(clamp(p, 0, 1));
  const itemName = (p: Placed) => [
    p.item.label,
    p.milestone ? `${m.milestone}, ${formatTimestamp(p.start, timeOpts)}` : spanText(p.start, p.end),
    p.item.kind === "maintenance" ? m.maintenance : null,
    p.item.progress != null ? m.progress(pctText(p.item.progress)) : null,
    p.item.description ?? null,
  ].filter(Boolean).join(", ");

  // ——— Active item (roving focus) and tooltip ———
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tip, setTip] = useState<{ id: string; by: "pointer" | "keyboard" } | null>(null);
  const active = placed.find((p) => p.item.id === activeId) ?? null;
  const tabId = active?.item.id ?? groups.find((g) => g.length)?.[0]?.item.id ?? null;
  const itemEls = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<string | null>(null);
  useIsoLayoutEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    focusAfter.current = null;
    itemEls.current.get(id)?.focus();
  });
  // After PageUp/PageDown or +/− the focused item may have left the span: focus stays in the chart.
  const keepFocus = useRef(false);
  useIsoLayoutEffect(() => {
    if (!keepFocus.current) return;
    keepFocus.current = false;
    const el = document.activeElement;
    if (el && el !== document.body && bodyEl.current?.contains(el)) return;
    const target = (tabId && itemEls.current.get(tabId)) || bodyEl.current;
    target?.focus();
  });
  const activate = (p: Placed | undefined) => {
    if (!p) return;
    setActiveId(p.item.id);
    focusAfter.current = p.item.id;
    onActiveItemChange?.(p.item);
  };
  const lastActive = useRef<GanttItem | null>(null);
  useEffect(() => {
    // The active item scrolled out of the span: let the parent know once.
    if (activeId && !active && lastActive.current) onActiveItemChange?.(null);
    lastActive.current = active?.item ?? null;
  }, [activeId, active, onActiveItemChange]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const k = e.key;
    const cur = active ?? placed.find((p) => p.item.id === tabId);
    if (k === "PageDown" || k === "PageUp") {
      e.preventDefault();
      keepFocus.current = true;
      shift(k === "PageDown" ? 1 : -1);
      return;
    }
    if (k === "+" || k === "=" || k === "-" || k === "_") {
      e.preventDefault();
      keepFocus.current = true;
      zoom(k === "+" || k === "=" ? 0.5 : 2, cur ? (cur.start + cur.end) / 2 : undefined, true);
      return;
    }
    if (k === "Escape") {
      if (tip) { e.preventDefault(); setTip(null); }
      return;
    }
    if (!cur) return;
    const row = groups[cur.row]!;
    const i = row.indexOf(cur);
    const centre = (p: Placed) => (p.start + p.end) / 2;
    const step = inlineStep(k, e.currentTarget);
    let next: Placed | undefined;
    if (step) next = row[i + step];
    else if (k === "Home") next = e.ctrlKey || e.metaKey ? groups.find((g) => g.length)?.[0] : row[0];
    else if (k === "End") next = e.ctrlKey || e.metaKey ? [...groups].reverse().find((g) => g.length)?.at(-1) : row.at(-1);
    else if (k === "ArrowDown" || k === "ArrowUp") {
      const dir = k === "ArrowDown" ? 1 : -1;
      for (let r = cur.row + dir; r >= 0 && r < groups.length; r += dir) {
        const g = groups[r]!;
        if (!g.length) continue;
        next = g.reduce((best, p) => (Math.abs(centre(p) - centre(cur)) < Math.abs(centre(best) - centre(cur)) ? p : best));
        break;
      }
    } else return;
    e.preventDefault();
    if (next) {
      activate(next);
      setTip({ id: next.item.id, by: "keyboard" });
    }
  };

  // Tooltip position, in the root's box, from the item's own box.
  const rootEl = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(rootEl, ref);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; side: "start" | "end" } | null>(null);
  const tipItem = tip ? placed.find((p) => p.item.id === tip.id) : undefined;
  useIsoLayoutEffect(() => {
    const el = tip && itemEls.current.get(tip.id);
    if (!el || !rootEl.current) return setTipPos(null);
    const root = rootEl.current.getBoundingClientRect(), b = el.getBoundingClientRect();
    const left = clamp(b.left + b.width / 2, b.left, b.left + 40) - root.left;
    setTipPos({ left, top: b.bottom - root.top + 6, side: left > root.width * 0.65 ? "start" : "end" });
  }, [tip, from, to, trackW]);

  // ——— Pointer: drag the background to pan, Ctrl+wheel to zoom, Shift+wheel to pan ———
  const bodyEl = useRef<HTMLDivElement>(null);
  const [panning, setPanning] = useState(false);
  const pan = useRef<{ x: number; from: number; to: number; w: number; rtl: boolean } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType === "touch" || (e.target as Element).closest(".gantt-item, .gantt-row-head")) return;
    const w = scaleEl.current?.clientWidth || trackW;
    pan.current = { x: e.clientX, from, to, w, rtl: isRtl(e.currentTarget) };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pan.current;
    if (!p) return;
    const dx = (e.clientX - p.x) * (p.rtl ? -1 : 1);
    if (!panning && Math.abs(dx) < 4) return;
    setPanning(true);
    const dt = (-dx / p.w) * (p.to - p.from);
    setRange(p.from + dt, p.to + dt);
  };
  const endPan = () => {
    pan.current = null;
    setPanning(false);
  };
  const latest = useRef({ from, to, span, zoom, setRange });
  latest.current = { from, to, span, zoom, setRange };
  useEffect(() => {
    const el = bodyEl.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { from, span, zoom, setRange } = latest.current;
      const box = scaleEl.current?.getBoundingClientRect();
      if (!box) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const share = clamp(isRtl(el) ? (box.right - e.clientX) / box.width : (e.clientX - box.left) / box.width, 0, 1);
        zoom(Math.pow(1.0025, e.deltaY), from + share * span);
      } else if (e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        const dt = (e.deltaY / box.width) * span * (isRtl(el) ? -1 : 1);
        setRange(latest.current.from + dt, latest.current.to + dt);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ——— Render ———
  const nowIn = now != null && now >= from && now <= to;
  const allWindows = windows.map((w) => ({ ...w, s: toMs(w.start), e: toMs(w.end) })).filter((w) => Number.isFinite(w.s) && Number.isFinite(w.e) && w.e > from && w.s < to);
  const band = (s: number, e: number): CSSProperties => ({ insetInlineStart: `${clamp(pct(s), 0, 100)}%`, width: `${clamp(pct(e), 0, 100) - clamp(pct(s), 0, 100)}%` });
  const hintId = `${uid}-hint`, descId = `${uid}-desc`, winId = `${uid}-win`;
  const name = ariaLabelledby ? undefined : ariaLabel ?? label;
  const empty = placed.length === 0;

  return (
    <div
      ref={merged}
      className={cx("gantt", className)}
      style={{ "--gantt-lane-h": `${laneHeight}px`, ...style } as CSSProperties}
      data-panning={panning ? "" : undefined}
      {...rest}
    >
      {toolbar && (
        <div className="gantt-toolbar">
          <div className="gantt-nav">
            <button type="button" className="btn btn-secondary btn-sm gantt-icon-btn" aria-label={m.previous} title={m.previous} onClick={() => shift(-1)}><Chevron back /></button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={goToday}>{m.today}</button>
            <button type="button" className="btn btn-secondary btn-sm gantt-icon-btn" aria-label={m.next} title={m.next} onClick={() => shift(1)}><Chevron /></button>
          </div>
          <p className="gantt-title">{rangeText(from, to)}</p>
          <div className="gantt-nav">
            <button type="button" className="btn btn-secondary btn-sm gantt-icon-btn" aria-label={m.zoomOut} title={m.zoomOut} disabled={span >= maxSpan} onClick={() => zoom(2, undefined, true)}><PlusMinus /></button>
            <button type="button" className="btn btn-secondary btn-sm gantt-icon-btn" aria-label={m.zoomIn} title={m.zoomIn} disabled={span <= minSpan} onClick={() => zoom(0.5, undefined, true)}><PlusMinus plus /></button>
          </div>
        </div>
      )}
      <div className="gantt-scroll" style={{ maxHeight }}>
        <div className="gantt-inner" style={{ "--gantt-min-w": `${minTimelineWidth}px` } as CSSProperties}>
          <div className="gantt-header" aria-hidden="true">
            <div className="gantt-corner">{rowHeader ?? m.rowHeader}</div>
            <div ref={scaleEl} className="gantt-scale">
              <div className="gantt-cells">
                {axis.cells.map((c) => (
                  <span key={c.start} className="gantt-cell" data-weekend={c.weekend ? "" : undefined} data-today={now != null && now >= c.start && now < c.end && axis.cells.length > 1 ? "" : undefined} style={band(c.start, c.end)}>
                    {c.label && <span className="gantt-cell-label">{c.label}</span>}
                  </span>
                ))}
              </div>
              {axis.minorLabels && (
                <div className="gantt-ticks">
                  {axis.minor.map((t) => <span key={t.value} className="gantt-tick" style={{ insetInlineStart: `${pct(t.value)}%` }}>{t.label}</span>)}
                </div>
              )}
              {allWindows.filter((w) => !w.rows).map((w, i) => (
                <span key={i} className="gantt-window-label" style={{ insetInlineStart: `${clamp(pct(w.s), 0, 100)}%` }}><WrenchIcon />{w.label}</span>
              ))}
              {nowIn && <span className="gantt-now-label" style={{ insetInlineStart: `${pct(now)}%` }}>{m.now}</span>}
            </div>
          </div>

          <div
            ref={bodyEl}
            className="gantt-body"
            role="group"
            aria-roledescription={m.roledescription}
            aria-label={name}
            aria-labelledby={ariaLabelledby}
            aria-describedby={cx(description ? descId : undefined, hintId, allWindows.length ? winId : undefined, ariaDescribedby) || undefined}
            tabIndex={empty ? 0 : -1}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPan}
            onPointerCancel={endPan}
          >
            <div className="gantt-backdrop" aria-hidden="true">
              {axis.cells.map((c) => <span key={c.start} className="gantt-col" data-weekend={c.weekend ? "" : undefined} style={band(c.start, c.end)} />)}
              {axis.minor.map((t) => <span key={t.value} className="gantt-minor" style={{ insetInlineStart: `${pct(t.value)}%` }} />)}
              {allWindows.filter((w) => !w.rows).map((w, i) => <span key={i} className="gantt-window" style={band(w.s, w.e)} />)}
              {nowIn && <span className="gantt-now" style={{ insetInlineStart: `${pct(now)}%` }} />}
            </div>
            {rows.map((r, ri) => (
              <div key={r.key} className="gantt-row" role="group" aria-label={r.label} style={{ "--gantt-lanes": lanes[ri] } as CSSProperties}>
                <div className="gantt-row-head" aria-hidden="true">
                  <span className="gantt-row-label">{r.label}</span>
                  {r.description && <span className="gantt-row-desc">{r.description}</span>}
                </div>
                <div className="gantt-track">
                  {allWindows.filter((w) => w.rows?.includes(r.key)).map((w, i) => (
                    <span key={i} className="gantt-window" style={band(w.s, w.e)} aria-hidden="true"><span className="gantt-window-tag"><WrenchIcon />{w.label}</span></span>
                  ))}
                  {groups[ri]!.map((p) => {
                    const s = clamp(pct(p.start), 0, 100), e = clamp(pct(p.end), 0, 100);
                    const kind = p.milestone ? "milestone" : p.item.kind ?? "task";
                    const tone = p.item.tone ?? (kind === "maintenance" ? "warning" : "accent");
                    return (
                      <button
                        key={p.item.id}
                        ref={(el) => { if (el) itemEls.current.set(p.item.id, el); else itemEls.current.delete(p.item.id); }}
                        type="button"
                        className="gantt-item"
                        data-id={p.item.id}
                        data-kind={kind}
                        data-tone={tone}
                        data-active={activeId === p.item.id ? "" : undefined}
                        data-clip-start={(!p.milestone && p.start < from) ? "" : undefined}
                        data-clip-end={(!p.milestone && p.end > to) ? "" : undefined}
                        tabIndex={p.item.id === tabId ? 0 : -1}
                        aria-label={itemName(p)}
                        style={{
                          insetInlineStart: `${s}%`,
                          ...(p.milestone ? {} : { width: `${e - s}%` }),
                          "--lane": p.lane,
                          "--progress": p.item.progress != null ? `${clamp(p.item.progress, 0, 1) * 100}%` : undefined,
                        } as CSSProperties}
                        onClick={() => { setActiveId(p.item.id); onItemClick?.(p.item); }}
                        onFocus={() => { setActiveId(p.item.id); setTip((t) => (t?.id === p.item.id ? t : { id: p.item.id, by: "keyboard" })); }}
                        onBlur={() => setTip((t) => (t?.by === "keyboard" ? null : t))}
                        onPointerEnter={(ev) => ev.pointerType !== "touch" && setTip({ id: p.item.id, by: "pointer" })}
                        onPointerLeave={() => setTip((t) => (t?.by === "pointer" && t.id === p.item.id ? null : t))}
                      >
                        {kind === "milestone" ? <span className="gantt-diamond" aria-hidden="true" /> : null}
                        {kind === "maintenance" ? <WrenchIcon /> : null}
                        {p.item.progress != null && kind !== "milestone" ? <span className="gantt-progress" aria-hidden="true" /> : null}
                        <span className="gantt-item-label">{p.item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {empty && <p className="gantt-empty">{m.empty}</p>}
          </div>
        </div>
      </div>

      {tipItem && tipPos && (
        <div className="chart-tooltip gantt-tooltip" aria-hidden="true" data-side={tipPos.side} style={{ left: tipPos.left, top: tipPos.top }}>
          {renderTooltip ? renderTooltip(tipItem.item) : (
            <>
              <div className="chart-tooltip-title">{rows[tipItem.row]?.label}</div>
              <div className="gantt-tooltip-name">{tipItem.item.label}</div>
              <div>{tipItem.milestone ? formatTimestamp(tipItem.start, timeOpts) : spanText(tipItem.start, tipItem.end)}</div>
              {tipItem.item.kind === "maintenance" && <div className="chart-tooltip-note">{m.maintenance}</div>}
              {tipItem.milestone && <div className="chart-tooltip-note">{m.milestone}</div>}
              {tipItem.item.progress != null && <div className="chart-tooltip-note">{m.progress(pctText(tipItem.item.progress))}</div>}
              {tipItem.item.description && <div className="chart-tooltip-note">{tipItem.item.description}</div>}
            </>
          )}
        </div>
      )}
      {description && <p id={descId} className="gantt-sr">{description}</p>}
      <p id={hintId} className="gantt-sr">{m.hint}</p>
      {allWindows.length > 0 && (
        <p id={winId} className="gantt-sr">
          {allWindows.map((w) => `${m.maintenance}: ${w.label}, ${spanText(w.s, w.e)}`).join(". ")}
        </p>
      )}
      <div className="gantt-sr" aria-live="polite">{announce}</div>
    </div>
  );
}
