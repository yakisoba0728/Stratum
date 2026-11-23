import { useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { reducedMotion } from "../internal/motion.js";
import { useDocumentLang } from "../internal/platform.js";
import { canAnimate, ms, OUT, play } from "./play.js";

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
  /** Ascending comparator; defaults to comparing `row[key]` (numbers, dates, then text collated in `locale`, numeric). */
  sort?: (a: T, b: T) => number;
  /** Grid track: px number or any track ("minmax(200px, 1fr)"). Default `minmax(120px, 1fr)`; sticky columns default 160px. */
  width?: number | string;
  /** Pins the column to the leading edge while scrolling sideways. Use on leading columns with a fixed `width`. */
  sticky?: boolean;
}

export interface DataTableProps<T> extends Omit<ComponentProps<"div">, "children"> {
  columns: readonly Column<T>[];
  rows: readonly T[];
  getRowId: (row: T) => RowId;
  sort?: SortState | null;
  defaultSort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  /** Collation for sorting text. Default: the page's `<html lang>`, else "ko". */
  locale?: string | string[];
  /** Shows a checkbox column. Implied by `selected`, `defaultSelected` or `onSelectedChange`. */
  selectable?: boolean;
  selected?: ReadonlySet<RowId>;
  defaultSelected?: Iterable<RowId>;
  onSelectedChange?: (selected: Set<RowId>) => void;
  /** Row click or Enter on the current row. */
  onRowAction?: (row: T) => void;
  /** Shown when there are no rows (and not loading). */
  empty?: ReactNode;
  /** Skeleton rows with a sheen in place of the rows. */
  loading?: boolean;
  loadingRows?: number;
  density?: "comfortable" | "compact";
  /** The row's name for its checkbox ("김하늘" → "김하늘 선택"). Defaults to the first column's value. */
  rowLabel?: (row: T) => string;
  selectAllLabel?: string;
  selectRowLabel?: (name: string) => string;
}

type Item<T> = { id: RowId; row: T; leaving: boolean };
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
const CHECK = "var(--data-table-check)";
const INTERACTIVE = "a, button, input, select, textarea, label, [contenteditable]";

/** Leaving rows stay right after the row they followed, so they fold away in place. */
function merge<T>(prev: Item<T>[], next: Item<T>[]): Item<T>[] {
  const ids = new Set(next.map((i) => i.id));
  const after = new Map<RowId | null, Item<T>[]>();
  let anchor: RowId | null = null;
  for (const it of prev) {
    if (ids.has(it.id)) anchor = it.id;
    else after.set(anchor, [...(after.get(anchor) ?? []), it.leaving ? it : { ...it, leaving: true }]);
  }
  const out = [...(after.get(null) ?? [])];
  for (const it of next) out.push(it, ...(after.get(it.id) ?? []));
  return out;
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 7-7 7 7" /><path d="M12 19V5" /></svg>
);

export function DataTable<T>({
  columns, rows, getRowId, sort: sortProp, defaultSort = null, onSortChange, locale,
  selectable, selected: selectedProp, defaultSelected, onSelectedChange, onRowAction,
  empty = "표시할 항목이 없습니다.", loading = false, loadingRows = 6, density,
  rowLabel, selectAllLabel = "모두 선택", selectRowLabel = (name) => `${name} 선택`,
  className, style, onScroll, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, ...rest
}: DataTableProps<T>) {
  const [ownSort, setOwnSort] = useState(defaultSort);
  const sort = sortProp !== undefined ? sortProp : ownSort;
  const [ownSelected, setOwnSelected] = useState<ReadonlySet<RowId>>(() => new Set(defaultSelected ?? []));
  const selected = selectedProp ?? ownSelected;
  const checks = selectable ?? (selectedProp !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined);
  const interactive = checks || !!onRowAction;
  const [current, setCurrent] = useState<RowId | null>(null);
  const anchor = useRef<RowId | null>(null);
  const shift = useRef(false);
  const pageLang = useDocumentLang();
  const sortLocale = locale ?? (pageLang || "ko");

  const sortedItems = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    let out = rows as readonly T[];
    if (sort && col) {
      const collator = collatorFor(sortLocale);
      const cmp = col.sort ?? ((a: T, b: T) => compareValues(collator, valueOf(a, col.key), valueOf(b, col.key)));
      const dir = sort.direction === "descending" ? -1 : 1;
      out = [...rows].sort((a, b) => dir * cmp(a, b));
    }
    return out.map((row) => ({ id: getRowId(row), row, leaving: false }));
    // getRowId is read fresh whenever rows, columns or the sort change; it rarely changes on its own.
  }, [rows, sort?.key, sort?.direction, columns, String(sortLocale)]);

  // Rendered order and membership, including rows still folding away.
  const [list, setList] = useState<Item<T>[]>(sortedItems);
  const listRef = useRef(list);
  const els = useRef(new Map<RowId, HTMLDivElement>());
  const body = useRef<HTMLDivElement>(null);
  const first = useRef<Map<RowId, Snap> | null>(null);
  const leaveTok = useRef(new WeakMap<Element, number>());
  const wasLoading = useRef(loading);
  const listPending = useRef(false);
  const staggerDue = useRef(false);

  useLayoutEffect(() => {
    listRef.current = list;
  });

  // A: the DOM still shows the old order. Measure where every row is right now (mid-glide, half folded) before it changes.
  useLayoutEffect(() => {
    const prev = listRef.current;
    // While loading, and in the commit that ends it, rows swap in quietly (the stagger below brings them in).
    const quiet = loading || wasLoading.current;
    const next = quiet ? sortedItems : merge(prev, sortedItems);
    const sameOrder = next.length === prev.length && next.every((it, i) => it.id === prev[i].id && it.leaving === prev[i].leaving);
    if (sameOrder && next.every((it, i) => it.row === prev[i].row)) return;
    if (!sameOrder && !quiet && body.current) {
      const top0 = body.current.getBoundingClientRect().top;
      const snap = new Map<RowId, Snap>();
      for (const it of prev) {
        const el = els.current.get(it.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        snap.set(it.id, { top: r.top - top0, h: r.height, op: canAnimate() ? +getComputedStyle(el).opacity : 1, leaving: it.leaving });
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
    const gone: RowId[] = [];
    const finish = (id: RowId) => setList((l) => l.filter((i) => !(i.leaving && i.id === id)));
    const motion = canAnimate();
    if (snap && motion && body.current) {
      const still = reducedMotion();
      const top0 = body.current.getBoundingClientRect().top;
      const fast = ms("--dur"), slow = ms("--dur-slow"), out = OUT();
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
        const dy = s.top - (el.getBoundingClientRect().top - top0);
        return Math.abs(dy) > 0.5 ? [{ el, dy }] : [];
      });
      for (const { el } of placed) el.style.height = "";

      for (const { el, dy } of moves) {
        play(el, "flip", [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: Math.min(slow * 1.45, slow * 0.95 + Math.abs(dy) / 12), easing: out });
      }
      for (const { el, s, it } of placed) {
        if (it.leaving) {
          if (!s) { gone.push(it.id); continue; }
          const tok = (leaveTok.current.get(el) ?? 0) + 1;
          leaveTok.current.set(el, tok);
          const d = still ? fast : slow * 0.7;
          const a = still
            ? play(el, "fade", [{ opacity: s.op }, { opacity: 0 }], { duration: d, easing: out, fill: "forwards" })
            : play(el, "fold", [{ height: `${s.h}px`, opacity: s.op }, { opacity: 0, offset: 0.55 }, { height: "0px", opacity: 0 }], { duration: d, easing: out, fill: "forwards" });
          const done = () => leaveTok.current.get(el) === tok && finish(it.id);
          a.finished.then(done, () => {});
          setTimeout(done, d + 120); // a hidden tab may never finish the animation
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
    for (const it of list) if (it.leaving && (!motion || !els.current.has(it.id))) gone.push(it.id);
    if (gone.length) setList((l) => l.filter((i) => !(i.leaving && gone.includes(i.id))));
  }, [list]);

  // Rows arrive top to bottom, a short step apart, when loading ends (after any rows that came with it are in).
  useLayoutEffect(() => {
    if (wasLoading.current && !loading) staggerDue.current = true;
    wasLoading.current = loading;
    if (!staggerDue.current || loading || listPending.current) return;
    staggerDue.current = false;
    if (canAnimate()) {
      const still = reducedMotion(), rise = ms("--rise");
      list.filter((i) => !i.leaving).forEach((it, i) => {
        const el = els.current.get(it.id);
        if (!el) return;
        play(el, "fade", still ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateY(${rise}px)` }, { opacity: 1, transform: "none" }],
          { duration: ms("--dur") * 1.33, delay: Math.min(i, 8) * ms("--stagger"), easing: OUT(), fill: "backwards" });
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
    setCurrent(it.id);
    if (interactive) e.currentTarget.focus({ preventScroll: true });
    onRowAction?.(it.row);
  };

  // Grid tracks and the cumulative left offsets of the pinned columns.
  const pinned = columns.some((c) => c.sticky);
  const tracks = [checks ? CHECK : null, ...columns.map((c) => track(c.width, c.sticky))].filter(Boolean).join(" ");
  const offsets: string[] = checks ? [CHECK] : [];
  const lefts = columns.map((c) => {
    if (!c.sticky) return undefined;
    const left = offsets.length ? `calc(${offsets.join(" + ")})` : "0px";
    offsets.push(track(c.width, true));
    return left;
  });
  const lastPinned = columns.findLastIndex((c) => c.sticky);
  const cellClass = (c: Column<T>, i: number) =>
    cx("data-table-cell", c.align === "end" && "data-table-end", c.align === "center" && "data-table-center", c.sticky && "data-table-sticky", i === lastPinned && "data-table-edge");
  const checkClass = cx("data-table-cell data-table-checkcell", pinned && "data-table-sticky", checks && lastPinned < 0 && pinned && "data-table-edge");
  const nameOf = (row: T) => rowLabel?.(row) ?? String(valueOf(row, columns[0]?.key ?? "") ?? "");
  const cellRole = interactive ? "gridcell" : "cell";
  const anySortable = columns.some((c) => c.sortable);
  const isEmpty = !loading && live.length === 0;

  return (
    <div
      className={cx("data-table", className)}
      data-density={density}
      tabIndex={anySortable || (interactive && !loading && live.length > 0) ? undefined : 0}
      style={{ ...style, "--data-table-cols": tracks } as CSSProperties}
      onScroll={(e) => {
        const el = e.currentTarget;
        el.toggleAttribute("data-scrolled-x", el.scrollLeft > 0);
        el.toggleAttribute("data-scrolled-y", el.scrollTop > 0);
        onScroll?.(e);
      }}
      {...rest}
    >
      <div
        className="data-table-grid"
        role={interactive ? "grid" : "table"}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-multiselectable={checks || undefined}
        aria-busy={loading || undefined}
      >
        <div className="data-table-head" role="row">
          {checks && (
            <div className={checkClass} role="columnheader" style={pinned ? { left: 0 } : undefined}>
              <label className="data-table-check">
                <input ref={allBox} type="checkbox" aria-label={selectAllLabel} checked={all} disabled={loading || !live.length} onChange={toggleAll} />
              </label>
            </div>
          )}
          {columns.map((c, i) => (
            <div key={c.key} className={cellClass(c, i)} role="columnheader" aria-sort={sort?.key === c.key && c.sortable ? sort.direction : undefined} style={c.sticky ? { left: lefts[i] } : undefined}>
              {c.sortable ? (
                <button type="button" className="data-table-sort" onClick={() => changeSort(c.key)}>
                  <span className="data-table-text">{c.header}</span>
                  <Arrow />
                </button>
              ) : (
                <span className="data-table-text">{c.header}</span>
              )}
            </div>
          ))}
        </div>
        {loading ? (
          <div className="data-table-skeleton" aria-hidden>
            {Array.from({ length: loadingRows }, (_, r) => (
              <div key={r} className="data-table-skel">
                {checks && <div className={checkClass} style={pinned ? { left: 0 } : undefined}><span className="data-table-bone" /></div>}
                {columns.map((c, i) => (
                  <div key={c.key} className={cellClass(c, i)} style={c.sticky ? { left: lefts[i] } : undefined}>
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
              return (
                <div
                  key={it.id}
                  ref={(el) => {
                    if (!el) return;
                    els.current.set(it.id, el);
                    return () => {
                      if (els.current.get(it.id) === el) els.current.delete(it.id);
                    };
                  }}
                  className="data-table-row"
                  role="row"
                  aria-selected={checks && !it.leaving ? on : undefined}
                  aria-current={it.id === cur || undefined}
                  aria-hidden={it.leaving || undefined}
                  inert={it.leaving || undefined}
                  data-leaving={it.leaving || undefined}
                  data-action={onRowAction ? "" : undefined}
                  tabIndex={interactive && !it.leaving ? (it.id === focusId ? 0 : -1) : undefined}
                  onClick={(e) => onRowClick(e, it)}
                  onKeyDown={(e) => onRowKeyDown(e, it)}
                  onFocus={(e) => e.target === e.currentTarget && cur === null && setCurrent(it.id)}
                >
                  {checks && (
                    <div className={checkClass} role={cellRole} style={pinned ? { left: 0 } : undefined}>
                      <label
                        className="data-table-check"
                        onMouseDown={(e) => {
                          shift.current = e.shiftKey;
                          if (e.shiftKey) e.preventDefault(); // no text selection across the range
                        }}
                      >
                        <input
                          type="checkbox"
                          tabIndex={-1}
                          aria-label={selectRowLabel(nameOf(it.row))}
                          checked={on}
                          onChange={(e) => {
                            const range = (e.nativeEvent as globalThis.MouseEvent).shiftKey || shift.current;
                            shift.current = false;
                            toggle(it.id, e.currentTarget.checked, range);
                          }}
                        />
                      </label>
                    </div>
                  )}
                  {columns.map((c, i) => (
                    <div key={c.key} className={cellClass(c, i)} role={cellRole} style={c.sticky ? { left: lefts[i] } : undefined}>
                      <span className="data-table-text">{c.cell ? c.cell(it.row) : String(valueOf(it.row, c.key) ?? "")}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {!loading && (
        <div className="data-table-empty" data-state={isEmpty ? "open" : "closed"} aria-hidden={!isEmpty || undefined} inert={!isEmpty || undefined}>
          {empty}
        </div>
      )}
    </div>
  );
}
