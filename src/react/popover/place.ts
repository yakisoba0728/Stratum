// Shared anchoring for Menu and Popover: placement beside the trigger, open state from the native toggle events,
// focus return, and the trigger props (popovertarget). Tooltip reads `focusIsQuiet` so a returned focus doesn't pop it.
import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { isRtl } from "../internal/direction.js";
import { returnFocus } from "../internal/focus.js";
import { dropsAtOnce, easing, ms } from "../internal/motion.js";
import { mergeRefs } from "../internal/refs.js";

export type Align = "start" | "end";
export type Side = "below" | "above";

const EDGE = 8;
// Room between the anchor and the panel: a field's 3px focus ring (and a button's 2px outline 2px out) stays clear of it.
const GAP = 8;

/** Natural size of a closed panel, measured on a hidden clone: rendering the panel itself would skip its @starting-style entrance. */
function measure(panel: HTMLElement, open: boolean) {
  if (open) return { w: panel.offsetWidth, h: panel.scrollHeight };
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
  probe.style.cssText += ";position:fixed;inset:0 auto auto 0;visibility:hidden;max-height:none;display:block";
  document.body.append(probe);
  const size = { w: probe.offsetWidth, h: probe.offsetHeight };
  probe.remove();
  return size;
}

/**
 * Places a fixed panel beside its anchor: below when it fits (or has more room), else above; aligned to the anchor's
 * start or end edge (the anchor's writing direction decides which is left: in RTL `start` is the right edge) and kept
 * inside the viewport. It scales from the corner nearest the anchor and never grows past the viewport (it scrolls
 * instead). Returns the side it chose (also set as `data-side`). `gap` is the room between them (a point anchor, a
 * context menu at the pointer, wants less).
 */
export function place(panel: HTMLElement, anchor: Element, align: Align, open = false, gap = GAP): Side {
  const a = anchor.getBoundingClientRect();
  const st = panel.style;
  const { w, h } = measure(panel, open);
  const room = { below: innerHeight - a.bottom - EDGE - gap, above: a.top - EDGE - gap };
  const side: Side = room.below >= h || room.below >= room.above ? "below" : "above";
  st.top = side === "below" ? `${a.bottom + gap}px` : "";
  st.bottom = side === "above" ? `${innerHeight - a.top + gap}px` : "";
  st.maxHeight = `${Math.max(120, room[side])}px`;
  // Lined up with the anchor's left edge: `start` in LTR, `end` in RTL.
  const atLeft = (align === "start") !== isRtl(anchor);
  const left = atLeft ? a.left : a.right - w;
  st.left = `${Math.max(EDGE, Math.min(left, innerWidth - w - EDGE))}px`;
  st.right = "";
  st.transformOrigin = `${atLeft ? "left" : "right"} ${side === "below" ? "top" : "bottom"}`;
  panel.dataset.side = side;
  return side;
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
export function useAnchored(align: Align, onToggle?: (open: boolean, panel: HTMLElement) => void, options: OpenProps & { id?: string } = {}) {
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

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    // beforetoggle fires synchronously (toggle is queued), so keys pressed right after Escape see the true state.
    const before = (e: ToggleLike) => {
      openRef.current = e.newState === "open";
      hold(panel, openRef.current, held);
      if (openRef.current && triggerRef.current) place(panel, triggerRef.current, align);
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
      if (openRef.current && triggerRef.current && !(e.target instanceof Node && panel.contains(e.target))) place(panel, triggerRef.current, align, true);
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
  }, [align]);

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
  const room = { right: innerWidth - f.right - EDGE, left: f.left - EDGE };
  const end = rtl ? room.left : room.right, start = rtl ? room.right : room.left;
  const [first, other] = prefer === "end" ? [end, start] : [start, end];
  const side: InlineSide = first >= w || first >= other ? prefer : prefer === "end" ? "start" : "end";
  const right = (side === "end") !== rtl;
  st.left = `${Math.max(EDGE, Math.min(right ? f.right : f.left - w, innerWidth - w - EDGE))}px`;
  st.right = "";
  const pad = parseFloat(getComputedStyle(panel).paddingTop) || 0;
  const tall = Math.min(h, innerHeight - 2 * EDGE);
  st.top = `${Math.max(EDGE, Math.min(a.top - pad, innerHeight - EDGE - tall))}px`;
  st.bottom = "";
  st.maxHeight = `${innerHeight - 2 * EDGE}px`;
  st.transformOrigin = `${right ? "left" : "right"} top`;
  panel.dataset.side = right ? "right" : "left";
  return side;
}
