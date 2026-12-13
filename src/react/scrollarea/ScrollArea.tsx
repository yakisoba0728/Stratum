import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent, type Ref } from "react";
import { cx } from "../internal/cx.js";
import { isRtl } from "../internal/direction.js";
import { duration, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";

/** A thumb is never shorter than this (px), however long the content. */
const MIN_THUMB = 24;
/** How long after the last scroll event the area counts as still scrolling (the bars' hide delay comes after). */
const SCROLL_END = 120;

type Axis = "x" | "y";

export interface ScrollAreaProps extends ComponentProps<"div"> {
  /**
   * When the bars show. hover (default): while the pointer is over the area, while it scrolls and while the keyboard is
   * in it. scroll: only while it scrolls. auto: whenever the content overflows. always: always, even with nothing to
   * scroll (the thumb then fills the track).
   */
  type?: "hover" | "scroll" | "auto" | "always";
  /** Which ways it scrolls (default both); the other way is clipped. */
  scrollbars?: "vertical" | "horizontal" | "both";
  /** A hint at the edges where there is more to scroll to: the content fades out, or a soft shadow lies over it. Only
   * at an edge with more beyond it. Default none. */
  edges?: "none" | "fade" | "shadow";
  /** How long the bars stay after the scrolling or the pointer stops, in ms (hover and scroll types; default 600). */
  scrollHideDelay?: number;
  /** The scrolling element (the viewport): read or set its scroll position, listen to its events. */
  viewportRef?: Ref<HTMLDivElement>;
}

/**
 * A scrolling box with thin overlay scrollbars. The scrolling itself stays native (wheel, trackpad, touch momentum,
 * keyboard, scroll anchoring, find in page): only the bars are drawn, over the content, so the layout doesn't change
 * when they appear. A thumb can be dragged and a click on the track jumps there. When the content overflows, the
 * viewport is a Tab stop so the keyboard can scroll it; name it (aria-label or aria-labelledby) and it is a region too.
 * In forced colours (Windows High Contrast) the system's own scrollbars come back.
 *
 * Give the ScrollArea a height or a max-height; native props go to it, while aria-label, aria-labelledby, tabIndex and
 * onScroll go to the viewport.
 */
export function ScrollArea({
  type = "hover", scrollbars = "both", edges = "none", scrollHideDelay, viewportRef, className, style, children, ref,
  "aria-label": ariaLabel, "aria-labelledby": labelledBy, tabIndex, onScroll, ...rest
}: ScrollAreaProps) {
  const root = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const viewportRefs = useMergedRefs(viewport, viewportRef);
  const bar = { x: useRef<HTMLDivElement>(null), y: useRef<HTMLDivElement>(null) };
  const thumb = { x: useRef<HTMLDivElement>(null), y: useRef<HTMLDivElement>(null) };
  const allowX = scrollbars !== "vertical", allowY = scrollbars !== "horizontal";
  // Whether each way overflows: decides the Tab stop (attributes on the root follow every scroll without a render).
  const [overflow, setOverflow] = useState({ x: false, y: false });

  /** The thumb's length and the room it travels along the track, for one axis. */
  const geometry = (axis: Axis) => {
    const v = viewport.current!, b = bar[axis].current;
    const track = b ? (axis === "y" ? b.clientHeight : b.clientWidth) : 0;
    const client = axis === "y" ? v.clientHeight : v.clientWidth;
    const size = axis === "y" ? v.scrollHeight : v.scrollWidth;
    const len = size > client ? Math.min(track, Math.max(MIN_THUMB, (track * client) / size)) : track;
    return { track, len, room: Math.max(0, track - len), max: Math.max(0, size - client) };
  };

  const update = () => {
    const v = viewport.current, r = root.current;
    if (!v || !r) return;
    const oy = allowY && v.scrollHeight > v.clientHeight + 1;
    const ox = allowX && v.scrollWidth > v.clientWidth + 1;
    const top = v.scrollTop, maxY = v.scrollHeight - v.clientHeight;
    // Right to left, scrollLeft runs from 0 (the start, at the right) down to -max.
    const rtl = isRtl(v), x = Math.abs(v.scrollLeft), maxX = v.scrollWidth - v.clientWidth;
    const atStart = x <= 1, atEnd = x >= maxX - 1;
    const flags: Record<string, boolean> = {
      "data-overflow-x": ox, "data-overflow-y": oy,
      "data-more-top": oy && top > 1, "data-more-bottom": oy && top < maxY - 1,
      "data-more-left": ox && (rtl ? !atEnd : !atStart), "data-more-right": ox && (rtl ? !atStart : !atEnd),
    };
    for (const [name, on] of Object.entries(flags)) r.toggleAttribute(name, on);
    for (const axis of ["x", "y"] as const) {
      const t = thumb[axis].current;
      if (!t) continue;
      const g = geometry(axis);
      const ratio = g.max > 0 ? (axis === "y" ? top : x) / g.max : 0;
      const at = (axis === "x" && rtl ? 1 - ratio : ratio) * g.room;
      t.style.setProperty(axis === "y" ? "height" : "width", `${g.len}px`);
      t.style.translate = axis === "y" ? `0 ${at}px` : `${at}px 0`;
    }
    setOverflow((o) => (o.x === ox && o.y === oy ? o : { x: ox, y: oy }));
  };
  const updateRef = useRef(update);
  updateRef.current = update;

  // After every render: the content may have changed (a render that changes overflow renders once more, then stops).
  useLayoutEffect(() => update());
  useEffect(() => {
    const v = viewport.current;
    if (!v) return;
    const run = () => updateRef.current();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(run) : null;
    // The viewport, and each child in it: content that grows wider or taller doesn't resize the viewport itself.
    const watch = () => {
      ro?.disconnect();
      ro?.observe(v);
      for (const child of v.children) ro?.observe(child);
    };
    watch();
    const mo = typeof MutationObserver === "function" ? new MutationObserver(() => { watch(); run(); }) : null;
    mo?.observe(v, { childList: true });
    return () => {
      ro?.disconnect();
      mo?.disconnect();
    };
  }, []);

  // Scrolling: the root says so for a moment after each scroll event (the bars of the hover and scroll types show).
  const scrollEnd = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(scrollEnd.current), []);
  const scrolled = () => {
    update();
    const r = root.current;
    if (!r) return;
    r.setAttribute("data-scrolling", "");
    clearTimeout(scrollEnd.current);
    // At least as long as the bars take to fade in: a single short scroll shows them fully (then the hide delay).
    scrollEnd.current = setTimeout(() => r.removeAttribute("data-scrolling"), Math.max(SCROLL_END, duration("--dur")));
  };

  // Dragging a thumb moves the content by as much more as the content is longer than the track. A press on the track
  // first jumps the thumb's middle there, then drags on from that spot.
  const drag = useRef<{ axis: Axis; from: number; scroll: number; per: number } | null>(null);
  const begin = (axis: Axis, e: PointerEvent<HTMLElement>, scroll: number) => {
    const g = geometry(axis);
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { axis, from: axis === "y" ? e.clientY : e.clientX, scroll, per: g.room > 0 ? g.max / g.room : 0 };
    root.current?.setAttribute("data-dragging", "");
  };
  const onBarDown = (axis: Axis) => (e: PointerEvent<HTMLDivElement>) => {
    const v = viewport.current;
    if (e.button !== 0 || !v) return;
    if (e.target === thumb[axis].current) return begin(axis, e, axis === "y" ? v.scrollTop : v.scrollLeft);
    const g = geometry(axis), rect = e.currentTarget.getBoundingClientRect();
    const pos = (axis === "y" ? e.clientY - rect.top : e.clientX - rect.left) - g.len / 2;
    let ratio = g.room > 0 ? Math.min(1, Math.max(0, pos / g.room)) : 0;
    if (axis === "x" && isRtl(v)) ratio = ratio - 1; // 0 at the right edge, -1 at the left
    const target = ratio * g.max;
    v.scrollTo({ [axis === "y" ? "top" : "left"]: target, behavior: reducedMotion() ? "auto" : "smooth" });
    begin(axis, e, target);
  };
  const onBarMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current, v = viewport.current;
    if (!d || !v) return;
    const to = d.scroll + ((d.axis === "y" ? e.clientY : e.clientX) - d.from) * d.per;
    // Physical in both directions: scrollLeft grows to the right, right to left too (-max … 0).
    if (d.axis === "y") v.scrollTop = to;
    else v.scrollLeft = to;
  };
  const onBarUp = () => {
    if (!drag.current) return;
    drag.current = null;
    root.current?.removeAttribute("data-dragging");
  };

  const named = ariaLabel !== undefined || labelledBy !== undefined;
  const scrollbar = (axis: Axis) => (
    <div
      ref={bar[axis]}
      className="scroll-area-bar"
      data-orientation={axis === "y" ? "vertical" : "horizontal"}
      aria-hidden
      onPointerDown={onBarDown(axis)}
      onPointerMove={onBarMove}
      onPointerUp={onBarUp}
      onPointerCancel={onBarUp}
      onLostPointerCapture={onBarUp}
    >
      <div ref={thumb[axis]} className="scroll-area-thumb" />
    </div>
  );
  return (
    <div
      ref={rootRef}
      className={cx("scroll-area", className)}
      data-type={type}
      data-scrollbars={scrollbars}
      data-edges={edges === "none" ? undefined : edges}
      style={scrollHideDelay === undefined ? style : ({ "--scroll-area-hide-delay": `${scrollHideDelay}ms`, ...style } as CSSProperties)}
      {...rest}
    >
      <div
        ref={viewportRefs}
        className="scroll-area-viewport"
        role={named ? "region" : undefined}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        tabIndex={tabIndex ?? (overflow.x || overflow.y ? 0 : undefined)}
        onScroll={(e) => {
          scrolled();
          onScroll?.(e);
        }}
      >
        {children}
      </div>
      {edges === "shadow" && (["top", "bottom", "left", "right"] as const).map((edge) => <span key={edge} className="scroll-area-edge" data-edge={edge} aria-hidden />)}
      {allowY && scrollbar("y")}
      {allowX && scrollbar("x")}
    </div>
  );
}
