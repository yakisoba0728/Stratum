import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { reducedMotion, staggerDelay } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { canAnimate, focusHere, ms, OUT, play } from "./play.js";
import { aside, CELL, isRtl, pageSize, reveal, stopOf, widgetsOf, WIDGETS } from "./grid.js";
import { drop, merge, type Item } from "./rows.js";
import { columnName } from "./columns.js";
import { DataTableColumnsMenu } from "./ColumnsMenu.js";
import { dataTableMessages } from "./messages.js";

export type RowId = string | number;
export type SortDirection = "ascending" | "descending";
export interface SortState {
  key: string;
  direction: SortDirection;
}

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Cell content; defaults to `row[key]` as text. */
  cell?: (row: T) => ReactNode;
  align?: "start" | "end" | "center";
  sortable?: boolean;
  /**
   * Ascending comparator; defaults to comparing `row[key]` (numbers, dates, then text collated in `locale`, numeric).
   * Keep it stable (module-level or memoized): a new function re-sorts the rows on every render.
   */
  sort?: (a: T, b: T) => number;
  /** Grid track: px number or any track ("minmax(200px, 1fr)"). Default `minmax(120px, 1fr)`; sticky columns default 160px. */
  width?: number | string;
  /**
   * Pins the column to the leading edge (the left, or the right in a right-to-left page) while scrolling sideways. Use on
   * leading columns with a fixed `width`.
   */
  sticky?: boolean;
  /** Plain-text name for the column (the columns menu, the resize handle's name); defaults to `header` when that is text. */
  label?: string;
  /** Whether the columns menu may hide the column. Default true. */
  hideable?: boolean;
  /**
   * A resize handle on the header's trailing edge (a focusable `role="separator"`): drag it, or use ←/→ (8px, Shift
   * 32px, mirrored right to left), Home/End for the narrowest and widest; a double-click fits the content.
   */
  resizable?: boolean;
  /** The narrowest a resize makes the column, in px. Default 80. */
  minWidth?: number;
  /** The widest a resize makes the column, in px. Default 960. */
  maxWidth?: number;
}

/** Which columns show, by key: `false` hides one; a missing key shows it. */
export type ColumnVisibility = Record<string, boolean>;
/** Resized column widths in px, by key. */
export type ColumnSizes = Record<string, number>;

export interface DataTableProps<T> extends Omit<ComponentProps<"div">, "children"> {
  columns: readonly Column<T>[];
  rows: readonly T[];
  getRowId: (row: T) => RowId;
  sort?: SortState | null;
  defaultSort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  /**
   * The rows come sorted (by a server, a page at a time): the table shows them in the order given and only reports a
   * header click through `onSortChange` (and `aria-sort`). Sort the rows yourself and pass them back.
   */
  manualSort?: boolean;
  /** Hides columns: `{ email: false }`. Pair it with `DataTable.ColumnsMenu`, which edits the same object. */
  columnVisibility?: ColumnVisibility;
  /** Widths of resized columns (controlled), in px by column key. */
  columnSizes?: ColumnSizes;
  /** Initial widths of resized columns (uncontrolled). */
  defaultColumnSizes?: ColumnSizes;
  /**
   * A resize ended (pointer released, a resize key let go, a double-click fit): all the widths, and the column that
   * changed. A drag itself doesn't render: the width follows the pointer through a CSS variable.
   */
  onColumnSizeChange?: (sizes: ColumnSizes, key: string) => void;
  /** The resize handle's name. Default: "‹열 이름› 열 너비" / "‹column name› column width". */
  resizeLabel?: (name: string) => string;
  /** Collation for sorting text. Default: LocaleProvider's, else the page's `<html lang>`, else "ko-KR". */
  locale?: string | string[];
  /** Shows a checkbox column. Implied by `selected`, `defaultSelected` or `onSelectedChange`. */
  selectable?: boolean;
  /**
   * Selected row ids (controlled). The table leaves the set alone: ids of rows that are not in `rows` (filtered out,
   * on another page, deleted) stay selected until you drop them. Select-all and the indeterminate state count only
   * the rows shown.
   */
  selected?: ReadonlySet<RowId>;
  /**
   * Initial selection (uncontrolled). Uncontrolled selection follows the rows: when a row leaves `rows` (deleted or
   * filtered out) its id leaves the selection too, reported through `onSelectedChange`. Ids of rows that haven't
   * arrived yet are kept until they do. To keep a selection across filtering or paging, control `selected`.
   */
  defaultSelected?: Iterable<RowId>;
  onSelectedChange?: (selected: Set<RowId>) => void;
  /** Row click or Enter on the current row. */
  onRowAction?: (row: T) => void;
  /** Shown when there are no rows (and not loading), in a polite status region so it is announced when it appears. */
  empty?: ReactNode;
  /** Skeleton rows with a sheen in place of the rows. */
  loading?: boolean;
  loadingRows?: number;
  density?: "comfortable" | "compact";
  /** The row's name for its checkbox ("김하늘" → "김하늘 선택"). Defaults to the first column's value. */
  rowLabel?: (row: T) => string;
  selectAllLabel?: string;
  selectRowLabel?: (name: string) => string;
  /**
   * How the keyboard moves through the table.
   * - `"row"` (default): Tab reaches the sort buttons, then the current row; ↑/↓/Home/End move between rows, Space
   *   selects, Enter acts.
   * - `"cell"`: a data grid (WAI-ARIA APG). The table is one Tab stop; arrow keys move between cells (mirrored right to
   *   left), Home/End to the row's ends, Ctrl+Home/End to the grid's first and last cell, PageUp/PageDown by the rows in
   *   view. Header cells are reached too: Enter or Space sorts, Space on the select-all cell selects all; F2 (or Enter on
   *   a header that doesn't sort) enters a resize handle, whose arrows then resize, and Escape leaves it. Space selects
   *   the row (Shift+Space a range from the last one toggled), Shift+↑/↓ extend the selection, Enter acts on the row.
   *   A cell holding a single button, link or checkbox passes focus straight to it; any other widgets in a cell are
   *   entered with Enter or F2 (Tab cycles through them) and left with Escape or F2.
   */
  keyboardNavigation?: "row" | "cell";
}

type Snap = { top: number; h: number; op: number; leaving: boolean };

function collatorFor(locale: string | string[]) {
  try {
    return new Intl.Collator(locale, { numeric: true });
  } catch {
    return new Intl.Collator("ko", { numeric: true }); // a malformed tag
  }
}
const valueOf = (row: unknown, key: string) => (row as Record<string, unknown>)[key];
function compareValues(collator: Intl.Collator, a: unknown, b: unknown) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  return collator.compare(String(a ?? ""), String(b ?? ""));
}
const track = (w: number | string | undefined, sticky?: boolean) =>
  w === undefined ? (sticky ? "160px" : "minmax(120px, 1fr)") : typeof w === "number" ? `${w}px` : w;
/** The root's variable holding a resized column's width (by its index among the columns shown). */
const VAR_PREFIX = "--data-table-w";
const widthVar = (i: number) => `${VAR_PREFIX}${i}`;
const MIN_WIDTH = 80, MAX_WIDTH = 960;
const limits = <T,>(c: Column<T>) => {
  const min = c.minWidth ?? MIN_WIDTH;
  return { min, max: Math.max(min, c.maxWidth ?? MAX_WIDTH) };
};
const clampWidth = <T,>(c: Column<T>, w: number) => {
  const { min, max } = limits(c);
  return Math.round(Math.min(max, Math.max(min, w)));
};
/** A resize handle's value, written directly while a drag or a held key runs (React writes the same once it commits). */
function showWidth(sep: HTMLElement, w: number) {
  sep.setAttribute("aria-valuenow", String(w));
  sep.setAttribute("aria-valuetext", `${w}px`);
}
const CHECK = "var(--data-table-check)";
/** Checkbox.tsx's drawn box: the native input lies invisibly over it (selection.css `.choice-input + .check-box`). */
const CHECK_BOX = (
  <span className="check-box" aria-hidden>
    <svg viewBox="0 0 18 18"><path className="check-tick" pathLength={1} d="M5 9.4 7.7 12 13 6.2" /><path className="check-bar" d="M5.5 9h7" /></svg>
  </span>
);
/** The selection column's key in cell navigation (column keys are the user's strings). */
const CHECK_KEY = "\u0000check";
const INTERACTIVE = "a, button, input, select, textarea, label, [contenteditable]";
/** Above this many rows (before or after a change) rows swap in place without motion: measuring and animating them all costs more than it shows. */
const MOTION_LIMIT = 500;

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 7-7 7 7" /><path d="M12 19V5" /></svg>
);

export function DataTable<T>(props: DataTableProps<T>) {
  const m = useMessages(dataTableMessages);
  const {
    columns: allColumns, rows, getRowId, sort: sortProp, defaultSort = null, onSortChange, manualSort = false, locale,
    columnVisibility, columnSizes: sizesProp, defaultColumnSizes, onColumnSizeChange, resizeLabel = m.resize,
    selectable, selected: selectedProp, defaultSelected, onSelectedChange, onRowAction,
    empty = m.empty, loading = false, loadingRows = 6, density,
    rowLabel, selectAllLabel = m.selectAll, selectRowLabel = m.selectRow, keyboardNavigation = "row",
    className, style, onScroll, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, ref, ...rest
  } = props;
  const [ownSort, setOwnSort] = useState(defaultSort);
  const sort = sortProp !== undefined ? sortProp : ownSort;
  // Hidden columns are left out of everything below (tracks, pins, cell navigation); sorting still knows them all.
  const columns = useMemo(
    () => (columnVisibility ? allColumns.filter((c) => columnVisibility[c.key] !== false) : allColumns),
    [allColumns, columnVisibility],
  );
  const [ownSizes, setOwnSizes] = useState<ColumnSizes>(() => ({ ...defaultColumnSizes }));
  const sizes = sizesProp ?? ownSizes;
  const [ownSelected, setOwnSelected] = useState<ReadonlySet<RowId>>(() => new Set(defaultSelected ?? []));
  const selected = selectedProp ?? ownSelected;
  const checks = selectable ?? (selectedProp !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined);
  const interactive = checks || !!onRowAction;
  const [current, setCurrent] = useState<RowId | null>(null);
  const anchor = useRef<RowId | null>(null);
  const shift = useRef(false);
  const fallbackLocale = useIntlLocale(undefined, true);
  const sortLocale = locale ?? fallbackLocale;

  // Keyed on the sorted column's key and comparator, not the columns array: columns written inline are a new array
  // every render, and re-sorting thousands of rows for that would be wasted.
  // manualSort: the rows come in the order to show.
  const sortCol = sort && !manualSort ? allColumns.find((c) => c.key === sort.key) : undefined;
  const sortedItems = useMemo(() => {
    let out = rows as readonly T[];
    if (sort && sortCol) {
      const collator = collatorFor(sortLocale);
      const cmp = sortCol.sort ?? ((a: T, b: T) => compareValues(collator, valueOf(a, sortCol.key), valueOf(b, sortCol.key)));
      const dir = sort.direction === "descending" ? -1 : 1;
      out = [...rows].sort((a, b) => dir * cmp(a, b));
    }
    return out.map((row) => ({ id: getRowId(row), row, leaving: false }));
    // getRowId is read fresh whenever rows or the sort change; it rarely changes on its own.
  }, [rows, sort?.key, sort?.direction, sortCol?.key, sortCol?.sort, String(sortLocale)]);

  // Rendered order and membership, including rows still folding away.
  const [list, setList] = useState<Item<T>[]>(sortedItems);
  const listRef = useRef(list);
  const els = useRef(new Map<RowId, HTMLDivElement>());
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const grid = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const doomed = useRef<Set<RowId> | null>(null);
  const first = useRef<Map<RowId, Snap> | null>(null);
  const leaveTok = useRef(new WeakMap<Element, number>());
  const head = useRef<HTMLDivElement>(null);
  const nav = keyboardNavigation === "cell";
  // Cell navigation keeps its place outside React state, so moving between cells renders nothing: the active cell (its
  // row's id, null for the header, and its column's key), where it was last (for when its row or column goes), and the
  // element holding tabindex="0".
  const spot = useRef<{ row: RowId | null; col: string } | null>(null);
  const lastAt = useRef({ ri: 0, ci: 0 });
  const stop = useRef<HTMLElement | null>(null);
  const rowIdOf = useRef(new WeakMap<Element, RowId>());
  // Read while rendering, before the commit moves rows: re-inserting a focused row (a sort) drops its focus to <body>.
  const hadFocus = useRef(false);
  if (nav && grid.current) hadFocus.current = grid.current.contains(grid.current.ownerDocument.activeElement);
  // Row navigation has no cell to fall back on: it keeps the focused element (read while rendering, like `hadFocus`)
  // and, once loading has taken its row away, that row's id.
  const focusedEl = useRef<Element | null>(null);
  const lostRow = useRef<RowId | null>(null);
  const parked = useRef(false);
  if (!nav && grid.current) {
    const a = grid.current.ownerDocument.activeElement;
    focusedEl.current = a && grid.current.contains(a) ? a : null;
  }
  const wasLoading = useRef(loading);
  const listPending = useRef(false);
  const staggerDue = useRef(false);

  useLayoutEffect(() => {
    listRef.current = list;
  });

  /**
   * A row is leaving (it turns inert, so the browser would drop focus to <body>): if focus is in it, hand it to the next
   * row that stays in `order`, else the one before, else the grid itself.
   */
  const rescueFocus = (order: readonly Item<T>[], stays: (id: RowId) => boolean) => {
    const active = document.activeElement;
    if (!active || !body.current?.contains(active)) return;
    const at = order.findIndex((it) => !stays(it.id) && els.current.get(it.id)?.contains(active));
    if (at < 0) return;
    const pick = (from: number, step: number) => {
      for (let i = from; i >= 0 && i < order.length; i += step) {
        const el = stays(order[i].id) && els.current.get(order[i].id);
        if (el) return { id: order[i].id, el };
      }
    };
    if (nav) {
      // The same column of the nearest row that stays, else that column's header.
      const from = active.closest(CELL), ci = from ? [...from.parentElement!.children].indexOf(from) : lastAt.current.ci;
      const to = pick(at + 1, 1) ?? pick(at - 1, -1);
      const cell = (to ? to.el : head.current)?.children[ci] as HTMLElement | undefined;
      if (!cell) return focusHere(grid.current);
      spot.current = { row: to ? to.id : null, col: colKeys[ci] };
      const s = stopOf(cell);
      setStop(s);
      s.focus({ preventScroll: true });
      return;
    }
    const to = interactive ? pick(at + 1, 1) ?? pick(at - 1, -1) : undefined;
    if (to) {
      setCurrent(to.id);
      to.el.focus({ preventScroll: true });
    } else focusHere(grid.current);
  };

  // A: the DOM still shows the old order. Measure where every row is right now (mid-glide, half folded) before it changes.
  useLayoutEffect(() => {
    const prev = listRef.current;
    // While loading, and in the commit that ends it, rows swap in quietly (the stagger below brings them in). So do
    // long lists.
    const quiet = loading || wasLoading.current || prev.length > MOTION_LIMIT || sortedItems.length > MOTION_LIMIT;
    const next = quiet ? sortedItems : merge(prev, sortedItems);
    const sameOrder = next.length === prev.length && next.every((it, i) => it.id === prev[i].id && it.leaving === prev[i].leaving);
    if (sameOrder && next.every((it, i) => it.row === prev[i].row)) return;
    if (!sameOrder) {
      const stays = new Set(sortedItems.map((i) => i.id));
      rescueFocus(prev, (id) => stays.has(id));
    }
    if (!sameOrder && !quiet && body.current) {
      const top0 = body.current.getBoundingClientRect().top;
      const snap = new Map<RowId, Snap>();
      for (const it of prev) {
        const el = els.current.get(it.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        // Only a row that is animating can be part-way faded.
        const op = canAnimate() && el.getAnimations().length ? +getComputedStyle(el).opacity : 1;
        snap.set(it.id, { top: r.top - top0, h: r.height, op, leaving: it.leaving });
      }
      first.current = snap;
    }
    listPending.current = true;
    setList(next);
  }, [sortedItems]);

  // B: the DOM is in the new order. Glide staying rows from where they were, unfold arrivals, fold leavers.
  useLayoutEffect(() => {
    const snap = first.current;
    first.current = null;
    listPending.current = false;
    // Focus may have landed in a row that is leaving now (a SelectionBar handing it back mid-change): move it on.
    const staying = new Set<RowId>();
    for (const it of list) if (!it.leaving) staying.add(it.id);
    if (staying.size < list.length) rescueFocus(list, (id) => staying.has(id));
    const gone = new Set<RowId>();
    // Leavers that finish together (they do: one fold length) are dropped in one pass.
    const finish = (id: RowId) => {
      if (!doomed.current) {
        const ids = (doomed.current = new Set());
        queueMicrotask(() => {
          doomed.current = null;
          setList((l) => drop(l, ids));
        });
      }
      doomed.current.add(id);
    };
    const motion = canAnimate();
    if (snap && motion && body.current) {
      const still = reducedMotion();
      const top0 = body.current.getBoundingClientRect().top;
      const fast = ms("--dur"), slow = ms("--dur-slow"), out = OUT();
      // Rows glide only where they can be seen: the scroller's visible part (and the window's), one more of it each
      // way. A row whose whole path is outside that just takes its new place.
      const box = (root.current ?? body.current).getBoundingClientRect();
      const lo = Math.max(box.top, 0) - top0, hi = Math.min(box.bottom, window.innerHeight) - top0, span = Math.max(0, hi - lo);
      const seen = (a: number, b: number, h: number) => Math.max(a, b) + h > lo - span && Math.min(a, b) < hi + span;
      const placed: { el: HTMLDivElement; s?: Snap; it: Item<T> }[] = [];
      for (const it of list) {
        const el = els.current.get(it.id);
        if (!el) continue;
        for (const a of el.getAnimations()) if (a.id === "flip" || a.id === "fold" || a.id === "fade") a.cancel();
        placed.push({ el, s: snap.get(it.id), it });
      }
      const natural = placed.find((p) => !p.it.leaving)?.el.offsetHeight ?? 0;
      // Second measure with arrivals at their start height and leavers at their current one.
      for (const { el, s, it } of placed) {
        if (still) continue;
        const h0 = it.leaving ? s?.h : s ? s.h : 0;
        if (h0 !== undefined && Math.abs(h0 - natural) > 0.5) el.style.height = `${h0}px`;
      }
      const moves = still ? [] : placed.flatMap(({ el, s, it }) => {
        if (it.leaving || !s || s.leaving) return [];
        const r = el.getBoundingClientRect(), dy = s.top - (r.top - top0);
        return Math.abs(dy) > 0.5 && seen(s.top, r.top - top0, r.height) ? [{ el, dy }] : [];
      });
      for (const { el } of placed) el.style.height = "";

      for (const { el, dy } of moves) {
        play(el, "flip", [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: Math.min(slow * 1.45, slow * 0.95 + Math.abs(dy) / 12), easing: out });
      }
      for (const { el, s, it } of placed) {
        if (it.leaving) {
          if (!s) { gone.add(it.id); continue; }
          const tok = (leaveTok.current.get(el) ?? 0) + 1;
          leaveTok.current.set(el, tok);
          const d = still ? fast : slow * 0.7;
          const a = still
            ? play(el, "fade", [{ opacity: s.op }, { opacity: 0 }], { duration: d, easing: out, fill: "forwards" })
            : play(el, "fold", [{ height: `${s.h}px`, opacity: s.op }, { opacity: 0, offset: 0.55 }, { height: "0px", opacity: 0 }], { duration: d, easing: out, fill: "forwards" });
          const done = () => leaveTok.current.get(el) === tok && finish(it.id);
          // A hidden tab may never finish the animation: drop the row anyway once it should have ended. A paused one
          // (devtools, a test holding the motion still to read it) isn't stuck, so it is waited for.
          let late = 0;
          const fallback = () => {
            if (a.playState === "paused" && el.isConnected) late = window.setTimeout(fallback, d + 120);
            else done();
          };
          late = window.setTimeout(fallback, d + 120);
          a.finished.then(() => (clearTimeout(late), done()), () => clearTimeout(late));
          continue;
        }
        const h0 = s ? s.h : 0, op0 = s ? s.op : 0;
        if (!still && Math.abs(h0 - natural) > 0.5) {
          play(el, "fold", [{ height: `${h0}px` }, { height: `${natural}px` }], { duration: slow * 0.875, easing: out, fill: "backwards" });
        }
        if (op0 < 0.99) {
          play(el, "fade", [{ opacity: op0 }, { opacity: 1 }], { duration: fast * 1.33, delay: !still && !s ? fast / 3 : 0, easing: out, fill: "backwards" });
        }
      }
    }
    for (const it of list) if (it.leaving && (!motion || !els.current.has(it.id))) gone.add(it.id);
    if (gone.size) setList((l) => drop(l, gone));
  }, [list]);

  // Rows arrive top to bottom, a short step apart, when loading ends (after any rows that came with it are in).
  useLayoutEffect(() => {
    if (wasLoading.current && !loading) staggerDue.current = true;
    wasLoading.current = loading;
    if (!staggerDue.current || loading || listPending.current) return;
    staggerDue.current = false;
    if (canAnimate() && list.length <= MOTION_LIMIT) {
      const still = reducedMotion(), rise = ms("--rise");
      list.filter((i) => !i.leaving).forEach((it, i) => {
        const el = els.current.get(it.id);
        if (!el) return;
        play(el, "fade", still ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateY(${rise}px)` }, { opacity: 1, transform: "none" }],
          { duration: ms("--dur") * 1.33, delay: staggerDelay(i, ms("--stagger")), easing: OUT(), fill: "backwards" });
      });
    }
  }, [loading, list]);

  const live = list.filter((i) => !i.leaving);
  const liveIds = live.map((i) => i.id);
  const cur = current !== null && liveIds.includes(current) ? current : null;
  const focusId = cur ?? liveIds[0];
  const nSelected = liveIds.filter((id) => selected.has(id)).length;
  const all = nSelected > 0 && nSelected === liveIds.length;
  const allBox = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (allBox.current) allBox.current.indeterminate = nSelected > 0 && !all;
  });

  const setSelected = (next: Set<RowId>) => {
    if (selectedProp === undefined) setOwnSelected(next);
    onSelectedChange?.(next);
  };
  // Uncontrolled selection follows the rows: ids of rows that were here and left drop out (see `defaultSelected`).
  const hadIds = useRef<ReadonlySet<RowId>>(new Set());
  useLayoutEffect(() => {
    if (loading) return;
    const had = hadIds.current, now = new Set(sortedItems.map((i) => i.id));
    hadIds.current = now;
    if (selectedProp !== undefined || !ownSelected.size) return;
    const keep = [...ownSelected].filter((id) => now.has(id) || !had.has(id));
    if (keep.length < ownSelected.size) setSelected(new Set(keep));
  }, [sortedItems, loading]);
  const toggle = (id: RowId, on: boolean, range: boolean) => {
    const next = new Set(selected);
    const from = anchor.current !== null ? liveIds.indexOf(anchor.current) : -1;
    if (range && from >= 0) {
      const to = liveIds.indexOf(id);
      for (const x of liveIds.slice(Math.min(from, to), Math.max(from, to) + 1)) on ? next.add(x) : next.delete(x);
    } else on ? next.add(id) : next.delete(id);
    anchor.current = id;
    setCurrent(id);
    setSelected(next);
  };
  const toggleAll = () => {
    const next = new Set(selected);
    for (const id of liveIds) all ? next.delete(id) : next.add(id);
    anchor.current = null;
    setSelected(next);
  };
  const changeSort = (key: string) => {
    const next: SortState = { key, direction: sort?.key === key && sort.direction === "ascending" ? "descending" : "ascending" };
    if (sortProp === undefined) setOwnSort(next);
    onSortChange?.(next);
  };

  const moveTo = (index: number) => {
    const it = live[Math.max(0, Math.min(live.length - 1, index))];
    if (!it) return;
    setCurrent(it.id);
    const el = els.current.get(it.id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
  };
  const onRowKeyDown = (e: KeyboardEvent<HTMLDivElement>, it: Item<T>) => {
    if (e.target !== e.currentTarget) return;
    const at = liveIds.indexOf(it.id);
    const to = ({ ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: live.length - 1 } as Record<string, number>)[e.key];
    if (to !== undefined) {
      e.preventDefault();
      moveTo(to);
    } else if (e.key === " " && checks) {
      e.preventDefault();
      toggle(it.id, !selected.has(it.id), e.shiftKey);
    } else if (e.key === "Enter" && onRowAction) {
      e.preventDefault();
      setCurrent(it.id);
      onRowAction(it.row);
    }
  };
  const onRowClick = (e: MouseEvent<HTMLDivElement>, it: Item<T>) => {
    if ((e.target as Element).closest(INTERACTIVE)) return;
    if (nav) return void onRowAction?.(it.row); // the click focused the cell
    setCurrent(it.id);
    if (interactive) e.currentTarget.focus({ preventScroll: true });
    onRowAction?.(it.row);
  };

  // ---- Cell navigation ----------------------------------------------------------------------------------------------
  // A cell is addressed by (ri, ci): ri is the index among the rows shown (-1 for the header row), ci the column's index
  // with the selection column first.
  const colKeys = checks ? [CHECK_KEY, ...columns.map((c) => c.key)] : columns.map((c) => c.key);
  const indexOf = useMemo(() => new Map(nav ? live.map((it, i) => [it.id, i]) : []), [list, nav]);
  const cellAt = (ri: number, ci: number) =>
    (ri < 0 ? head.current : els.current.get(live[ri]?.id))?.children[ci] as HTMLElement | undefined;
  /** Where a cell element is, or null for one that isn't navigable (a leaving row's, another table's). */
  const whereIs = (cell: Element) => {
    const row = cell.parentElement;
    if (!row || cell.closest(".data-table-grid") !== grid.current) return null;
    const ri = row === head.current ? -1 : indexOf.get(rowIdOf.current.get(row)!) ?? null;
    return ri === null ? null : { ri, ci: [...row.children].indexOf(cell) };
  };
  const setStop = (el: HTMLElement) => {
    const old = stop.current;
    if (old && old !== el) old.tabIndex = -1;
    if (el.tabIndex !== 0) el.tabIndex = 0;
    stop.current = el;
  };
  const note = (ri: number, ci: number) => {
    spot.current = { row: ri < 0 ? null : live[ri].id, col: colKeys[ci] };
    lastAt.current = { ri, ci };
  };
  /** The active cell, or where it would be: its column by key, its row by id, else the same place, else the first row. */
  const resolve = () => {
    const a = spot.current;
    const keyAt = a ? colKeys.indexOf(a.col) : 0;
    const ci = keyAt >= 0 ? keyAt : Math.min(lastAt.current.ci, colKeys.length - 1);
    if (loading || !live.length) return cellAt(-1, ci); // the row is remembered for when rows come back
    const ri = !a ? 0 : a.row === null ? -1 : indexOf.get(a.row) ?? Math.min(lastAt.current.ri, live.length - 1);
    note(ri, ci);
    return cellAt(ri, ci);
  };
  const go = (ri: number, ci: number) => {
    const cell = cellAt(Math.max(-1, Math.min(loading ? -1 : live.length - 1, ri)), Math.max(0, Math.min(colKeys.length - 1, ci)));
    const at = cell && whereIs(cell);
    if (!at) return;
    note(at.ri, at.ci);
    const s = stopOf(cell);
    setStop(s);
    s.focus({ preventScroll: true });
    reveal(root.current, cell, at.ri >= 0);
  };
  /** Shift+↑/↓ from row `from` to row `to`: the rows from the anchor to `to` are selected; the row left, if now outside, isn't. */
  const extend = (from: number, to: number) => {
    if (from === to) return;
    const next = new Set(selected);
    let a = anchor.current !== null ? indexOf.get(anchor.current) : undefined;
    if (a === undefined) {
      a = from;
      anchor.current = live[from].id;
    }
    const lo = Math.min(a, to), hi = Math.max(a, to);
    for (let i = lo; i <= hi; i++) next.add(live[i].id);
    if (from < lo || from > hi) next.delete(live[from].id);
    setSelected(next);
  };
  const sortAt = (ci: number) => {
    const c = columns[ci - (checks ? 1 : 0)];
    if (c?.sortable) changeSort(c.key);
  };
  const onGridFocus = (e: FocusEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement, cell = t.closest<HTMLElement>(CELL), at = cell && whereIs(cell);
    if (!at) return;
    // A click on a built-in control (sort button, selection checkbox) focuses it: the cell operates it, so the cell takes
    // focus and arrow keys go on working. A click beside a cell's only widget: the widget is the stop.
    if (t !== cell && t.closest(".data-table-sort, .data-table-check")) return cell.focus();
    const s = stopOf(cell);
    if (t === cell && s !== cell) return s.focus();
    note(at.ri, at.ci);
    setStop(s);
  };
  const onGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.altKey) return;
    const t = e.target as HTMLElement, cell = t.closest<HTMLElement>(CELL), at = cell && whereIs(cell);
    if (!at) return;
    const proxy = t !== cell && stopOf(cell) === t;
    if (t !== cell && !proxy) {
      const ws = widgetsOf(cell), i = ws.findIndex((w) => w.contains(t));
      // Not in one of the cell's widgets (a menu or a list a widget opened, which sits in the cell): its keys are its own,
      // Escape and Tab included (a cancelled Escape wouldn't close the popover). A widget whose popup is open lets the
      // browser's Escape close that first.
      if (i < 0 || (e.key === "Escape" && t.getAttribute("aria-expanded") === "true")) return;
      // Inside the cell's widgets: Escape or F2 goes back to the cell, Tab cycles through them; the rest is theirs.
      if (e.key === "Escape" || e.key === "F2") {
        e.preventDefault();
        e.stopPropagation();
        cell.focus();
      } else if (e.key === "Tab") {
        e.preventDefault();
        ws[(i + (e.shiftKey ? -1 : 1) + ws.length) % ws.length]?.focus();
      }
      return;
    }
    const { ri, ci } = at, last = live.length - 1, end = colKeys.length - 1, ctrl = e.ctrlKey || e.metaKey;
    const step = isRtl(root.current) ? -1 : 1;
    const page = () => pageSize(root.current, head.current, cellAt(Math.max(0, ri), 0)?.parentElement);
    const moves: Record<string, () => [number, number]> = {
      ArrowRight: () => [ri, ci + step], ArrowLeft: () => [ri, ci - step], ArrowDown: () => [ri + 1, ci], ArrowUp: () => [ri - 1, ci],
      Home: () => (ctrl ? [-1, 0] : [ri, 0]), End: () => (ctrl ? [last, end] : [ri, end]),
      PageDown: () => [Math.min(last, ri + page()), ci], PageUp: () => [ri < 0 ? -1 : Math.max(0, ri - page()), ci],
    };
    if (Object.hasOwn(moves, e.key)) {
      e.preventDefault();
      const [r, c] = moves[e.key]();
      if (e.shiftKey && checks && ri >= 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) extend(ri, Math.max(0, Math.min(last, r)));
      go(r, c);
      return;
    }
    if (proxy) return; // Enter, Space and the rest are the widget's
    if (e.key === " ") {
      e.preventDefault(); // no scrolling
      if (ri >= 0 && checks) toggle(live[ri].id, !selected.has(live[ri].id), e.shiftKey);
      else if (ri < 0 && checks && ci === 0) {
        if (!loading && live.length) toggleAll();
      } else if (ri < 0) sortAt(ci);
    } else if (e.key === "Enter" || e.key === "F2") {
      // A sortable header keeps Enter for sorting: its resize handle is entered with F2.
      const sorts = ri < 0 && !!columns[ci - (checks ? 1 : 0)]?.sortable;
      const ws = widgetsOf(cell).filter((w) => !(e.key === "Enter" && sorts && w.matches(".data-table-resizer")));
      if (ws.length) {
        e.preventDefault();
        ws[0].focus();
      } else if (e.key === "Enter" && ri < 0) {
        e.preventDefault();
        sortAt(ci);
      } else if (e.key === "Enter" && onRowAction) {
        e.preventDefault();
        onRowAction(live[ri].row);
      }
    }
  };
  // After every commit: widgets in cells leave the Tab order, and exactly one element holds tabindex="0", the focused
  // cell's stop or else the active one's. Focus that a commit dropped (a sort re-inserting the focused row, loading
  // replacing the rows) goes back to it.
  useLayoutEffect(() => {
    const g = grid.current;
    if (!nav || !g) return;
    for (const w of g.querySelectorAll<HTMLElement>(WIDGETS))
      if (w !== stop.current && w.getAttribute("tabindex") !== "-1" && !aside(w, w.closest(CELL)!)) w.tabIndex = -1;
    const doc = g.ownerDocument, focused = doc.activeElement;
    const inside = focused && g.contains(focused) ? focused.closest<HTMLElement>(CELL) : null, at = inside && whereIs(inside);
    if (at) note(at.ri, at.ci);
    const cell = at ? inside : resolve();
    if (!cell) return;
    const s = stopOf(cell);
    setStop(s);
    if (!at && hadFocus.current && (!focused || focused === doc.body)) s.focus({ preventScroll: true });
  });
  // Row navigation: rows that loading replaced hand focus to the grid, and when they are in again, to the row that had it
  // (or the current one). (A row a sort re-inserts keeps it: React refocuses an element its commit moved.)
  useLayoutEffect(() => {
    const g = grid.current;
    if (nav || !g) return;
    const doc = g.ownerDocument, focused = doc.activeElement, was = focusedEl.current;
    focusedEl.current = null;
    if (loading && was && !was.isConnected && (!focused || focused === doc.body)) {
      const row = was.closest(".data-table-row"); // still its ancestor: the row was removed whole
      lostRow.current = row ? rowIdOf.current.get(row) ?? null : null;
      parked.current = true;
      return focusHere(g);
    }
    if (!parked.current || loading || listPending.current) return;
    parked.current = false;
    if (focused !== g) return; // focus moved on while loading
    const id = lostRow.current !== null && liveIds.includes(lostRow.current) ? lostRow.current : focusId;
    const el = interactive && id !== undefined ? els.current.get(id) : undefined;
    if (!el) return;
    setCurrent(id);
    el.focus({ preventScroll: true });
  });

  // Grid tracks and the cumulative leading offsets of the pinned columns (inset-inline-start, so right to left pins right).
  // A resizable column's track is a variable on the root (`--data-table-w<i>`, falling back to its own track until it
  // is resized), so a resize writes one property there: no row renders, and the pins after it, which add it up, follow.
  const pinned = columns.some((c) => c.sticky);
  const trackOf = (c: Column<T>, i: number) => (c.resizable ? `var(${widthVar(i)}, ${track(c.width, c.sticky)})` : track(c.width, c.sticky));
  const tracks = [checks ? CHECK : null, ...columns.map(trackOf)].filter(Boolean).join(" ");
  const offsets: string[] = checks ? [CHECK] : [];
  const pins = columns.map((c, i) => {
    if (!c.sticky) return undefined;
    const start = offsets.length ? `calc(${offsets.join(" + ")})` : "0px";
    offsets.push(trackOf(c, i));
    return { "--data-table-pin": start } as CSSProperties;
  });
  const widthVars: Record<string, string> = {};
  columns.forEach((c, i) => {
    if (c.resizable && sizes[c.key] !== undefined) widthVars[widthVar(i)] = `${clampWidth(c, sizes[c.key])}px`;
  });
  // The root's width variables match the widths rendered, after every commit: a drag (or a held key) writes them directly,
  // and a controlled table that kept its old widths must get those back. `writtenVars` holds those written directly too,
  // so a column the app has no entry for, whose change it refused, gets its own track back.
  const writtenVars = useRef(new Set<string>());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    // The column being dragged or held keeps the width it shows until the change ends.
    const busy = drag.current ? widthVar(drag.current.i) : pending.current ? widthVar(pending.current.i) : null;
    for (const v of writtenVars.current) {
      if (v in widthVars || v === busy || !el.style.getPropertyValue(v)) continue;
      el.style.removeProperty(v);
      // Its handle still says the refused width.
      const cell = headCell(Number(v.slice(VAR_PREFIX.length))), sep = cell?.querySelector<HTMLElement>(".data-table-resizer");
      const w = cell ? Math.round(cell.getBoundingClientRect().width) : 0;
      if (sep && w > 0) showWidth(sep, w);
    }
    for (const [v, w] of Object.entries(widthVars)) if (v !== busy && el.style.getPropertyValue(v) !== w) el.style.setProperty(v, w);
    writtenVars.current = new Set(Object.keys(widthVars));
    if (busy) writtenVars.current.add(busy);
    // A handle whose column has no width yet (a flexible track) says how wide it is now.
    for (const sep of head.current?.querySelectorAll<HTMLElement>(".data-table-resizer:not([aria-valuenow])") ?? []) {
      const w = Math.round(sep.parentElement!.getBoundingClientRect().width);
      if (w > 0) showWidth(sep, w);
    }
  });

  // ---- Column resizing ------------------------------------------------------------------------------------------------
  // `i` is the column's index among the columns shown. A drag or a held key writes the root's variable and the handle's
  // aria values; the end of it commits the width (one render).
  const drag = useRef<{ i: number; key: string; x: number; w0: number; w: number; dir: number; id: number } | null>(null);
  const pending = useRef<{ i: number; key: string; w: number } | null>(null);
  const headCell = (i: number) => head.current?.children[i + +checks] as HTMLElement | undefined;
  const setWidth = (i: number, c: Column<T>, w: number, sep: HTMLElement) => {
    const px = clampWidth(c, w);
    root.current?.style.setProperty(widthVar(i), `${px}px`);
    writtenVars.current.add(widthVar(i));
    showWidth(sep, px);
    return px;
  };
  const commitWidth = (key: string, w: number) => {
    const next = { ...sizes, [key]: w };
    setOwnSizes(next); // also when controlled: the render puts back whatever `columnSizes` says
    onColumnSizeChange?.(next, key);
  };
  const onResizeDown = (e: PointerEvent<HTMLDivElement>, i: number, c: Column<T>) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection
    e.stopPropagation();
    const sep = e.currentTarget;
    sep.setPointerCapture?.(e.pointerId);
    sep.focus({ preventScroll: true });
    const w0 = headCell(i)?.getBoundingClientRect().width ?? 0;
    drag.current = { i, key: c.key, x: e.clientX, w0, w: w0, dir: isRtl(root.current) ? -1 : 1, id: e.pointerId };
    root.current?.setAttribute("data-resizing", "");
  };
  const onResizeMove = (e: PointerEvent<HTMLDivElement>, c: Column<T>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    d.w = setWidth(d.i, c, d.w0 + (e.clientX - d.x) * d.dir, e.currentTarget);
  };
  const endDrag = (cancel = false) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    root.current?.removeAttribute("data-resizing");
    if (cancel || Math.abs(d.w - d.w0) < 0.5) {
      // Put back what was rendered: the committed width, or the column's own track.
      const was = widthVars[widthVar(d.i)];
      if (was) root.current?.style.setProperty(widthVar(d.i), was);
      else root.current?.style.removeProperty(widthVar(d.i));
      const sep = headCell(d.i)?.querySelector<HTMLElement>(".data-table-resizer");
      if (sep) showWidth(sep, Math.round(headCell(d.i)!.getBoundingClientRect().width));
      return;
    }
    commitWidth(d.key, Math.round(d.w));
  };
  const commitKey = () => {
    const p = pending.current;
    pending.current = null;
    if (p) commitWidth(p.key, p.w);
  };
  const onResizeKey = (e: KeyboardEvent<HTMLDivElement>, i: number, c: Column<T>) => {
    if (e.key === "Escape" && drag.current) {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.releasePointerCapture?.(drag.current.id);
      return endDrag(true);
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // An arrow moves the edge that way: → widens in a left-to-right table, ← in a right-to-left one.
    const grow = isRtl(root.current) ? "ArrowLeft" : "ArrowRight", shrink = grow === "ArrowRight" ? "ArrowLeft" : "ArrowRight";
    const step = e.shiftKey ? 32 : 8;
    const now = pending.current?.key === c.key ? pending.current.w
      : sizes[c.key] !== undefined ? clampWidth(c, sizes[c.key])
      : Math.round(headCell(i)?.getBoundingClientRect().width ?? 0);
    const to = e.key === grow ? now + step : e.key === shrink ? now - step : e.key === "Home" ? -Infinity : e.key === "End" ? Infinity : null;
    if (to === null) return;
    e.preventDefault();
    pending.current = { i, key: c.key, w: setWidth(i, c, to, e.currentTarget) };
  };
  /** Double-click: as wide as the column's widest cell (header and rows shown), within its limits. */
  const fit = (i: number, c: Column<T>, sep: HTMLElement) => {
    const el = root.current;
    if (!el) return;
    // Each row is its own grid, so a max-content track sizes the column to that row's cell: measure them all at once.
    el.style.setProperty(widthVar(i), "max-content");
    let w = 0;
    for (const row of [head.current, ...els.current.values()]) {
      const cell = row?.children[i + +checks];
      if (cell) w = Math.max(w, cell.getBoundingClientRect().width);
    }
    commitWidth(c.key, setWidth(i, c, Math.ceil(w), sep));
  };
  const lastPinned = columns.findLastIndex((c) => c.sticky);
  const cellClass = (c: Column<T>, i: number) =>
    cx("data-table-cell", c.align === "end" && "data-table-end", c.align === "center" && "data-table-center", c.sticky && "data-table-sticky", i === lastPinned && "data-table-edge");
  const checkClass = cx("data-table-cell data-table-checkcell", pinned && "data-table-sticky");
  const nameOf = (row: T) => rowLabel?.(row) ?? String(valueOf(row, columns[0]?.key ?? "") ?? "");
  const cellRole = interactive ? "gridcell" : "cell";
  const anySortable = columns.some((c) => c.sortable);
  const isEmpty = !loading && live.length === 0;
  let n = 0; // rows shown so far, for aria-rowindex

  // Nothing inside to focus (no sort buttons, no row stop): the scroller itself takes Tab, but only when it scrolls.
  const needsStop = !nav && !anySortable && !(interactive && !loading && live.length > 0);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!needsStop || !el) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (grid.current) ro.observe(grid.current);
    return () => ro.disconnect();
  }, [needsStop]);
  const scrollStop = needsStop && overflows;

  // The empty state's content mounts afresh each time it opens, so its status region announces it. (It stays while
  // fading out, and a table that starts empty is not announced: that's the page's content, not news.)
  const [emptyNow, setEmptyNow] = useState(isEmpty);
  const [emptyKey, setEmptyKey] = useState(0);
  if (isEmpty !== emptyNow) {
    setEmptyNow(isEmpty);
    if (isEmpty) setEmptyKey((k) => k + 1);
  }

  return (
    <div
      ref={rootRef}
      className={cx("data-table", className)}
      data-density={density}
      data-navigation={nav ? "cell" : undefined}
      // Cell navigation is one Tab stop, the active cell: Firefox would make the scroller a second one (it puts scroll
      // containers in the Tab order even when they hold focusable things).
      tabIndex={scrollStop ? 0 : nav ? -1 : undefined}
      role={scrollStop && (ariaLabel || ariaLabelledby) ? "group" : undefined}
      aria-label={scrollStop ? ariaLabel : undefined}
      aria-labelledby={scrollStop ? ariaLabelledby : undefined}
      style={{ ...style, ...widthVars, "--data-table-cols": tracks } as CSSProperties}
      onScroll={(e) => {
        const el = e.currentTarget;
        el.toggleAttribute("data-scrolled-x", el.scrollLeft !== 0); // negative right to left
        el.toggleAttribute("data-scrolled-y", el.scrollTop > 0);
        onScroll?.(e);
      }}
      {...rest}
    >
      <div
        ref={grid}
        className="data-table-grid"
        role={interactive || nav ? "grid" : "table"}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-multiselectable={checks || undefined}
        aria-busy={loading || undefined}
        aria-rowcount={nav && !loading ? live.length + 1 : undefined}
        aria-colcount={nav ? colKeys.length : undefined}
        onFocus={nav ? onGridFocus : undefined}
        onKeyDown={nav ? onGridKeyDown : undefined}
      >
        <div ref={head} className="data-table-head" role="row" aria-rowindex={nav ? 1 : undefined}>
          {checks && (
            <div className={checkClass} role="columnheader" tabIndex={nav ? -1 : undefined} aria-colindex={nav ? 1 : undefined}>
              <label className="data-table-check">
                <input ref={allBox} type="checkbox" className="choice-input" tabIndex={nav ? -1 : undefined} aria-label={selectAllLabel} checked={all} disabled={loading || !live.length} onChange={toggleAll} />
                {CHECK_BOX}
              </label>
            </div>
          )}
          {columns.map((c, i) => (
            <div
              key={c.key}
              className={cellClass(c, i)}
              role="columnheader"
              aria-sort={sort?.key === c.key && c.sortable ? sort.direction : undefined}
              tabIndex={nav ? -1 : undefined}
              aria-colindex={nav ? i + 1 + +checks : undefined}
              style={pins[i]}
            >
              {c.sortable ? (
                <button type="button" className="data-table-sort" tabIndex={nav ? -1 : undefined} onClick={() => changeSort(c.key)}>
                  <span className="data-table-text">{c.header}</span>
                  <Arrow />
                </button>
              ) : (
                <span className="data-table-text">{c.header}</span>
              )}
              {c.resizable && (() => {
                const { min, max } = limits(c);
                const w = sizes[c.key] !== undefined ? clampWidth(c, sizes[c.key]) : typeof c.width === "number" ? c.width : undefined;
                const resizeKey = (k: string) => k === "ArrowLeft" || k === "ArrowRight" || k === "Home" || k === "End";
                return (
                  <div
                    className="data-table-resizer"
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={resizeLabel(columnName(c))}
                    aria-valuenow={w}
                    aria-valuetext={w === undefined ? undefined : `${w}px`}
                    aria-valuemin={min}
                    aria-valuemax={max}
                    tabIndex={nav ? -1 : 0}
                    onPointerDown={(e) => onResizeDown(e, i, c)}
                    onPointerMove={(e) => onResizeMove(e, c)}
                    onPointerUp={() => endDrag()}
                    onPointerCancel={() => endDrag(true)}
                    onLostPointerCapture={() => endDrag()}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => fit(i, c, e.currentTarget)}
                    onKeyDown={(e) => onResizeKey(e, i, c)}
                    // A flexible column's width moves with the table's: say the current one when it is reached.
                    onFocus={(e) => {
                      const now = w === undefined && headCell(i)?.getBoundingClientRect().width;
                      if (now) showWidth(e.currentTarget, Math.round(now));
                    }}
                    // Held keys repeat: the run ends when the key comes up (or focus leaves mid-press).
                    onKeyUp={(e) => resizeKey(e.key) && commitKey()}
                    onBlur={commitKey}
                  />
                );
              })()}
            </div>
          ))}
        </div>
        {loading ? (
          <div className="data-table-skeleton" aria-hidden>
            {Array.from({ length: loadingRows }, (_, r) => (
              <div key={r} className="data-table-skel">
                {checks && <div className={checkClass}><span className="data-table-bone" /></div>}
                {columns.map((c, i) => (
                  <div key={c.key} className={cellClass(c, i)} style={pins[i]}>
                    <span className="data-table-bone" style={{ "--w": `${40 + ((r * 37 + i * 23) % 45)}%` } as CSSProperties} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div ref={body} className="data-table-body" data-empty={isEmpty || undefined}>
            {list.map((it) => {
              const on = selected.has(it.id);
              const rowIndex = it.leaving ? undefined : n++;
              return (
                <div
                  key={it.id}
                  ref={(el) => {
                    if (!el) return;
                    els.current.set(it.id, el);
                    rowIdOf.current.set(el, it.id);
                    return () => {
                      if (els.current.get(it.id) === el) els.current.delete(it.id);
                    };
                  }}
                  className="data-table-row"
                  role="row"
                  aria-selected={checks && !it.leaving ? on : undefined}
                  aria-current={(!nav && it.id === cur) || undefined}
                  aria-rowindex={nav && rowIndex !== undefined ? rowIndex + 2 : undefined}
                  aria-hidden={it.leaving || undefined}
                  inert={it.leaving || undefined}
                  data-leaving={it.leaving || undefined}
                  data-action={onRowAction ? "" : undefined}
                  tabIndex={!nav && interactive && !it.leaving ? (it.id === focusId ? 0 : -1) : undefined}
                  onClick={(e) => onRowClick(e, it)}
                  onKeyDown={nav ? undefined : (e) => onRowKeyDown(e, it)}
                  onFocus={nav ? undefined : (e) => e.target === e.currentTarget && cur === null && setCurrent(it.id)}
                >
                  {checks && (
                    <div className={checkClass} role={nav ? "gridcell" : cellRole} tabIndex={nav ? -1 : undefined} aria-colindex={nav ? 1 : undefined}>
                      <label
                        className="data-table-check"
                        onMouseDown={(e) => {
                          shift.current = e.shiftKey;
                          if (e.shiftKey) e.preventDefault(); // no text selection across the range
                        }}
                      >
                        <input
                          type="checkbox"
                          className="choice-input"
                          tabIndex={-1}
                          aria-label={selectRowLabel(nameOf(it.row))}
                          checked={on}
                          onChange={(e) => {
                            const range = (e.nativeEvent as globalThis.MouseEvent).shiftKey || shift.current;
                            shift.current = false;
                            toggle(it.id, e.currentTarget.checked, range);
                          }}
                        />
                        {CHECK_BOX}
                      </label>
                    </div>
                  )}
                  {columns.map((c, i) => (
                    <div
                      key={c.key}
                      className={cellClass(c, i)}
                      role={nav ? "gridcell" : cellRole}
                      tabIndex={nav ? -1 : undefined}
                      aria-colindex={nav ? i + 1 + +checks : undefined}
                      style={pins[i]}
                    >
                      <span className="data-table-text">{c.cell ? c.cell(it.row) : String(valueOf(it.row, c.key) ?? "")}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* Mounted while loading too, so a load that ends empty is announced. */}
      <div className="data-table-empty" role="status" data-state={isEmpty ? "open" : "closed"} aria-hidden={!isEmpty || undefined} inert={!isEmpty || undefined}>
        <Fragment key={emptyKey}>{empty}</Fragment>
      </div>
    </div>
  );
}

DataTable.ColumnsMenu = DataTableColumnsMenu;
