import { Children, cloneElement, useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactElement, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { cx } from "../internal/cx.js";
import { isRtl } from "../internal/direction.js";
import { focusIsQuiet } from "../internal/focus.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { ARROW, layout, type Align, type OpenProps, type PlacementProps, type Side } from "../popover/place.js";

/** A side of the anchor (the same as `Side`). `start`/`end` follow the anchor's writing direction (`end` is right in LTR,
 *  left in RTL). */
export type Placement = Side;
type Config = {
  content: ReactNode; shortcut?: string; disabled?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void;
  side: Side; align: Align; sideOffset?: number; alignOffset?: number; arrow: boolean;
  /** Hover delay in ms. */
  delay?: number;
  /** Where React renders non-text content; moved into the bubble while it is this anchor's. */
  holder?: HTMLElement | null;
};
const isText = (c: ReactNode): c is string | number => typeof c === "string" || typeof c === "number";

// One shared bubble for every Tooltip. It waits DELAY on first hover; once one has shown, a neighbouring anchor shows
// at once and the bubble glides there (warm-up) until WARM ms after it last hid. GRACE keeps it up across a gap.
const DELAY = 500, GRACE = 100, WARM = 600, LONG_PRESS = 450, TOUCH_HOLD = 1500, GAP = 8;
const configs = new WeakMap<HTMLElement, { current: Config }>();
let tip: HTMLElement | null = null;
let tipText: HTMLElement, tipKbd: HTMLElement, tipArrow: HTMLElement;
let tipFor: HTMLElement | null = null;
let shown = false, byKey = false, hiddenAt = -Infinity, openTimer = 0, closeTimer = 0, pressTimer = 0;
// Which anchor a pending hover delay or long press belongs to, so letting go of that anchor cancels it.
let openFor: HTMLElement | null = null, pressFor: HTMLElement | null = null;
// Something else that answers Escape: a modal dialog, or a menu or popover (a hint popover is the bubble itself).
const LAYERS = 'dialog:modal, [popover]:not([popover="manual"], [popover="hint"]):popover-open';

/** Tells an anchor's owner its bubble came or went, unless the owner set that state through `open` itself. */
function report(t: HTMLElement | null, on: boolean) {
  const c = t && configs.get(t)?.current;
  if (c && c.open !== on) c.onOpenChange?.(on);
}
let muted: HTMLElement | null = null, pressed: HTMLElement | null = null;
// A controlled `open` anchor that gave the bubble to another one while its owner kept it open: it gets the bubble back
// once that other one hides.
let yielded: HTMLElement | null = null;

function bubble(): HTMLElement {
  if (tip) return tip;
  tip = document.createElement("div");
  tip.className = "tooltip";
  tip.id = "st-tooltip";
  tip.setAttribute("role", "tooltip");
  // The anchor carries the text (its name, or aria-describedby, which still reads hidden text); the floating copy
  // stays out of the reading order and out of landmark checks.
  tip.setAttribute("aria-hidden", "true");
  // `hint` never closes an open menu or popover; where it is missing, `manual` doesn't either.
  const probe = document.createElement("div");
  probe.setAttribute("popover", "hint");
  tip.setAttribute("popover", probe.popover === "hint" ? "hint" : "manual");
  tip.innerHTML = '<span class="tooltip-inner"><span class="tooltip-text"></span><kbd></kbd></span><span class="tooltip-arrow"></span>';
  tipText = tip.querySelector(".tooltip-text")!;
  tipKbd = tip.querySelector("kbd")!;
  tipArrow = tip.querySelector(".tooltip-arrow")!;
  // The browser may close a hint itself (light dismiss); state follows the event.
  tip.addEventListener("toggle", (e) => {
    if ((e as Event & { newState?: string }).newState === "closed") settle();
  });
  // Escape puts the tooltip away. When it came with keyboard focus (or nothing else is open) that is all this Escape
  // does, so a popover around it stays open until the next one; a bubble that only follows the pointer lets the
  // Escape through to the dialog or popover it was meant for.
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !shown) return;
    const own = byKey || !document.querySelector(LAYERS);
    muted = tipFor;
    hide();
    if (!own) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  // The pointer can move onto the bubble (to read or select it) without it closing; leaving it closes after GRACE,
  // unless it went back to the anchor. One that came with keyboard focus stays with the focus.
  tip.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && clearTimeout(closeTimer));
  tip.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch" && shown && !byKey && !tipFor?.contains(e.relatedTarget as Node | null)) closeTimer = window.setTimeout(hide, GRACE);
  });
  addEventListener("scroll", hide, { capture: true, passive: true });
  addEventListener("resize", hide);
  document.body.append(tip);
  return tip;
}

function settle() {
  if (tipFor?.getAttribute("aria-describedby") === tip?.id) tipFor?.removeAttribute("aria-describedby");
  const was = shown ? tipFor : null;
  if (shown) hiddenAt = performance.now();
  shown = false;
  tipFor = null;
  report(was, false);
  // Controlled `open`: a hide the owner didn't take up (scroll, blur, pointer out, Escape, light dismiss) comes back,
  // as a refused close does for Popover and Menu. Once the owner has rendered (it may have accepted the false).
  if (was && configs.get(was)?.current.open) {
    const t = was;
    setTimeout(() => {
      const c = configs.get(t)?.current;
      if (c?.open && !c.disabled && t.isConnected && !(shown && tipFor === t)) show(t);
    });
  } else if (yielded) {
    // So does one that gave way to the anchor just hidden, unless something showed meanwhile.
    const t = yielded;
    yielded = null;
    setTimeout(() => {
      const c = configs.get(t)?.current;
      if (c?.open && !c.disabled && t.isConnected && !shown) show(t);
    });
  }
}

/** Where the bubble lives: inside the anchor's modal dialog (outside it the dialog makes it inert, so the pointer could
 *  never rest on it), else the body. */
function hostOf(t: HTMLElement): HTMLElement {
  try {
    return t.closest<HTMLElement>("dialog:modal") ?? document.body;
  } catch {
    return document.body; // an engine without :modal
  }
}

/**
 * Puts the bubble on its preferred side, flips when that side lacks room, keeps it inside the viewport, and points the
 * arrow at the anchor's centre: the same maths as the panels (`layout()` in place.ts). Without `sideOffset` the bubble
 * sits GAP px from the anchor, the arrow inside that gap.
 */
function placeTip(t: HTMLElement, c: Config) {
  const el = tip!;
  tipArrow.hidden = !c.arrow;
  const l = layout(t.getBoundingClientRect(), { w: el.offsetWidth, h: el.offsetHeight }, {
    side: c.side, align: c.align, alignOffset: c.alignOffset, arrow: c.arrow, rtl: isRtl(t),
    sideOffset: c.sideOffset ?? (c.arrow ? GAP - ARROW : GAP),
    arrowPad: (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) + ARROW,
  });
  const across = l.side === "top" || l.side === "bottom";
  tipArrow.style.left = across ? `${l.arrow}px` : "";
  tipArrow.style.top = across ? "" : `${l.arrow}px`;
  el.style.transformOrigin = l.origin;
  el.dataset.side = l.side;
  el.dataset.align = c.align;
  el.style.left = `${l.x}px`;
  el.style.top = `${l.y}px`;
}

function fill(t: HTMLElement, c: Config) {
  // Text goes in as text; other content is React's, rendered into the anchor's holder, which moves in here.
  if (isText(c.content)) tipText.textContent = String(c.content);
  else if (c.holder) tipText.replaceChildren(c.holder);
  else tipText.textContent = "";
  tipKbd.textContent = c.shortcut ?? "";
  // The anchor is described by the bubble's text (rich content reads as its text). Icon buttons are already named by
  // the same text; only a different text is worth announcing.
  const said = (isText(c.content) ? String(c.content) : (c.holder?.textContent ?? "")).trim();
  if (said && said !== t.getAttribute("aria-label") && !t.hasAttribute("aria-describedby")) t.setAttribute("aria-describedby", tip!.id);
}

function show(t: HTMLElement, key = false) {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  const c = configs.get(t)?.current;
  if (!c || c.disabled) return;
  const el = bubble();
  const was = shown ? tipFor : null;
  // Into (or out of) a modal dialog: moving a showing popover hides it (without a toggle event), so the bubble starts
  // over there as a first show. A bubble whose dialog was removed under it comes back to the body the same way.
  const host = hostOf(t);
  const moved = el.parentElement !== host;
  if (moved) host.append(el);
  const wasOpen = shown && !moved;
  byKey = key;
  // Glide only from an open bubble on the same side; a first show (or a change of side) starts in place.
  el.toggleAttribute("data-glide", wasOpen && !reducedMotion());
  if (tipFor !== t) {
    if (tipFor?.getAttribute("aria-describedby") === el.id) tipFor.removeAttribute("aria-describedby");
    fill(t, c);
    if (wasOpen) animateOnce(tipText, "swap", [{ opacity: 0 }, { opacity: 1 }], { duration: duration("--dur-fast"), easing: easing("--ease-out") });
  }
  if (!wasOpen) el.showPopover();
  shown = true;
  tipFor = t;
  const before = el.dataset.side;
  placeTip(t, c);
  if (before !== el.dataset.side) el.removeAttribute("data-glide");
  if (was !== t) {
    if (yielded === t) yielded = null;
    else if (was && configs.get(was)?.current.open) yielded = was;
    report(was, false);
    report(t, true);
  }
}

/** A show the user asked for: a controlled tooltip only reports it and waits for its `open` prop. One whose owner already
 *  holds it open (the bubble went to another anchor meanwhile) shows again. */
function want(t: HTMLElement, key: boolean) {
  const c = configs.get(t)?.current;
  if (c?.open === undefined || c.open) show(t, key);
  else c.onOpenChange?.(true);
}

function hide() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  if (!shown || !tip) return;
  tip.hidePopover();
  settle();
}

const warm = () => shown || performance.now() - hiddenAt < WARM;
const blocked = (t: HTMLElement) => muted === t || !!configs.get(t)?.current.disabled || t.getAttribute("aria-expanded") === "true";

/** `key`: shown by keyboard focus (at once, and it owns the next Escape). */
function enter(t: HTMLElement, key: boolean) {
  clearTimeout(closeTimer);
  if (blocked(t) || (tipFor === t && shown)) return;
  clearTimeout(openTimer);
  if (key || warm()) want(t, key);
  else {
    openFor = t;
    openTimer = window.setTimeout(() => want(t, false), configs.get(t)?.current.delay ?? DELAY);
  }
}

function leave(t: HTMLElement) {
  clearTimeout(openTimer);
  if (muted === t) muted = null;
  if (tipFor === t) closeTimer = window.setTimeout(hide, GRACE);
}

function attach(t: HTMLElement): () => void {
  const off = () => !!configs.get(t)?.current.disabled;
  const on: [string, (e: never) => void, boolean?][] = [
    ["pointerenter", (e: PointerEvent) => e.pointerType !== "touch" && enter(t, false)],
    ["pointerleave", (e: PointerEvent) => e.pointerType !== "touch" && leave(t)],
    // Pressing the anchor puts its tooltip away until the pointer leaves: the action is the point now.
    ["pointerdown", (e: PointerEvent) => {
      // A new press is a new gesture: a long press the browser sent no click after (Chrome on Android doesn't count it
      // as a tap) must not swallow this one's click.
      if (pressed === t) pressed = null;
      if (e.pointerType !== "touch") {
        muted = t;
        return hide();
      }
      clearTimeout(pressTimer);
      // A disabled tooltip leaves touch alone: no long press, so the next click and the context menu go through.
      if (off()) return;
      pressFor = t;
      pressTimer = window.setTimeout(() => {
        if (off()) return;
        pressed = t;
        want(t, false);
      }, LONG_PRESS);
    }],
    ["pointerup", release],
    ["pointercancel", release],
    ["contextmenu", (e: PointerEvent) => (pressed === t || (e.pointerType === "touch" && !off())) && e.preventDefault()],
    // A long press only shows the tooltip; it doesn't also press the button (or open its popover).
    ["click", (e: MouseEvent) => {
      if (pressed !== t) return;
      pressed = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true],
    // Nor a click from the keyboard (Enter, Space), which comes with no pointerdown.
    ["keydown", () => pressed === t && (pressed = null)],
    // Keyboard focus shows it at once; a click's focus, or focus handed back by a closing menu, doesn't.
    ["focus", () => !focusIsQuiet() && t.matches(":focus-visible") && enter(t, true)],
    ["blur", () => {
      if (tipFor === t) hide();
      if (muted === t) muted = null;
    }],
  ];
  function release() {
    clearTimeout(pressTimer);
    if (pressed === t) closeTimer = window.setTimeout(hide, TOUCH_HOLD);
  }
  for (const [type, fn, capture] of on) t.addEventListener(type, fn as EventListener, capture);
  return () => {
    for (const [type, fn, capture] of on) t.removeEventListener(type, fn as EventListener, capture);
    // A hover delay or long press still running for this anchor would show a bubble for a node that is gone.
    if (openFor === t) clearTimeout(openTimer);
    if (pressFor === t) clearTimeout(pressTimer);
    if (tipFor === t) hide();
    if (muted === t) muted = null;
    if (pressed === t) pressed = null;
    if (yielded === t) yielded = null;
  };
}

export interface TooltipProps extends Omit<HTMLAttributes<HTMLElement>, "content" | "children">, OpenProps, PlacementProps {
  /**
   * What the bubble shows: usually a short text. Other content (a line with a `<b>`, two lines) is rendered by React into
   * the bubble; the anchor's accessible description is then its text, so keep it readable as plain text (no icons
   * without words, nothing interactive: the bubble can't take focus).
   */
  content: ReactNode;
  /** How long a hover waits before showing, in ms (default 500). Keyboard focus shows at once, and so does a warm-up. */
  delay?: number;
  /** A shortcut hint shown beside the text ("⌘K"). */
  shortcut?: string;
  /** Preferred side (default "top"); it flips when that side lacks room. `start`/`end` mirror in right-to-left text. */
  side?: Side;
  /** The older name of `side`, still read when `side` isn't given. */
  placement?: Placement;
  /** Which edge of the anchor the bubble lines up with (default "center"). */
  align?: Align;
  /** Gap between the anchor and the arrow's tip, in px (default 2, so the bubble is 8px away; 8 without the arrow). */
  sideOffset?: number;
  /** The arrow pointing at the anchor's centre (default true). */
  arrow?: boolean;
  /**
   * One element that takes a ref (a button, a link). Other props given to Tooltip are passed on to it, joined with its
   * own: handlers both run (the child's first), `className` and `style` combine, anything else given here wins.
   */
  children: ReactElement;
  ref?: Ref<HTMLElement>;
  /** Never shows (and hides if showing), e.g. where the label is already on screen. */
  disabled?: boolean;
}

/**
 * Describes its child in a small bubble: after a 500ms hover, at once on keyboard focus, or on a long press. Once one
 * tooltip is showing, its neighbours show without waiting and the bubble glides between them. Escape hides it.
 * There is one bubble, so one tooltip shows at a time: a controlled `open` tooltip gives way (reporting false) when
 * another one shows, and comes back when that one hides if its owner kept `open` true.
 */
export function Tooltip({ content, delay, shortcut, side: sideProp, placement = "top", align = "center", sideOffset, alignOffset, arrow = true, disabled, open, defaultOpen, onOpenChange, children, ref, ...rest }: TooltipProps) {
  const anchor = useRef<HTMLElement | null>(null);
  const bound = useRef<{ el: HTMLElement; off: () => void } | null>(null);
  // Non-text content renders through a portal into a detached holder; fill() moves it into the bubble. Browser only.
  const rich = content != null && typeof content !== "boolean" && !isText(content);
  const [holder, setHolder] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!rich) return;
    const el = document.createElement("span");
    el.className = "tooltip-content";
    setHolder(el);
    return () => {
      el.remove();
      setHolder(null);
    };
  }, [rich]);
  const side = sideProp ?? placement;
  const config = useRef<Config>({ content, shortcut, side, align, arrow });
  config.current = { content, shortcut, side, align, sideOffset, alignOffset, arrow, disabled, open, onOpenChange, delay, holder: rich ? holder : null };

  // Listeners follow the child's element: a new element (the child swapped, or re-rendered as another tag) is
  // attached and the old one let go. The merged ref below changes when the child's own ref does (often an inline
  // callback), so React hands it null and then the same element on such commits; only a null that is still there a
  // microtask later lets go.
  const bind = useCallback(() => {
    const t = anchor.current;
    if (bound.current?.el === t) return;
    bound.current?.off();
    bound.current = null;
    if (!t) return;
    configs.set(t, config);
    bound.current = { el: t, off: attach(t) };
  }, []);
  const setAnchor = useCallback((node: HTMLElement | null) => {
    anchor.current = node;
    if (node) bind();
    else queueMicrotask(bind);
  }, [bind]);

  useEffect(() => {
    const t = anchor.current;
    if (t && open === undefined && defaultOpen) show(t);
  }, []);
  // Controlled: the bubble follows `open`. Disabled wins over both.
  useEffect(() => {
    const t = anchor.current;
    if (!t) return;
    const mine = tipFor === t && shown;
    if (disabled || open === false) {
      if (mine) hide();
    } else if (open && !mine) show(t);
  }, [open, disabled]);
  // A label that changes while its bubble is up (a toggle's "켜기" → "끄기") updates in place.
  useEffect(() => {
    const t = anchor.current;
    if (t && tipFor === t && shown) {
      fill(t, config.current);
      placeTip(t, config.current);
    }
  }, [content, shortcut, side, align, sideOffset, alignOffset, arrow, holder]);

  const child = Children.only(children) as ReactElement<Record<string, unknown>>;
  // Props given to Tooltip join the child's own instead of replacing them: both handlers run (the child's first),
  // classes and styles combine.
  const own = child.props;
  const merged: Record<string, unknown> = { ...rest };
  for (const [k, v] of Object.entries(rest)) {
    const mine = own[k];
    if (/^on[A-Z]/.test(k) && typeof v === "function" && typeof mine === "function") {
      merged[k] = (...args: unknown[]) => {
        mine(...args);
        v(...args);
      };
    }
  }
  if (rest.className && own.className) merged.className = cx(own.className as string, rest.className);
  if (rest.style && own.style) merged.style = { ...(own.style as object), ...rest.style };
  const childRef = useMergedRefs(own.ref as Ref<HTMLElement>, ref, setAnchor);
  // `title` would show the browser's own tooltip on top of this one.
  const anchorEl = cloneElement(child, { ...merged, title: undefined, ref: childRef });
  return rich && holder ? <>{anchorEl}{createPortal(content, holder)}</> : anchorEl;
}
