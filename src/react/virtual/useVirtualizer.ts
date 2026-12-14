import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { reducedMotion } from "../internal/motion.js";

// The windowing engine under VirtualList, MessageList, LogViewer and ActivityFeed (and DataTable's `virtualize`).
// It keeps a size per item key (measured with one ResizeObserver, an estimate until then), the scroll position, and
// from those the range of items to render. Items are laid out in normal flow between two spacers (`before`, `after`:
// paddings on the element that holds them), so whatever renders looks right before anything is measured, on the
// server too. Three things keep the view still while sizes and data change under it:
//   - an item above the viewport that turns out bigger or smaller than its estimate moves the scroll position by the
//     difference (the browser's own scroll anchoring is off for the list: it would correct a second time);
//   - when the items change (a page of older messages prepended, events inserted at the top), the first item in view
//     stays where it was;
//   - `follow`: at the followed edge (the end for a chat or a log, the start for a feed), the view stays there as
//     items arrive and grow (streaming text), until the user scrolls away from it.
//
// Writing the scroll position ends a scroll the browser is animating: WebKit rolls one wheel turn as an animation,
// iOS's momentum is one, and Chromium and Firefox animate wheels too. Corrected at once, a wheel turn up through
// items not measured yet stopped at the first one measured (about 80px). So while the user scrolls (a wheel, a touch
// and its momentum: the scroll events that follow them), a correction for an item above the view is held instead:
// the leading spacer gives up (or takes) as much, which keeps what is in view still without touching the scroll
// position. Items are then laid out `defer` px before their offsets in the whole (`before`, each item's `start` and
// `totalSize` say where they are laid out now). When the scroll stops (`scrollend`; or no scroll event for a moment,
// where there is no scrollend, or the wheel didn't scroll), the spacer goes back and the scroll position moves by as
// much, before the next paint: one write, after the animation. The same rule in every engine (a write ends an
// animation in all of them).
//   Held only while it can be: at once if the leading spacer can't give up that much (more grown above the view than
// is left above the range: the view is nearly at the start, and the items would have to start above the list), if
// the space a held shrink leaves above the first item would come into view, and at the very end. Never held: a
// correction while no wheel or touch scroll is under way (the scrollbar dragged, a scroll from script), keyboard
// scrolling (a key ends the user's scroll and lets a held correction go), scrolls asked for (`scrollToIndex`,
// `scrollTo*`, a smooth seek to an edge: they let it go first), following an edge, staying at the very end, and
// anchoring when the items change (a page prepended: written at once, by as much as the item in view moved; a held
// correction stays held). Estimates on the high side hold best: a shrink waits until the very start, a growth only
// until the items left above can't take it.
//
// Put away (`display: none` on the scroller or above it: a tab panel, a collapsed section), the scroller has no box: it
// reads 0 for its size and scroll position, and every item measures 0. Taken as they came, the items measured so far
// were 0 tall and the range went to the top; when the box came back the browser put its scroll position back over
// items laid out shorter than they are, and the place was lost. So while there is no box the view is kept as it was last
// read (offset, viewport, margin), 0 sizes from items without a box aren't taken, and the scroller isn't written to: a
// scroll asked for meanwhile (following new items, anchoring, `scrollToIndex`) only moves the kept offset. When the box
// is back, the kept offset is written to it before anything else.

export type VirtualKey = string | number;

export interface VirtualItem {
  index: number;
  key: VirtualKey;
  /**
   * Offset from the start of the list, px: where the item is laid out now. While the user scrolls, a correction for an
   * item above the view may be held until the scroll stops; until then this is that much before its offset in the whole.
   */
  start: number;
  size: number;
  end: number;
  /**
   * Outside the rendered range, kept mounted (`keepMounted`: the focused item, the keyboard's current one). Place it
   * out of flow at `start` (VirtualList positions it absolutely inside the list).
   */
  kept: boolean;
}

export type VirtualAlign = "start" | "center" | "end" | "auto";
export interface VirtualScrollOptions {
  /** Where the item lands: start, center, end, or auto (only as far as it takes to show it). Default auto. */
  align?: VirtualAlign;
  /** smooth scrolls (at once under reduced motion). Default auto (at once). */
  behavior?: "auto" | "smooth";
}

export interface UseVirtualizerOptions {
  /** How many items there are. */
  count: number;
  /** A size (px) for items not measured yet: a number, or one per index. Default 40. Closer is smoother. */
  estimateSize?: number | ((index: number) => number);
  /**
   * A stable key per index (an id). Sizes are kept by key, so items that move (a prepend, a sort) keep theirs, and the
   * item in view is found again after the data changes. Default: the index. Keep the function stable (memoize it).
   */
  getItemKey?: (index: number) => VirtualKey;
  /** Items in a row (scrollLeft, widths) instead of a column. Right to left is read from the scroller. */
  horizontal?: boolean;
  /** Items rendered beyond each end of the viewport. Default 4. */
  overscan?: number;
  /** Scroll the page instead of an element (`scrollRef` is then not needed). */
  window?: boolean;
  /** false renders every item (still measured; follow and anchoring still apply). Default true. */
  enabled?: boolean;
  /**
   * The viewport size to assume before anything is measured: on the server and in the hydrating render. Without it,
   * `initialCount` items render instead.
   */
  initialRect?: { width: number; height: number };
  /** Items rendered before anything is measured, when there is no `initialRect`. Default 10. */
  initialCount?: number;
  /** Start at the end (a chat, a log): the first render shows the last items, and the view opens scrolled to the end. */
  initialAlign?: "start" | "end";
  /**
   * Stay at this edge while at it: items added or growing there keep it in view. Scrolling away from the edge stops
   * following; scrolling back resumes. Default none.
   */
  follow?: "start" | "end" | false;
  /** How close to an edge (px) counts as at it (`atStart`, `atEnd`, following). Default 24. */
  edgeThreshold?: number;
  /** Indices to keep rendered wherever the view is (out of flow when outside the range): the focused item. */
  keepMounted?: readonly number[];
  /**
   * Which items may hold the view still when the items change (default: all). The first one in view that may is kept
   * where it was. Say no for a heading that stays put while items are inserted after it (a feed's "today"), or the
   * view would stay with the heading and the items being read would be pushed down.
   */
  anchorable?: (key: VirtualKey) => boolean;
  /** The first items came into view (load older). Called once per `count`. */
  onStartReached?: () => void;
  /** The last items came into view (load more). Called once per `count`. */
  onEndReached?: () => void;
  /** How many items before an end counts as reaching it. Default 2. */
  reachThreshold?: number;
}

export interface Virtualizer {
  /** The items to render, in index order: the range, plus kept items outside it (`kept`). */
  items: VirtualItem[];
  /** The space before the first item rendered in flow (px): the list's leading padding (less a held correction). */
  before: number;
  /** The space after the last item rendered in flow (px): the list's trailing padding. */
  after: number;
  /** All items' sizes, measured or estimated: the list's length as laid out now (less a held correction, like `start`). */
  totalSize: number;
  /** The rendered range: [start, end). */
  range: { start: number; end: number };
  /** Within `edgeThreshold` of the start (state: renders when it changes). */
  atStart: boolean;
  /** Within `edgeThreshold` of the end (state: renders when it changes). */
  atEnd: boolean;
  /** The scrolling element (not with `window`). */
  scrollRef: (el: HTMLElement | null) => void;
  /** The element that holds the items (its padding takes `before` and `after`): where the list starts in the scroller. */
  listRef: (el: HTMLElement | null) => void;
  /** Ref for each rendered item, with `data-index` on it: measures it now and whenever it resizes. */
  measureElement: (el: HTMLElement | null) => void;
  scrollToIndex: (index: number, options?: VirtualScrollOptions) => void;
  /** To this offset from the start of the list (px). */
  scrollToOffset: (offset: number, options?: Pick<VirtualScrollOptions, "behavior">) => void;
  scrollToStart: (options?: Pick<VirtualScrollOptions, "behavior">) => void;
  scrollToEnd: (options?: Pick<VirtualScrollOptions, "behavior">) => void;
  /** The index of a key now, or -1. */
  indexOf: (key: VirtualKey) => number;
  /** The key at an index. */
  keyAt: (index: number) => VirtualKey;
  /** If at the followed edge, go back to it (after content outside the items changed size). */
  stick: () => void;
  /** The range of items in view (not counting overscan): [start, end). */
  visibleRange: () => { start: number; end: number };
}

interface State {
  sizes: Map<VirtualKey, number>;
  version: number;
  scroller: HTMLElement | null;
  list: HTMLElement | null;
  ro: ResizeObserver | null;
  mounted: boolean;
  /** The scroller's scroll position (px from its start), as last read. */
  offset: number;
  /** Where the list starts in the scroll content. */
  margin: number;
  viewport: number;
  rtl: boolean;
  keys: VirtualKey[];
  starts: Float64Array;
  prevKeys: VirtualKey[] | null;
  prevStarts: Float64Array | null;
  rendered: { start: number; end: number };
  atStart: boolean;
  atEnd: boolean;
  firedStart: number;
  firedEnd: number;
  pending: { index: number; align: Exclude<VirtualAlign, "auto">; tries: number } | null;
  /**
   * A smooth scroll on its way to an edge ("맨 아래로", "새 이벤트"). Items measured on the way would correct the
   * position (an instant write, which cancels the smooth scroll in Chromium and Firefox) and move the edge: instead the
   * scroll is aimed at the edge again, and if it stops short of it, it goes the rest at once.
   */
  seek: "start" | "end" | null;
  aligned: boolean;
  /** `version` as of the last commit: sizes measured since then, while following, go back to the edge. */
  seen: number;
  /**
   * A correction held while the user scrolls (px; positive: the view belongs that much further on). The items are laid
   * out this much before their offsets until it is let go. See the notes at the top.
   */
  defer: number;
  /** A wheel or touch scroll is under way (from the wheel or touchstart until the scroll stops). */
  gesture: boolean;
  /** A finger is on the scroller: the scroll isn't over even if it holds still. */
  touching: boolean;
  /** The wait for the scroll to stop, where there is no scrollend (or the wheel didn't scroll). */
  idle: ReturnType<typeof setTimeout> | undefined;
  /** The scroller has no box (put away): offset, viewport and margin are kept, and nothing is written to it. */
  hidden: boolean;
}

const DEFAULT_SIZE = 40;

/** Same keys in the same order (an unmemoized `getItemKey` makes a new array each render: that is not a change). */
function sameKeys(a: readonly VirtualKey[], b: readonly VirtualKey[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** The first index whose item ends after `x` (binary search over the starts). */
function indexAt(starts: Float64Array, count: number, x: number) {
  let lo = 0, hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid + 1] > x) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * Windowing for long lists, without dependencies: which items to render for the scroll position, their offsets, and the
 * spacers around them. Fixed or variable sizes (measured with ResizeObserver, corrected in place), horizontal, the
 * window or an element as the scroller, scrolling to an index, starting at the end, following an edge, and callbacks
 * at either end. See `VirtualList` for the component on top of it.
 */
export function useVirtualizer(options: UseVirtualizerOptions): Virtualizer {
  const {
    count, estimateSize = DEFAULT_SIZE, getItemKey, horizontal = false, overscan = 4, window: inWindow = false, enabled = true,
    initialRect, initialCount = 10, initialAlign = "start", keepMounted,
  } = options;
  const opts = useRef(options);
  opts.current = options;
  const ref = useRef<State>(null);
  ref.current ??= {
    sizes: new Map(), version: 0, scroller: null, list: null, ro: null, mounted: false, offset: 0, margin: 0,
    viewport: initialRect ? (horizontal ? initialRect.width : initialRect.height) : 0, rtl: false, keys: [], starts: new Float64Array(1),
    prevKeys: null, prevStarts: null, rendered: { start: 0, end: 0 }, atStart: initialAlign !== "end", atEnd: initialAlign === "end",
    firedStart: -1, firedEnd: -1, pending: null, seek: null, aligned: false, seen: 0, defer: 0, gesture: false, touching: false,
    idle: undefined, hidden: false,
  };
  const s = ref.current;
  const [, render] = useReducer((n: number) => n + 1, 0);
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const [list, setList] = useState<HTMLElement | null>(null);
  const [edges, setEdges] = useState({ atStart: s.atStart, atEnd: s.atEnd });

  const keys = useMemo(() => {
    const k = new Array<VirtualKey>(count);
    for (let i = 0; i < count; i++) k[i] = getItemKey ? getItemKey(i) : i;
    return k;
  }, [count, getItemKey]);
  const estimate = (i: number) => (typeof estimateSize === "number" ? estimateSize : estimateSize(i));
  const starts = useMemo(() => {
    const a = new Float64Array(count + 1);
    for (let i = 0; i < count; i++) a[i + 1] = a[i] + (s.sizes.get(keys[i]) ?? estimate(i));
    return a;
  }, [keys, s.version, estimateSize]);
  s.keys = keys;
  s.starts = starts;
  const total = starts[count];
  const keyIndex = useMemo(() => {
    let map: Map<VirtualKey, number> | null = null;
    return (key: VirtualKey) => {
      if (!getItemKey) return typeof key === "number" && key >= 0 && key < count ? key : -1;
      map ??= new Map(keys.map((k, i) => [k, i]));
      return map.get(key) ?? -1;
    };
  }, [keys]);

  // Stable: a ref that changed every render would be detached and attached again each time.
  const scrollRef = useCallback((node: HTMLElement | null) => {
    if (s.scroller !== node) {
      s.scroller = node;
      setScroller(node);
    }
  }, []);
  const listRef = useCallback((node: HTMLElement | null) => {
    if (s.list !== node) {
      s.list = node;
      setList(node);
    }
  }, []);

  // ---- Reading and writing the scroll position ---------------------------------------------------------------------
  // Positions are in the items' own layout (as if nothing were held): `view()` is where the view is in it, and
  // `write` takes a position in it. They differ from the scroller's by `defer`, while a correction is held.
  const el = () => (inWindow ? null : s.scroller);
  const view = () => s.offset + s.defer;
  // While the scroller is put away, the reads give what was read last (see the notes at the top).
  const readOffset = () => {
    if (inWindow) return typeof window === "undefined" ? 0 : horizontal ? Math.abs(window.scrollX) : window.scrollY;
    const e = s.scroller;
    if (s.hidden) return s.offset;
    return e ? (horizontal ? Math.abs(e.scrollLeft) : e.scrollTop) : 0;
  };
  const readViewport = () => {
    if (inWindow) return horizontal ? window.innerWidth : window.innerHeight;
    const e = s.scroller;
    if (s.hidden) return s.viewport;
    return e ? (horizontal ? e.clientWidth : e.clientHeight) : 0;
  };
  /** Where the list starts in the scroll content (a header above it in the scroller, or the page above it). */
  const readMargin = () => {
    const l = s.list;
    if (!l) return 0;
    if (s.hidden) return s.margin;
    const lr = l.getBoundingClientRect();
    if (inWindow) return horizontal ? (s.rtl ? window.innerWidth - lr.right + Math.abs(window.scrollX) : lr.left + window.scrollX) : lr.top + window.scrollY;
    const e = s.scroller;
    if (!e || e === l) return 0;
    const sr = e.getBoundingClientRect();
    if (!horizontal) return lr.top - sr.top - e.clientTop + e.scrollTop;
    if (s.rtl) return sr.right - lr.right - (parseFloat(getComputedStyle(e).borderRightWidth) || 0) + Math.abs(e.scrollLeft);
    return lr.left - sr.left - e.clientLeft + e.scrollLeft;
  };
  const write = (px: number, behavior: "auto" | "smooth" = "auto") => {
    const to = Math.max(0, px - s.defer);
    if (!laidOut()) {
      s.offset = to;
      return;
    }
    const smooth = behavior === "smooth" && !reducedMotion();
    if (inWindow) {
      if (typeof window.scrollTo === "function") window.scrollTo({ [horizontal ? "left" : "top"]: s.rtl ? -to : to, behavior: smooth ? "smooth" : "instant" });
      return;
    }
    const e = s.scroller;
    if (!e) return;
    const v = horizontal && s.rtl ? -to : to;
    if (smooth && typeof e.scrollTo === "function") e.scrollTo({ [horizontal ? "left" : "top"]: v, behavior: "smooth" });
    else if (horizontal) e.scrollLeft = v;
    else e.scrollTop = v;
    if (!smooth) s.offset = readOffset();
  };
  const scrollSize = () => {
    if (inWindow) return horizontal ? document.documentElement.scrollWidth : document.documentElement.scrollHeight;
    const e = s.scroller;
    return e ? (horizontal ? e.scrollWidth : e.scrollHeight) : 0;
  };
  /** The position at the end: the items' end, or the scroller's if more comes after the list. */
  const endAt = () => Math.max(s.margin + s.starts[s.keys.length] - s.viewport, scrollSize() + s.defer - s.viewport);
  const toEnd = (behavior: "auto" | "smooth" = "auto") => write(endAt(), behavior);
  /**
   * Whether the scroller has a box (the page always has one), noted in `hidden`. When it has one again, the kept view
   * goes back to it first: the browser keeps the scroll position under `display: none` (Chromium, Firefox), but the
   * offset may have moved meanwhile. At most to the end as laid out now: an end reached while the viewport read 0 (put
   * away from the start) is that much further on. A box 0 by 0 that is drawn (an empty flex item) is laid out all the same.
   */
  const laidOut = (): boolean => {
    const e = el();
    if (e && !e.clientWidth && !e.clientHeight && e.checkVisibility?.() === false) {
      s.hidden = true;
      return false;
    }
    if (s.hidden) {
      s.hidden = false;
      s.viewport = readViewport();
      s.margin = readMargin();
      write(Math.min(view(), endAt()));
    }
    return true;
  };

  // ---- Anchoring ----------------------------------------------------------------------------------------------------
  /** How far the first item in view at `o` (in the old layout) moved in the new one; null if it is gone. */
  const anchorMove = (prev: readonly VirtualKey[], prevStarts: Float64Array, o: number) => {
    if (!prev.length) return null;
    let at = indexAt(prevStarts, prev.length, Math.max(0, o));
    const anchorable = opts.current.anchorable;
    if (anchorable) {
      // The first item in view that may anchor (if none is before the old view's end, the first in view anyway).
      const end = Math.max(0, o) + s.viewport;
      let i = at;
      while (i < prev.length - 1 && !anchorable(prev[i]!) && prevStarts[i + 1]! < end) i++;
      if (anchorable(prev[i]!)) at = i;
    }
    const now = keyIndex(prev[at]!);
    return now >= 0 ? starts[now]! - prevStarts[at]! : null;
  };
  /** The keys changed and the view will be anchored after the commit (not following an edge, not seeking one). */
  const anchoring = (prev: readonly VirtualKey[] | null): prev is VirtualKey[] => {
    if (!s.mounted || !prev || !s.prevStarts || sameKeys(prev, keys) || s.seek) return false;
    const f = opts.current.follow;
    return !((f === "end" && s.atEnd) || (f === "start" && s.atStart));
  };
  // Rendered for where the view will be once anchored: rendered for the old offset, items added above would take its
  // place for one commit and the rows the reader is on would mount again (their DOM state lost: a selection, media).
  const shift = anchoring(s.prevKeys) ? (anchorMove(s.prevKeys, s.prevStarts!, view() - s.margin) ?? 0) : 0;

  // ---- The range ----------------------------------------------------------------------------------------------------
  const rangeFor = (n: number, st: Float64Array) => {
    if (!enabled || n === 0) return { start: 0, end: n };
    const vp = s.viewport;
    if (!s.mounted && !(vp > 0)) {
      const c = Math.min(n, initialCount);
      return initialAlign === "end" ? { start: n - c, end: n } : { start: 0, end: c };
    }
    let o = s.mounted ? view() + shift - s.margin : initialAlign === "end" ? st[n] - vp : 0;
    o = Math.max(0, o);
    const first = indexAt(st, n, o), last = indexAt(st, n, Math.max(o, o + vp - 0.5));
    return { start: Math.max(0, first - overscan), end: Math.min(n, last + 1 + overscan) };
  };
  const visibleRange = () => {
    const n = s.keys.length;
    if (!n) return { start: 0, end: 0 };
    const o = Math.max(0, view() - s.margin);
    return { start: indexAt(s.starts, n, o), end: indexAt(s.starts, n, Math.max(o, o + s.viewport - 1)) + 1 };
  };
  const range = rangeFor(count, starts);
  s.rendered = range;

  const items: VirtualItem[] = [];
  const kept = [...new Set(keepMounted ?? [])].filter((i) => i >= 0 && i < count && (i < range.start || i >= range.end)).sort((a, b) => a - b);
  // Where the items are laid out now: a held correction places them that much before their offsets.
  const held = s.defer;
  const push = (i: number, k: boolean) =>
    items.push({ index: i, key: keys[i], start: starts[i] - held, size: starts[i + 1] - starts[i], end: starts[i + 1] - held, kept: k });
  for (const i of kept) if (i < range.start) push(i, true);
  for (let i = range.start; i < range.end; i++) push(i, false);
  for (const i of kept) if (i >= range.end) push(i, true);

  // ---- Keeping up with the scroller ---------------------------------------------------------------------------------
  const edgesNow = () => {
    const n = s.keys.length, o = view() - s.margin, t = s.starts[n], near = opts.current.edgeThreshold ?? 24;
    return { atStart: o <= near, atEnd: o + s.viewport >= t - near };
  };
  /** Reads the scroller, updates the edges, fires the reach callbacks, and renders if the range moved. */
  const sync = (sync = true) => {
    if (!s.mounted) return;
    laidOut();
    s.offset = readOffset();
    s.viewport = readViewport();
    if (owed()) release(sync);
    const e = edgesNow();
    // A seek is over only at the edge itself (not within the threshold: the last items, still being measured, can move it).
    if (s.seek && atEdgeExactly(s.seek)) s.seek = null;
    if (e.atStart !== s.atStart || e.atEnd !== s.atEnd) {
      s.atStart = e.atStart;
      s.atEnd = e.atEnd;
      setEdges(e);
    }
    const n = s.keys.length;
    const o = opts.current, reach = o.reachThreshold ?? 2;
    // Nothing is reached out of sight: once the scroller is back, the sync after it fires them.
    if (s.aligned && n > 0 && s.viewport > 0 && !s.hidden) {
      const v = visibleRange();
      if (v.start <= reach && s.firedStart !== n && o.onStartReached) {
        s.firedStart = n;
        o.onStartReached();
      }
      if (v.end >= n - reach && s.firedEnd !== n && o.onEndReached) {
        s.firedEnd = n;
        o.onEndReached();
      }
    }
    const r = rangeFor(n, s.starts);
    if (r.start !== s.rendered.start || r.end !== s.rendered.end) {
      if (sync) flushSync(render);
      else render();
    }
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;

  /** The followed edge, if the view is at it. */
  const following = () => {
    const f = opts.current.follow;
    return f === "end" && s.atEnd ? "end" : f === "start" && s.atStart ? "start" : null;
  };
  const stick = () => {
    const f = following();
    if (f === "end") toEnd();
    else if (f === "start" && view() - s.margin > 0) write(s.margin);
  };
  /** At the very start, or the very end of the scroll (and of the items as measured so far). */
  const atEdgeExactly = (edge: "start" | "end") => {
    const o = readOffset() + s.defer;
    if (edge === "start") return o - s.margin <= 1;
    return o >= endAt() - 1;
  };

  // ---- Holding a correction while the user scrolls ------------------------------------------------------------------
  /** A held correction that can't wait for the scroll to stop (see the notes at the top). */
  const owed = () => {
    const d = s.defer;
    if (!d) return false;
    if (!s.gesture) return true;
    const p = s.offset - s.margin, near = opts.current.edgeThreshold ?? 24;
    // Grown: the leading spacer must be able to give it up, and the view not be at the list's start (more is above).
    if (d > 0 ? s.starts[rangeFor(s.keys.length, s.starts).start]! < d || p <= near : p < near - d) return true;
    return atEdgeExactly("end");
  };
  /**
   * Lets a held correction go, before the next paint: the leading spacer goes back (the list's padding, set here so
   * the new position isn't clamped to the shorter length) and the scroll position moves by as much. The rendered range
   * doesn't change (the view is at the same place in the items), and the render that follows places them again.
   */
  const release = (sync = true) => {
    if (!s.defer) return;
    const at = view();
    s.defer = 0;
    const l = s.list;
    if (l) l.style[horizontal ? "paddingInlineStart" : "paddingBlockStart"] = `${s.starts[s.rendered.start]}px`;
    write(at);
    if (sync) flushSync(render);
    else render();
  };
  /** The user's scroll is over (it stopped, a key was pressed, a scroll was asked for): corrections are written again. */
  const endGesture = (sync = true) => {
    clearTimeout(s.idle);
    s.gesture = false;
    s.touching = false;
    release(sync);
  };
  /** Aims an edge-bound smooth scroll at the edge as it is now (after items were measured or changed). */
  const reseek = () => {
    if (s.seek === "end") toEnd("smooth");
    else if (s.seek === "start") write(s.margin, "smooth");
  };

  const target = (index: number, align: Exclude<VirtualAlign, "auto">) => {
    const n = s.keys.length, i = Math.max(0, Math.min(n - 1, index));
    const a = s.starts[i], size = s.starts[i + 1] - a, vp = s.viewport, t = s.starts[n];
    const at = align === "start" ? a : align === "end" ? a + size - vp : a + size / 2 - vp / 2;
    return s.margin + Math.max(0, Math.min(Math.max(0, t - vp), at));
  };
  /** After sizes change, a scroll to an index that went by estimates goes again to where the item really is. */
  const settle = () => {
    const p = s.pending;
    if (!p) return;
    if (p.tries-- <= 0 || p.index >= s.keys.length) {
      s.pending = null;
      return;
    }
    const to = target(p.index, p.align);
    if (Math.abs(to - readOffset() - s.defer) > 1) write(to);
    else s.pending = null;
  };

  const scrollToIndex = (index: number, { align = "auto", behavior = "auto" }: VirtualScrollOptions = {}) => {
    const n = s.keys.length;
    if (!n) return;
    endGesture();
    const i = Math.max(0, Math.min(n - 1, index));
    let a: Exclude<VirtualAlign, "auto">;
    if (align === "auto") {
      const o = view() - s.margin, start = s.starts[i], end = s.starts[i + 1];
      if (start >= o && end <= o + s.viewport) return;
      a = start < o || end - start > s.viewport ? "start" : "end";
    } else a = align;
    write(target(i, a), behavior);
    s.seek = null; // the latest scroll asked for wins
    s.pending = behavior === "smooth" && !reducedMotion() ? null : { index: i, align: a, tries: 4 };
    syncRef.current();
  };

  // ---- Measuring items ----------------------------------------------------------------------------------------------
  const onResize = (entries: ResizeObserverEntry[]) => {
    // Put away, every item measures 0: nothing to take. They report again once the box is back (the kept view goes back first).
    if (!s.mounted || !laidOut()) return;
    const o = view() - s.margin, f = following();
    // At the scroller's very end (and not also at its start: a list that all fit until it was measured stays at its
    // top), items that turn out taller or shorter keep the end in view: End means the end. Not for the page as the
    // scroller: the list's end in view there doesn't mean the reader is at it.
    // Read now (the last scroll event may not have been handled yet), against the items' end as it was before these sizes.
    const live = readOffset() + s.defer - s.margin, near = opts.current.edgeThreshold ?? 24;
    const atEnd = !inWindow && live > near && live + s.viewport >= s.starts[s.keys.length] - near;
    let correction = 0, changed = false;
    for (const entry of entries) {
      const node = entry.target as HTMLElement;
      if (!node.isConnected) continue;
      const i = Number(node.dataset.index);
      if (!(i >= 0 && i < s.keys.length)) continue;
      const box = entry.borderBoxSize?.[0];
      const size = box ? (horizontal ? box.inlineSize : box.blockSize) : horizontal ? node.offsetWidth : node.offsetHeight;
      // An item without a box (put away with the list while the page scrolls, or on its own) keeps its size.
      if (!size && node.checkVisibility?.() === false) continue;
      const key = s.keys[i];
      const was = s.sizes.get(key) ?? (typeof opts.current.estimateSize === "function" ? opts.current.estimateSize(i) : opts.current.estimateSize ?? DEFAULT_SIZE);
      if (!s.sizes.has(key) || Math.abs(size - was) >= 0.5) s.sizes.set(key, size);
      if (Math.abs(size - was) < 0.5) continue;
      changed = true;
      // An item that starts above the view pushed (or pulled) everything in view: keep the view where it was.
      if (s.starts[i] < o - 0.5 && !f) correction += size - was;
    }
    if (!changed) return;
    s.version++;
    // While the user scrolls, a correction for items above the view is held (the render lays the items out that much
    // before their offsets): the next sync lets it go at once if it can't wait.
    const hold = correction !== 0 && s.gesture && !s.seek && !f && !atEnd;
    if (hold) s.defer += correction;
    flushSync(render);
    if (s.seek) reseek();
    else if (f) stick();
    else if (atEnd) toEnd();
    else if (correction && !hold) write(view() + correction);
    settle();
    syncRef.current();
  };
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;
  const measureElement = useCallback((node: HTMLElement | null) => {
    if (!node || typeof ResizeObserver === "undefined") return;
    s.ro ??= new ResizeObserver((entries) => onResizeRef.current(entries));
    s.ro.observe(node, { box: "border-box" });
    return () => s.ro?.unobserve(node);
  }, []) as (el: HTMLElement | null) => void;

  // ---- Mount: the scroller's events and size; the first alignment ---------------------------------------------------
  useLayoutEffect(() => {
    const e = el();
    if (!inWindow && !e) return;
    s.mounted = true;
    s.rtl = horizontal && getComputedStyle(e ?? document.documentElement).direction === "rtl";
    // Mounted put away (in a tab panel not shown yet): the first alignment goes to the kept offset, written when shown.
    laidOut();
    s.viewport = readViewport();
    s.margin = readMargin();
    s.offset = readOffset();
    if (!s.aligned) {
      if (initialAlign === "end") toEnd();
      s.aligned = true;
    }
    const target: HTMLElement | Window = e ?? window;
    // The user's scroll stops at scrollend; without it (or when the wheel didn't scroll), after a moment without a
    // scroll event. Not while a finger is on the scroller: lifting it may start momentum.
    const ends = "onscrollend" in target;
    const stop = () => {
      if (s.touching) return;
      endGesture();
      syncRef.current();
    };
    const wait = () => {
      clearTimeout(s.idle);
      if (!s.touching) s.idle = setTimeout(stop, ends ? 500 : 150);
    };
    const onScroll = () => {
      if (s.gesture) wait();
      syncRef.current();
    };
    // The user takes over: a wheel, a touch or a key ends a scroll to an index or an edge.
    const drop = () => {
      s.pending = null;
      s.seek = null;
    };
    const onWheel = () => {
      drop();
      s.gesture = true;
      wait();
    };
    const onTouchStart = () => {
      drop();
      s.gesture = true;
      s.touching = true;
      clearTimeout(s.idle);
    };
    const onTouchEnd = () => {
      s.touching = false;
      if (s.gesture) wait();
    };
    // Keys scroll in small steps (or seek, Home and End): corrected at once, as they come.
    const onKeyDown = () => {
      drop();
      if (s.gesture) {
        endGesture();
        syncRef.current();
      }
    };
    // A smooth scroll to an edge that stopped short of it (a write cancelled it, or the edge moved): the rest at once.
    const onScrollEnd = () => {
      if (s.gesture) stop();
      const edge = s.seek;
      if (!edge) return;
      s.seek = null;
      s.offset = readOffset();
      if (!atEdgeExactly(edge)) {
        if (edge === "end") toEnd();
        else write(s.margin);
      }
      syncRef.current();
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    target.addEventListener("wheel", onWheel, { passive: true });
    target.addEventListener("touchstart", onTouchStart, { passive: true });
    target.addEventListener("touchend", onTouchEnd, { passive: true });
    target.addEventListener("touchcancel", onTouchEnd, { passive: true });
    target.addEventListener("keydown", onKeyDown);
    target.addEventListener("scrollend", onScrollEnd);
    let ro: ResizeObserver | null = null;
    const onSize = () => {
      if (!laidOut()) return;
      s.viewport = readViewport();
      s.margin = readMargin();
      stick();
      syncRef.current();
    };
    if (e && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(onSize);
      ro.observe(e);
    } else if (inWindow) window.addEventListener("resize", onSize);
    syncRef.current(false);
    return () => {
      target.removeEventListener("scroll", onScroll);
      target.removeEventListener("wheel", onWheel);
      target.removeEventListener("touchstart", onTouchStart);
      target.removeEventListener("touchend", onTouchEnd);
      target.removeEventListener("touchcancel", onTouchEnd);
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("scrollend", onScrollEnd);
      ro?.disconnect();
      if (inWindow) window.removeEventListener("resize", onSize);
      // The scroller goes (or changes): nothing to hold a correction for.
      clearTimeout(s.idle);
      s.gesture = s.touching = s.hidden = false;
      s.defer = 0;
      s.mounted = false;
    };
  }, [scroller, list, inWindow, horizontal]);
  useLayoutEffect(() => () => {
    s.ro?.disconnect();
    s.ro = null;
  }, []);

  // ---- After every commit: anchoring, following, the range ----------------------------------------------------------
  useLayoutEffect(() => {
    if (!s.mounted) {
      s.prevKeys = keys;
      s.prevStarts = starts;
      return;
    }
    laidOut();
    const prev = s.prevKeys, prevStarts = s.prevStarts, margin = s.margin;
    const anchor = anchoring(prev);
    s.prevKeys = keys;
    s.prevStarts = starts;
    s.margin = readMargin();
    if (prev && prevStarts && !sameKeys(prev, keys)) {
      if (s.seek) reseek();
      else if (!anchor) stick();
      else {
        // The first item in view before the change stays where it was, if it is still there. Content above the list
        // that came or went in the same commit (a "loading older" row) counts too.
        const moved = anchorMove(prev, prevStarts, view() - margin);
        const by = moved === null ? 0 : moved + s.margin - margin;
        if (Math.abs(by) > 0.5) write(view() + by);
      }
    } else if (s.seen !== s.version && following()) stick();
    s.seen = s.version;
    settle();
    syncRef.current(false);
  });

  return {
    items,
    // A held correction can't take the spacer below 0: the sync after this render lets it go first.
    before: Math.max(0, starts[range.start] - held),
    after: total - starts[range.end],
    totalSize: total - held,
    range,
    atStart: edges.atStart,
    atEnd: edges.atEnd,
    scrollRef,
    listRef,
    measureElement,
    scrollToIndex,
    scrollToOffset: (offset, { behavior = "auto" } = {}) => {
      endGesture();
      write(s.margin + offset, behavior);
      syncRef.current();
    },
    scrollToStart: ({ behavior = "auto" } = {}) => {
      endGesture();
      write(s.margin, behavior);
      s.pending = null;
      s.seek = behavior === "smooth" && !reducedMotion() ? "start" : null;
      syncRef.current();
    },
    scrollToEnd: ({ behavior = "auto" } = {}) => {
      endGesture();
      toEnd(behavior);
      s.pending = null;
      s.seek = behavior === "smooth" && !reducedMotion() ? "end" : null;
      if (behavior !== "smooth" || reducedMotion()) {
        // At the end now (even if the browser's scroll event comes a frame later): following resumes at once.
        s.atEnd = true;
        setEdges((e) => (e.atEnd ? e : { ...e, atEnd: true }));
      }
      syncRef.current();
    },
    indexOf: keyIndex,
    keyAt: (i: number) => keys[i],
    stick,
    visibleRange,
  };
}
