import {
  Children, createContext, Fragment, isValidElement, useContext, useEffect, useId, useRef, useState,
  type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { inlineStep, isRtl } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { splitterMessages } from "./messages.js";

export interface SplitterProps extends Omit<ComponentProps<"div">, "children" | "onChange"> {
  /** horizontal (default): panels side by side, the handles upright. vertical: panels stacked. */
  orientation?: "horizontal" | "vertical";
  /** Every panel's size in percent of the room the handles leave (controlled). Same order and count as the panels. */
  sizes?: number[];
  /** The starting sizes, e.g. ones saved from `onSizesCommit`; otherwise each panel's `defaultSize` (a double-click still
   * returns a pair to those). */
  defaultSizes?: number[];
  /** On every change while a handle moves (drag, key, double-click, collapse). */
  onSizesChange?: (sizes: number[]) => void;
  /** Once a change ends (pointer released, key let go, a double-click reset): the moment to save the sizes. */
  onSizesCommit?: (sizes: number[]) => void;
  /** How far one arrow key moves a handle, in percent (default 2; with Shift five times as far). */
  keyboardStep?: number;
  /** SplitterPanel elements (Splitter.Panel); a handle goes between each two. */
  children: ReactNode;
}

export interface SplitterPanelProps extends ComponentProps<"div"> {
  /** Starting size in percent; panels without one share what the others leave. */
  defaultSize?: number;
  /** Smallest size in percent (default 0). */
  minSize?: number;
  /** Largest size in percent (default 100). */
  maxSize?: number;
  /** It can collapse: dragged past half its minimum it snaps to `collapsedSize`, and Enter on its handle collapses it and
   * brings it back. */
  collapsible?: boolean;
  /** Its size while collapsed, in percent (default 0: gone, and inert). */
  collapsedSize?: number;
  /** The panel's name, which also names the handle after it (WAI-ARIA window splitter). Default "크기 조절" / "Resize". */
  label?: string;
  /** When it collapses or comes back (by the user or through `sizes`). */
  onCollapsedChange?: (collapsed: boolean) => void;
}

interface Spec { min: number; max: number; collapsible: boolean; collapsed: number; size?: number }
const round = (x: number) => Math.round(x * 100) / 100;
const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

function specOf(props: SplitterPanelProps): Spec {
  const min = clamp(props.minSize ?? 0, 0, 100);
  return { min, max: clamp(props.maxSize ?? 100, min, 100), collapsible: !!props.collapsible, collapsed: clamp(props.collapsedSize ?? 0, 0, min), size: props.defaultSize };
}
/** Whether a panel sits at its collapsed size (and has one to sit at). */
const isCollapsed = (size: number, s: Spec) => s.collapsible && s.min > s.collapsed && size <= s.collapsed + 0.01;

/** The sizes a splitter starts with: `defaultSizes` when they fit, else each panel's default, the rest shared; summing to 100. */
function startSizes(specs: Spec[], given?: number[]): number[] {
  const n = specs.length;
  if (!n) return [];
  let sizes: number[];
  if (given && given.length === n && given.every((x) => Number.isFinite(x) && x >= 0)) sizes = [...given];
  else {
    const set = specs.reduce((sum, s) => sum + (s.size ?? 0), 0);
    const open = specs.filter((s) => s.size === undefined).length;
    const share = open ? Math.max(0, 100 - set) / open : 0;
    sizes = specs.map((s) => s.size ?? share);
  }
  const total = sizes.reduce((a, b) => a + b, 0);
  return total > 0 ? sizes.map((x) => round((x / total) * 100)) : specs.map(() => round(100 / n));
}

/** A size the panel may take: collapsed (past half its minimum, when collapsible), else within min–max. */
function snap(x: number, s: Spec) {
  if (s.collapsible && s.min > s.collapsed && x < (s.collapsed + s.min) / 2) return s.collapsed;
  return clamp(x, s.min, s.max);
}

/**
 * Moves the handle between panels i and i + 1 so panel i grows by `delta` (shrinks when negative). Only that pair
 * changes, and its total stays; each side keeps to its limits, and a collapsible one snaps shut past half its minimum.
 */
function movePair(base: number[], i: number, delta: number, specs: Spec[]): number[] {
  const A = specs[i]!, B = specs[i + 1]!;
  const total = base[i]! + base[i + 1]!;
  let a = snap(base[i]! + delta, A);
  let b = total - a;
  const fit = snap(b, B);
  if (Math.abs(fit - b) > 0.001) {
    b = fit;
    a = total - b;
    // Both can't be satisfied (limits that don't add up): stay where it was.
    if (Math.abs(snap(a, A) - a) > 0.001) return base;
  }
  const next = [...base];
  next[i] = round(a);
  next[i + 1] = round(total - round(a));
  return next;
}

interface PanelState { id: string; size: number; collapsed: boolean }
const PanelContext = createContext<PanelState | null>(null);

/**
 * Panels side by side (or stacked) with a handle between each two that resizes the pair around it: a general layout
 * frame for editors, inspectors, mail and file browsers (SplitView is the list-and-detail one). Each handle is a
 * WAI-ARIA window splitter (`role="separator"`, its value the size of the panel before it): arrow keys move it (← → in a
 * row, mirrored right to left; ↑ ↓ in a column), Home and End go to that panel's limits, Enter collapses a collapsible
 * panel and brings it back; it is dragged with the pointer (grabbed over 24px) and a double-click puts the pair back to
 * its default sizes (the panels' `defaultSize`). Sizes are percentages of the room the handles leave, so the layout renders on the server as it
 * will on the client. Splitters nest: put one in a panel.
 */
function SplitterRoot({
  orientation = "horizontal", sizes: sizesProp, defaultSizes, onSizesChange, onSizesCommit, keyboardStep = 2,
  className, children, ref, ...rest
}: SplitterProps) {
  const labels = useMessages(splitterMessages);
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const panels = Children.toArray(children).filter((c): c is ReactElement<SplitterPanelProps> => isValidElement(c) && c.type === SplitterPanel);
  const specs = panels.map((p) => specOf(p.props));
  const defaults = () => startSizes(specs, defaultSizes);
  // What a double-click (and a collapsed panel with nowhere to go back to) returns to: the panels' own defaultSize
  // when they have any (defaultSizes is often a saved layout), else defaultSizes.
  const designed = () => (specs.some((s) => s.size !== undefined) ? startSizes(specs) : defaults());

  // Uncontrolled sizes; started over when panels come or go.
  const [own, setOwn] = useState(defaults);
  if (own.length !== panels.length) setOwn(defaults());
  const controlled = sizesProp !== undefined && sizesProp.length === panels.length;
  const sizes = controlled ? sizesProp : own.length === panels.length ? own : defaults();
  // The latest sizes asked for: several pointer moves can arrive before React renders.
  const latest = useRef(sizes);
  latest.current = sizes;
  // Where each collapsed panel was, so Enter brings it back there.
  const before = useRef(new Map<number, number>());
  // A run of changes (a drag, held keys): its sizes at the start and the last asked for, reported once when it ends.
  const run = useRef<{ from: number[]; to: number[] } | null>(null);

  const set = (next: number[]) => {
    if (same(next, latest.current)) return;
    // A panel that collapses remembers its size from before the run (a drag passes through smaller sizes on the way).
    next.forEach((x, i) => {
      const s = specs[i]!, from = run.current?.from[i];
      if (!isCollapsed(x, s) || isCollapsed(latest.current[i]!, s)) return;
      before.current.set(i, from !== undefined && !isCollapsed(from, s) ? from : latest.current[i]!);
    });
    latest.current = next;
    if (run.current) run.current.to = next;
    if (!controlled) setOwn(next);
    onSizesChange?.(next);
  };
  const start = () => void (run.current ??= { from: latest.current, to: latest.current });
  const commit = () => {
    const r = run.current;
    run.current = null;
    if (r && !same(r.from, r.to)) onSizesCommit?.(r.to);
  };

  // Drag: the move is measured from where the pointer went down, against the panels' room in px at that moment.
  const drag = useRef<{ i: number; x: number; y: number; from: number[]; px: number; rtl: boolean; handle: HTMLElement } | null>(null);
  const horizontal = orientation === "horizontal";
  const onDown = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    const el = root.current!;
    const room = [...el.children].filter((c) => c.classList.contains("splitter-panel"))
      .reduce((sum, c) => sum + (horizontal ? c.getBoundingClientRect().width : c.getBoundingClientRect().height), 0);
    drag.current = { i, x: e.clientX, y: e.clientY, from: latest.current, px: room || 1, rtl: horizontal && isRtl(el), handle: e.currentTarget };
    el.setAttribute("data-resizing", "");
    e.currentTarget.setAttribute("data-dragging", "");
    start();
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const moved = horizontal ? (e.clientX - d.x) * (d.rtl ? -1 : 1) : e.clientY - d.y;
    set(movePair(d.from, d.i, (moved / d.px) * 100, specs));
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current.handle.removeAttribute("data-dragging");
    drag.current = null;
    root.current?.removeAttribute("data-resizing");
    commit();
  };

  /** Panel i (or i + 1, when only that one can) collapsed, or brought back to where it was. */
  const toggle = (i: number) => {
    const cur = latest.current;
    const target = specs[i]!.collapsible ? i : specs[i + 1]!.collapsible ? i + 1 : -1;
    if (target < 0) return;
    const s = specs[target]!;
    const want = isCollapsed(cur[target]!, s) ? Math.max(s.min, before.current.get(target) ?? designed()[target]!) : s.collapsed;
    const delta = want - cur[target]!;
    set(movePair(cur, i, target === i ? delta : -delta, specs));
  };
  const resetPair = (i: number) => {
    const cur = latest.current, d = designed();
    const total = cur[i]! + cur[i + 1]!, share = d[i]! + d[i + 1]!;
    const want = share > 0 ? (total * d[i]!) / share : total / 2;
    start();
    set(movePair(cur, i, want - cur[i]!, specs));
    commit();
  };
  const RESIZE_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Enter"];
  const onKey = (i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const cur = latest.current;
    const step = horizontal
      ? inlineStep(e.key, e.currentTarget)
      : (({ ArrowDown: 1, ArrowUp: -1 }) as Record<string, number>)[e.key] ?? 0;
    if (step) {
      start();
      set(movePair(cur, i, step * keyboardStep * (e.shiftKey ? 5 : 1), specs));
    } else if (e.key === "Home" || e.key === "End") {
      // APG: Home gives the panel before the handle its smallest size, End its largest (the pair's limits apply).
      start();
      set(movePair(cur, i, (e.key === "Home" ? specs[i]!.min : specs[i]!.max) - cur[i]!, specs));
    } else if (e.key === "Enter") {
      start();
      toggle(i);
    } else return;
    e.preventDefault();
  };

  // Keep `before` honest when sizes change from outside (a controlled parent restoring saved sizes).
  useEffect(() => {
    sizes.forEach((x, i) => {
      if (!isCollapsed(x, specs[i]!)) before.current.delete(i);
    });
  });

  const ids = panels.map((p, i) => p.props.id ?? `${uid}p${i}`);
  return (
    <div ref={rootRef} className={cx("splitter", className)} data-orientation={orientation} {...rest}>
      {panels.map((panel, i) => {
        const size = sizes[i]!;
        const s = specs[i]!;
        let handle: ReactNode = null;
        if (i > 0) {
          const h = i - 1, A = specs[h]!, B = s, total = sizes[h]! + size;
          const lo = Math.max(A.collapsible ? A.collapsed : A.min, total - B.max);
          const hi = Math.min(A.max, total - (B.collapsible ? B.collapsed : B.min));
          const now = Math.round(sizes[h]!);
          handle = (
            <div
              className="splitter-handle"
              role="separator"
              tabIndex={0}
              aria-orientation={horizontal ? "vertical" : "horizontal"}
              aria-label={panels[h]!.props.label ?? labels.resize}
              aria-controls={ids[h]}
              aria-valuenow={now}
              aria-valuemin={Math.round(Math.min(lo, sizes[h]!))}
              aria-valuemax={Math.round(Math.max(hi, sizes[h]!))}
              aria-valuetext={`${now}%`}
              onPointerDown={onDown(h)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onLostPointerCapture={onUp}
              onDoubleClick={() => resetPair(h)}
              onKeyDown={onKey(h)}
              // Held keys repeat: the run ends when the key comes up (or focus leaves mid-press).
              onKeyUp={(e) => void (RESIZE_KEYS.includes(e.key) && commit())}
              onBlur={commit}
            >
              <span className="splitter-grip" />
            </div>
          );
        }
        return (
          <Fragment key={panel.key ?? i}>
            {handle}
            <PanelContext value={{ id: ids[i]!, size, collapsed: isCollapsed(size, s) }}>{panel}</PanelContext>
          </Fragment>
        );
      })}
    </div>
  );
}

/** One panel of a Splitter. Its size comes from the Splitter; its own props (and children) are yours. */
function SplitterPanel({
  defaultSize: _d, minSize: _min, maxSize: _max, collapsible: _c, collapsedSize: _cs, label: _l, onCollapsedChange,
  className, style, id: _id, ...rest
}: SplitterPanelProps) {
  const ctx = useContext(PanelContext);
  const collapsed = !!ctx?.collapsed;
  const was = useRef(collapsed);
  const report = useRef(onCollapsedChange);
  report.current = onCollapsedChange;
  useEffect(() => {
    if (was.current === collapsed) return;
    was.current = collapsed;
    report.current?.(collapsed);
  }, [collapsed]);
  const gone = !!ctx && ctx.size <= 0;
  return (
    <div
      id={ctx?.id ?? _id}
      className={cx("splitter-panel", className)}
      data-collapsed={collapsed ? "" : undefined}
      inert={gone || undefined}
      style={{ flexGrow: ctx?.size ?? 1, ...style }}
      {...rest}
    />
  );
}

export const Splitter = Object.assign(SplitterRoot, { Panel: SplitterPanel });
// Named too: a server component can't dot into a client component (Splitter.Panel), but it can import SplitterPanel.
export { SplitterPanel };
