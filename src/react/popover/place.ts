// Shared anchoring for Menu and Popover: placement beside the trigger, open state from the native toggle events,
// focus return, and the trigger props (popovertarget). Tooltip reads `focusIsQuiet` so a returned focus doesn't pop it.
import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { isRtl } from "../internal/direction.js";
import { returnFocus } from "../internal/focus.js";
import { dropsAtOnce, easing, ms } from "../internal/motion.js";
import { mergeRefs } from "../internal/refs.js";

/** Which point of the trigger the panel lines up with, along the trigger's edge: its start edge, its centre or its end
 *  edge. Beside a top or bottom side `start` is the trigger's left edge in LTR (right in RTL); beside a left or right
 *  side it is the top edge. */
export type Align = "start" | "center" | "end";
/** Which side of the trigger the panel sits on. `start`/`end` are logical (`end` is right in LTR, left in RTL);
 *  `left`/`right` are physical and don't mirror. */
export type Side = "top" | "bottom" | "start" | "end" | "left" | "right";
/** The side a panel ended up on, after flipping: physical, as `data-side` reports it. */
export type PlacedSide = "top" | "bottom" | "left" | "right";

/** Placement shared by Popover, Menu, HoverCard and Tooltip. */
export interface PlacementProps {
  /** Preferred side of the trigger. It flips to the opposite side when that one lacks room. */
  side?: Side;
  /** Which edge (or the centre) of the trigger the panel lines up with. Kept inside the viewport by shifting. */
  align?: Align;
  /** Gap between the trigger and the panel in px (with `arrow`, between the trigger and the arrow's tip). */
  sideOffset?: number;
  /** Moves the panel along the trigger's edge, in px: away from the aligned edge, into the trigger (with `center`,
   *  toward the end: right in LTR, left in RTL, down beside a left or right side). */
  alignOffset?: number;
  /** A small arrow on the panel's edge that points at the trigger's centre. Hidden on the phone sheet. */
  arrow?: boolean;
}

/** What `place()` takes: an `Align` (the older form: below or above, lined up with that edge) or the full options. */
export type PlaceOptions = Align | PlacementProps;
/** How far an arrow stands out of its panel (and half its width). */
export const ARROW = 6;

const EDGE = 8;
// Room between the anchor and the panel: a field's 3px focus ring (and a button's 2px outline 2px out) stays clear of it.
const GAP = 8;

/** Natural size of a closed panel, measured on a hidden clone: rendering the panel itself would skip its @starting-style entrance. */
function measure(panel: HTMLElement, open: boolean) {
  // With an arrow the panel lets it stand out and its first child scrolls instead: that child's hidden rows count too.
  const inner = open && panel.hasAttribute("data-arrow") ? panel.firstElementChild : null;
  if (open) return { w: panel.offsetWidth, h: panel.scrollHeight + (inner ? inner.scrollHeight - inner.clientHeight : 0) };
  const probe = panel.cloneNode(true) as HTMLElement;
  probe.removeAttribute("popover");
  // ids would duplicate; a checked radio with a name would uncheck the real one once connected.
  for (const el of [probe, ...probe.querySelectorAll<HTMLElement>("[id], [name], [autofocus]")]) {
    el.removeAttribute("id");
    el.removeAttribute("name");
    el.removeAttribute("autofocus");
  }
  // Appended, not replaced: an inline width the owner set (a listbox as wide as its box) must be measured too, or a panel
  // aligned by its right edge (RTL start, LTR end) lands off by the difference. The last placement's sides are reset.
  probe.style.cssText += ";position:fixed;inset:0 auto auto 0;visibility:hidden;max-height:none;display:block;--available-height:none";
  // Measured beside the panel, not at the end of the body: it inherits what the panel does (a --popover-w set on a
  // wrapper) and matches the same selectors. The box around it stands in for the viewport the open panel is laid out in
  // (the top layer's containing block): an ancestor with a transform, filter or containment (a menu mid-entrance, around
  // a submenu) would otherwise hold the clone and cap its width at its own. 0 tall and clipping: the clone adds no scrolling.
  const box = document.createElement("div");
  box.style.cssText = `position:fixed;inset:0 auto auto 0;width:${viewport().w}px;height:0;overflow:clip;contain:layout paint;visibility:hidden;pointer-events:none`;
  box.append(probe);
  const read = () => ({ w: probe.offsetWidth, h: probe.offsetHeight });
  let size = { w: 0, h: 0 };
  if (panel.parentNode) {
    panel.after(box);
    size = read();
  }
  // No box there (a hidden subtree; jsdom has no layout at all): the body, as before.
  if (!size.w && !size.h) {
    document.body.append(box);
    size = read();
  }
  box.remove();
  return size;
}

/**
 * The viewport a fixed panel can be seen in: the root's client box. innerWidth × innerHeight count a classic scrollbar,
 * so a panel kept inside them could end under it. Without layout (jsdom) the root reports 0: the inner size then.
 */
export function viewport(): { w: number; h: number } {
  const root = document.compatMode === "BackCompat" ? document.body : document.documentElement;
  return { w: Math.min(root?.clientWidth || innerWidth, innerWidth), h: Math.min(root?.clientHeight || innerHeight, innerHeight) };
}

/** A box in viewport coordinates (a DOMRect will do). */
export interface Box { left: number; top: number; right: number; bottom: number; width: number; height: number }

export interface LayoutOptions extends PlacementProps {
  /** The trigger is laid out right to left: `start`/`end` (sides and alignment) mirror. */
  rtl?: boolean;
  /** How close the arrow's centre may come to the panel's ends (its corner radius plus half the arrow). */
  arrowPad?: number;
  /** The viewport's size (`viewport()` by default: the window less a classic scrollbar). */
  view?: { w: number; h: number };
}

export interface Layout {
  /** The side it ended up on, after flipping. */
  side: PlacedSide;
  /** The panel's top-left corner. */
  x: number;
  y: number;
  /** The panel's bottom edge as a distance from the viewport's bottom (what a panel on the top side is held by). */
  bottom: number;
  /** The most height it may take; past that it scrolls. */
  maxHeight: number;
  /** The arrow's centre along the panel's edge: from its left edge beside a top or bottom side, else from its top. */
  arrow: number;
  /** Where it grows from (`transform-origin`): the arrow's tip, else the trigger's corner (or the point of its centre). */
  origin: string;
}

const FLIP = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));
/** A side as it lands on screen: `start`/`end` follow the writing direction. */
export const physicalSide = (side: Side, rtl: boolean): PlacedSide =>
  side === "start" || side === "end" ? ((side === "end") !== rtl ? "right" : "left") : side;

/**
 * The placement maths, without the DOM: where a `size` panel goes beside the `anchor` box. It takes the preferred side
 * when that fits, else the opposite one when that fits, else whichever has more room. Along the anchor's edge it lines
 * up with the anchor's start edge, centre or end edge (plus `alignOffset`), then shifts to stay EDGE px inside the
 * viewport. Beside a top or bottom side its height is capped by the room there (at least 120px), beside a left or
 * right side by the viewport.
 */
export function layout(anchor: Box, size: { w: number; h: number }, o: LayoutOptions = {}): Layout {
  const a = anchor, { w, h } = size;
  const view = o.view ?? viewport(), vw = view.w, vh = view.h;
  const rtl = !!o.rtl, align = o.align ?? "start", off = o.alignOffset ?? 0, pad = o.arrowPad ?? 2 * ARROW;
  const gap = (o.sideOffset ?? GAP) + (o.arrow ? ARROW : 0);
  const room = { bottom: vh - a.bottom - EDGE - gap, top: a.top - EDGE - gap, right: vw - a.right - EDGE - gap, left: a.left - EDGE - gap };
  const want = physicalSide(o.side ?? "bottom", rtl), other = FLIP[want];
  const need = want === "top" || want === "bottom" ? h : w;
  const side: PlacedSide = room[want] >= need ? want : room[other] >= need ? other : room[want] >= room[other] ? want : other;
  const cx = a.left + a.width / 2, cy = a.top + a.height / 2;
  if (side === "top" || side === "bottom") {
    // Along the inline axis `start` is the anchor's left edge in LTR, its right edge in RTL.
    const atLeft = (align === "start") !== rtl;
    const left = align === "center" ? cx - w / 2 + (rtl ? -off : off) : atLeft ? a.left + off : a.right - w - off;
    const x = Math.max(EDGE, Math.min(left, vw - w - EDGE));
    const arrow = clamp(cx - x, pad, w - pad), edge = side === "bottom" ? "top" : "bottom";
    const origin = o.arrow ? `${arrow}px ${edge}` : align === "center" ? `${clamp(cx - x, 0, w)}px ${edge}` : `${atLeft ? "left" : "right"} ${edge}`;
    return { side, x, y: side === "bottom" ? a.bottom + gap : a.top - gap - h, bottom: vh - a.top + gap, maxHeight: Math.max(120, room[side]), arrow, origin };
  }
  // Beside a left or right side the alignment runs down the block axis, which doesn't mirror: `start` is the top edge.
  const maxHeight = vh - 2 * EDGE, tall = Math.min(h, maxHeight);
  const x = clamp(side === "right" ? a.right + gap : a.left - gap - w, EDGE, vw - w - EDGE);
  const top = align === "center" ? cy - tall / 2 + off : align === "start" ? a.top + off : a.bottom - tall - off;
  const y = clamp(top, EDGE, vh - EDGE - tall);
  const arrow = clamp(cy - y, pad, tall - pad), edge = side === "right" ? "left" : "right";
  const origin = o.arrow ? `${edge} ${arrow}px` : align === "center" ? `${edge} ${clamp(cy - y, 0, tall)}px` : `${edge} ${align === "start" ? "top" : "bottom"}`;
  return { side, x, y, bottom: vh - y - tall, maxHeight, arrow, origin };
}

/**
 * Places a fixed panel beside its anchor (the maths is `layout()`'s): by default below when it fits (or has more room),
 * else above, lined up with the anchor's start edge (the anchor's writing direction decides which is left: in RTL
 * `start` is the right edge) and kept inside the viewport. It scales from the corner nearest the anchor (from the
 * arrow's tip with `arrow`) and never grows past the viewport (it scrolls instead). An `Align` alone is the older form
 * of `{ align }`. Sets `data-side` (the physical side it chose, also returned), `data-align` and `--available-height`,
 * and points its `.popover-arrow` child at the anchor's centre.
 */
export function place(panel: HTMLElement, anchor: Element, options: PlaceOptions, open = false): PlacedSide {
  const o = typeof options === "string" ? { align: options } : options;
  const a = anchor.getBoundingClientRect();
  const st = panel.style;
  const { w, h } = measure(panel, open);
  const tip = o.arrow ? panel.querySelector<HTMLElement>(":scope > .popover-arrow") : null;
  const arrowPad = (tip ? parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0 : 0) + ARROW;
  const l = layout(a, { w, h }, { ...o, rtl: isRtl(anchor), arrowPad });
  const across = l.side === "top" || l.side === "bottom";
  // Above, it hangs from its bottom edge: a panel that grows while open (more rows) grows away from the anchor.
  st.top = l.side === "top" ? "" : `${l.y}px`;
  st.bottom = l.side === "top" ? `${l.bottom}px` : "";
  st.maxHeight = `${l.maxHeight}px`;
  st.setProperty("--available-height", `${l.maxHeight}px`);
  st.left = `${l.x}px`;
  st.right = "";
  st.transformOrigin = l.origin;
  panel.dataset.side = l.side;
  panel.dataset.align = o.align ?? "start";
  if (tip) {
    tip.style.left = across ? `${l.arrow}px` : "";
    tip.style.top = across ? "" : `${l.arrow}px`;
  }
  return l.side;
}

// Moved to internal/; re-exported under the old path for the components that import them from here.
export { focusIsQuiet, quietly, returnFocus } from "../internal/focus.js";
export { mergeRefs } from "../internal/refs.js";

export type TriggerProps = Record<string, unknown> & { ref: (node: HTMLElement | null) => void; id: string };
/** A trigger: an element (cloned with the props) or a render function that spreads them on its own element. */
export type Trigger = ReactElement | ((props: TriggerProps) => ReactNode);

export function renderTrigger(trigger: Trigger, props: TriggerProps): ReactNode {
  if (typeof trigger === "function") return trigger(props);
  if (!isValidElement<Record<string, unknown>>(trigger)) return trigger;
  const own = trigger.props;
  // Not a hook (a render-prop trigger skips this), so the merged ref is made here: it changes with the element's own ref.
  return cloneElement(trigger, { ...props, id: (own.id as string) ?? props.id, ref: mergeRefs(own.ref as Ref<HTMLElement>, props.ref) });
}

type ToggleLike = Event & { newState?: string };


// shortcut: reads rgb()/rgba() serializations only (what a hex or rgb --color-backdrop computes to); a backdrop in
// another color space gets a wrong-coloured stand-in shadow. Upgrade if the token ever moves to oklch/color-mix.
const rgba = (color: string) => {
  const [r = 0, g = 0, b = 0, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
  return { r, g, b, a };
};

/**
 * Where a closing popover drops at once: `data-closing` keeps it displayed (popover.css) for its exit transition, and
 * a backdrop on screen (the phone sheet's) is drawn by a full-screen shadow that fades out. A close can't be postponed
 * (light dismiss, Escape and popovertarget hide natively; the closing beforetoggle isn't cancelable). Called from
 * beforetoggle, while the panel is still where it was. Reopened mid-exit, entering the top layer again would restart
 * the entrance from @starting-style (a blink to 0): `data-turn` skips that, and the panel turns around from the values
 * on screen.
 */
function hold(panel: HTMLElement, open: boolean, h: { timer?: ReturnType<typeof setTimeout>; runs?: Animation[] }) {
  if (!dropsAtOnce() || !panel.matches(".menu, .popover")) return; // the panels popover.css holds
  const cs = getComputedStyle(panel), bd = getComputedStyle(panel, "::backdrop");
  const leaving = panel.hasAttribute("data-closing"), shaded = !!h.runs?.some((a) => a.id === "shade");
  // Read before anything is cancelled: these are the values on screen.
  const now = { opacity: cs.opacity, translate: cs.translate, scale: cs.scale }, shade = shaded ? rgba(cs.boxShadow).a : 0, { r, g, b, a } = rgba(bd.backgroundColor);
  clearTimeout(h.timer);
  h.runs?.forEach((x) => x.cancel());
  h.runs = [];
  panel.removeAttribute("data-turn");
  const timing = { duration: ms("--dur"), easing: easing("--ease-out") };
  if (open) {
    panel.removeAttribute("data-closing");
    if (!leaving) return;
    panel.setAttribute("data-turn", "");
    const turn = panel.animate([now, { opacity: 1, translate: "0 0", scale: 1 }], timing);
    turn.finished.then(() => panel.removeAttribute("data-turn"), () => {});
    h.runs.push(turn);
    if (shade) h.runs.push(panel.animate([{ opacity: shade / (a || 1) }, { opacity: 1 }], { ...timing, pseudoElement: "::backdrop" }));
    return;
  }
  const alpha = a * Number(bd.opacity), fill = (o: number) => ({ boxShadow: `0 0 0 100vmax rgb(${r} ${g} ${b} / ${o})` });
  panel.setAttribute("data-closing", "");
  if (alpha > 0.01) h.runs.push(Object.assign(panel.animate([fill(alpha), fill(0)], timing), { id: "shade" }));
  h.timer = setTimeout(() => panel.removeAttribute("data-closing"), ms("--dur"));
}

/** Open state shared by Popover, Menu and Tooltip: controlled with `open`, or uncontrolled from `defaultOpen`. */
export interface OpenProps {
  /** Controlled: the parent owns the state and updates it from onOpenChange. */
  open?: boolean;
  /** Uncontrolled: open on first render. */
  defaultOpen?: boolean;
  /** Called when the user (or the browser: light dismiss, Escape) opens or closes it; not for changes made through `open`. */
  onOpenChange?: (open: boolean) => void;
}

const showFrom = (panel: HTMLElement, source: HTMLElement | null) =>
  (panel.showPopover as (o?: { source?: HTMLElement }) => void).call(panel, source ? { source } : undefined);

/**
 * Wires a `popover="auto"` panel to its trigger. The browser toggles it (popovertarget), so clicking the open panel's
 * trigger closes it and opening another panel light-dismisses this one. `onToggle` runs after each change. With
 * `options.open` the panel follows the prop: a change the parent doesn't take up is undone on the next render.
 */
export function useAnchored(placement: PlaceOptions, onToggle?: (open: boolean, panel: HTMLElement) => void, options: OpenProps & { id?: string } = {}) {
  const own = useId();
  const id = options.id ?? own;
  const triggerId = `${own}t`;
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const openRef = useRef(false);
  const [open, setOpen] = useState(false);
  const onToggleRef = useRef(onToggle);
  onToggleRef.current = onToggle;
  const latest = useRef(options);
  latest.current = options;
  const held = useRef<{ timer?: ReturnType<typeof setTimeout>; runs?: Animation[] }>({}).current;
  // Read whenever it places (on open, and while following the anchor), so the listeners below are added once.
  const where = useRef(placement);
  where.current = placement;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    // beforetoggle fires synchronously (toggle is queued), so keys pressed right after Escape see the true state.
    const before = (e: ToggleLike) => {
      openRef.current = e.newState === "open";
      hold(panel, openRef.current, held);
      if (openRef.current && triggerRef.current) place(panel, triggerRef.current, where.current);
    };
    const toggle = (e: ToggleLike) => {
      const now = e.newState === "open";
      openRef.current = now;
      setOpen(now);
      if (!now) {
        // Light dismiss or Escape: hand focus back to the trigger if it was inside (or nowhere).
        const active = document.activeElement;
        // WebKit drops focus from a hidden panel onto the modal dialog around it, not the body: that counts as lost too.
        if (!active || active === document.body || (active.matches("dialog") && active.contains(panel)) || panel.contains(active)) returnFocus(triggerRef.current);
      }
      onToggleRef.current?.(now, panel);
      const o = latest.current;
      if (o.open !== now) o.onOpenChange?.(now);
    };
    // Follows the anchor while open (a scrolling list, a resized window); scrolling the panel itself doesn't count.
    const follow = (e: Event) => {
      if (openRef.current && triggerRef.current && !(e.target instanceof Node && panel.contains(e.target))) place(panel, triggerRef.current, where.current, true);
    };
    panel.addEventListener("beforetoggle", before);
    panel.addEventListener("toggle", toggle);
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow);
    return () => {
      clearTimeout(held.timer);
      panel.removeEventListener("beforetoggle", before);
      panel.removeEventListener("toggle", toggle);
      removeEventListener("scroll", follow, { capture: true });
      removeEventListener("resize", follow);
    };
  }, []);

  // After the listeners above, so a panel opened here is placed and reported like any other. Guarded: a real
  // showPopover() on an open panel throws (StrictMode runs this twice).
  const sync = (want: boolean | undefined) => {
    const panel = panelRef.current;
    if (!panel || want === undefined || want === panel.matches(":popover-open")) return;
    if (want) showFrom(panel, triggerRef.current);
    else panel.hidePopover();
  };
  useEffect(() => {
    if (latest.current.open === undefined && latest.current.defaultOpen) sync(true);
  }, []);
  // Every render, not only when the prop changes: a toggle the parent refused is put back.
  useEffect(() => sync(options.open));

  // Stable, so a component merging it with its own ref (useMergedRefs) keeps one callback across renders.
  const setTrigger = useCallback((node: HTMLElement | null) => void (triggerRef.current = node), []);
  const triggerProps: TriggerProps = {
    ref: setTrigger,
    id: triggerId,
    popoverTarget: id,
    "aria-expanded": open,
    "aria-controls": id,
  };
  return { id, triggerId, panelRef, triggerRef, openRef, open, triggerProps };
}

// Submenus (Menu.SubContent). Added at the end, apart from place()/useAnchored above: the exit hold under a name of its
// own, and a placement beside a row instead of below a button.
export { hold as holdExit };

export type InlineSide = "end" | "start";

/**
 * Places a fixed panel beside a row: on the row's inline-end side (right, or left in RTL, read from the row's computed
 * `direction`) when it fits or has more room, else on the inline-start side. Sideways it sits just outside `frame` (the
 * menu the row is in); its first row is level with the row, and it is kept inside the viewport. It grows from its top
 * corner nearest the row. Returns the side chosen; `data-side` is set to the physical side ("right" | "left").
 * `prefer` "start" tries the inline-start side first (a submenu of a submenu that already flipped keeps going that
 * way instead of turning back over its grandparent).
 */
export function placeBeside(panel: HTMLElement, row: Element, open = false, frame: Element = row, prefer: InlineSide = "end"): InlineSide {
  const a = row.getBoundingClientRect(), f = frame.getBoundingClientRect();
  const st = panel.style;
  const { w, h } = measure(panel, open);
  const rtl = getComputedStyle(row).direction === "rtl";
  const { w: vw, h: vh } = viewport();
  const room = { right: vw - f.right - EDGE, left: f.left - EDGE };
  const end = rtl ? room.left : room.right, start = rtl ? room.right : room.left;
  const [first, other] = prefer === "end" ? [end, start] : [start, end];
  const side: InlineSide = first >= w || first >= other ? prefer : prefer === "end" ? "start" : "end";
  const right = (side === "end") !== rtl;
  st.left = `${Math.max(EDGE, Math.min(right ? f.right : f.left - w, vw - w - EDGE))}px`;
  st.right = "";
  const pad = parseFloat(getComputedStyle(panel).paddingTop) || 0;
  const tall = Math.min(h, vh - 2 * EDGE);
  st.top = `${Math.max(EDGE, Math.min(a.top - pad, vh - EDGE - tall))}px`;
  st.bottom = "";
  st.maxHeight = `${vh - 2 * EDGE}px`;
  st.transformOrigin = `${right ? "left" : "right"} top`;
  panel.dataset.side = right ? "right" : "left";
  return side;
}
