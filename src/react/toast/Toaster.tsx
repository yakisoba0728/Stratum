import { useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ComponentProps, type FocusEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { returnFocus } from "../internal/focus.js";
import { useHydrated } from "../internal/platform.js";
import { subscribeModals, topModal } from "../internal/layers.js";
import { animateOnce, easing, ms, reducedMotion } from "../internal/motion.js";
import { dismiss, getItems, isPaused, remaining, setPaused, subscribe, type ToastItem, type ToastTone } from "./store.js";
import { toasterMessages } from "./messages.js";

export interface ToasterProps extends Omit<ComponentProps<"section">, "children"> {
  /** Accessible name of the region. */
  label?: string;
  /** Accessible name of each card's close button. */
  closeLabel?: string;
  /**
   * Keys that move focus to the newest toast's first button (its action, else close), so a keyboard user can reach
   * "실행 취소" before it runs out: every clock stops while focus is in the stack. Default "Alt+T" (⌥T on a Mac).
   * Modifiers Alt, Ctrl, Shift, Meta joined with "+"; a letter matches by the physical key when the layout types
   * something else (Hangul, or ⌥ on a Mac). `false` turns it off.
   */
  hotkey?: string | false;
}

const GAP = 8;
const PILE = 3;
/** Pointer travel before a press on a card becomes a swipe; until then it can still select the text. */
const SLOP = 4;
/** A message waits this long before it is written into its live region, so a region just mounted (the host moved
 *  into a modal) is already known to the screen reader; each stays this long before it is cleared. */
const SPEAK_MS = 100, KEEP_MS = 5000;

// The rev of each toast already announced. Cards are not live regions themselves (a new node already holding text,
// or one switching from status to alert, is read out unreliably); the host keeps two empty live regions and writes
// each new or updated message into one. The host remounting (into or out of a modal) never repeats one.
const heard = new WeakMap<ToastItem, number>();

/** Whether a keydown is `combo` ("Alt+T"): exact modifiers; a letter by its character, or by its physical key when
 *  the layout types something other than a Latin letter. */
function isHotkey(e: KeyboardEvent, combo: string) {
  const parts = combo.toLowerCase().split("+").map((k) => (k.trim() === "control" ? "ctrl" : k.trim()));
  const key = parts.pop() ?? "";
  const mods = { alt: e.altKey, ctrl: e.ctrlKey, shift: e.shiftKey, meta: e.metaKey };
  for (const [m, on] of Object.entries(mods)) if (parts.includes(m) !== on) return false;
  if (/^[a-z]$/.test(key)) return /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() === key : e.code === `Key${key.toUpperCase()}`;
  return e.key.toLowerCase() === key;
}

// The same marks as Alert's tones (warning is Dialog's triangle). Neutral has none: the message stands on its own.
const paths: Record<ToastTone, ReactNode> = {
  neutral: null,
  success: <><circle cx="12" cy="12" r="10" /><path className="toast-tick" d="m9 12 2 2 4-4" /></>,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
  warning: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></>,
  danger: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  loading: <path className="toast-spin" d="M21 12a9 9 0 1 1-6.22-8.56" />,
};
const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);

/**
 * Host for `toast()`: a fixed-width band at the bottom centre. Every card has the same width, so stacking and fanning
 * out only change heights and positions, never line breaks. It is a manual popover (top layer) and moves inside the
 * newest open modal, so toasts stay visible and clickable over a modal dialog. Messages are read out politely (a
 * danger toast assertively) through two live regions inside it; `hotkey` (Alt+T) takes focus to the newest toast.
 * A warning stays polite: it asks for attention later, not now, and an assertive one would cut off whatever the
 * screen reader is saying (often the result of the very action that raised it). Something failed: that is `danger`.
 */
export function Toaster(props: ToasterProps) {
  const m = useMessages(toasterMessages);
  const { label = m.label, closeLabel = m.close, hotkey = "Alt+T", className, onPointerLeave, onFocus, onBlur, ...rest } = props;
  const items = useSyncExternalStore(subscribe, getItems, getItems);
  const modal = useSyncExternalStore(subscribeModals, topModal, () => null);
  // The portal only exists in the browser; the server and the hydrating render both draw nothing.
  const hydrated = useHydrated();
  // Where focus was before it entered the toasts; a keyboard dismissal of the last card hands it back there.
  const origin = useRef<HTMLElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const hostRef = useRef<HTMLElement>(null);
  const polite = useRef<HTMLDivElement>(null);
  const assertive = useRef<HTMLDivElement>(null);
  const latest = useRef(items);
  latest.current = items;
  const shownHost = useRef<HTMLElement | null>(null);
  const cards = useRef(new Map<number, HTMLElement>());
  const placed = useRef(new WeakSet<HTMLElement>());
  const leaving = useRef(new WeakSet<HTMLElement>());
  const drains = useRef(new WeakMap<HTMLElement, Animation>());
  const slot = useRef(new Map<number, { n: number; y: number; dx: number }>());
  const liveCount = items.filter((it) => !it.leaving).length;
  // Focus inside holds the clocks; remembered, since focus can leave without a blur (see the layout effect).
  const focused = useRef(false);
  // The heights placement last used, per card body; a body that has since changed size (see `ro`) places again.
  const measured = useRef(new WeakMap<Element, number>());
  const ro = useRef<ResizeObserver | null>(null);
  const seen = useRef(new Set<Element>());
  const [, remeasure] = useReducer((n: number) => n + 1, 0);

  const expand = (on: boolean) => {
    setPaused(on);
    setExpanded(on && liveCount > 1);
  };

  // A tab in the background holds every clock, so a toast (an undo) never runs out unseen. Unmounting lets go of both
  // holds: a Toaster removed while hovered would otherwise leave the clocks paused for the next one.
  useEffect(() => {
    const sync = () => setPaused(document.visibilityState === "hidden", "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      setPaused(false, "hidden");
      setPaused(false);
    };
  }, []);

  // Stack: the newest at rest, up to two older cards peeking above it at its height; fanned out, every card at its
  // own height. Placement is imperative (measured heights), like the prototype; React renders content only.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (shownHost.current !== host) {
      // A new host (moved into or out of a modal) never sees the pointer leave the old one; start unpaused and let
      // the next pointer move over a card pause again.
      if (shownHost.current) expand(false);
      shownHost.current = host;
      host.showPopover?.();
    }
    const live = items.filter((it) => !it.leaving);
    for (const it of live) {
      if (heard.get(it) === it.rev) continue;
      heard.set(it, it.rev);
      speak(cards.current.get(it.id)?.querySelector(".toast-message")?.textContent ?? "", it.tone === "danger");
    }
    if (!live.length && expanded) setExpanded(false);
    for (const id of slot.current.keys()) if (!live.some((it) => it.id === id)) slot.current.delete(id);
    const body = (el: HTMLElement) => {
      const b = el.querySelector<HTMLElement>(".toast-body")!, h = b.offsetHeight;
      measured.current.set(b, h);
      return h;
    };
    const front = live.at(-1);
    const frontH = front ? body(cards.current.get(front.id)!) : 0;
    const motion = typeof host.animate === "function";
    const still = motion && reducedMotion();
    let acc = 0;
    live.toReversed().forEach((it, n) => {
      const el = cards.current.get(it.id)!;
      const s = slot.current.get(it.id) ?? { n, y: 0, dx: 0 };
      const back = n > s.n;
      // Pushed back: a beat late, as if the newcomer shoved it. Pulled forward: a spring. Fanning out: one after another.
      el.style.setProperty("--move", back || expanded ? "var(--ease-emph)" : "var(--ease-spring)");
      el.style.setProperty("--wait", `${expanded ? 22 * n : back ? 60 : 0}ms`);
      el.style.setProperty("--depth", String(Math.min(n, PILE - 1)));
      el.style.zIndex = String(100 - n);
      let h: number, scale: number;
      if (expanded) {
        h = body(el);
        s.y = -acc;
        acc += h + GAP;
        scale = 1;
      } else {
        const k = Math.min(n, PILE - 1);
        s.y = -GAP * k;
        h = frontH;
        scale = 1 - 0.05 * k;
      }
      s.n = n;
      slot.current.set(it.id, s);
      toggle(el, "behind", !expanded && n > 0);
      toggle(el, "hidden", !expanded && n >= PILE);
      // A card's first placement (a new toast, or every card after the host moved into a modal) does not transition.
      const first = !placed.current.has(el);
      if (first) el.style.transition = "none";
      Object.assign(el.style, { height: `${h}px`, scale: String(scale), translate: `${s.dx}px ${s.y}px` });
      if (first) {
        void el.offsetWidth;
        el.style.transition = "";
        placed.current.add(el);
      }
      if (motion && it.shown !== it.rev) {
        const entering = it.shown === undefined;
        it.shown = it.rev;
        swap(el, entering, still);
        if (entering) {
          // Rises from just below the screen's bottom edge, overshoots a little and settles. The rise eases out gently,
          // not front-loaded: almost all of the trip is on screen, so it has to take visible time. A spring curve covered
          // most of it in the first frames and the card seemed to pop into place.
          const below = h + parseFloat(getComputedStyle(host).bottom) + 16;
          if (still) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms("--dur") });
          else animateOnce(el, "enter", [
            { transform: `translateY(${below}px)`, easing: "cubic-bezier(0.25, 0.6, 0.35, 1)" },
            { transform: "translateY(-6px)", offset: 0.66, easing: "cubic-bezier(0.45, 0, 0.55, 1)" },
            { transform: "none" },
          ], { duration: ms("--dur-slow") * 1.9 });
        }
      }
      drain(el, it);
    });
    host.style.height = `${expanded ? Math.max(0, acc - GAP) : live.length ? frontH + GAP * (Math.min(live.length, PILE) - 1) : 0}px`;

    for (const it of items) {
      const el = it.leaving && cards.current.get(it.id);
      if (!el || leaving.current.has(el) || !motion) continue;
      leaving.current.add(el);
      drains.current.get(el)?.pause();
      // The front card (or any card while fanned out) drops off the bottom edge; one hidden in the pile sinks into it.
      const sink = el.hasAttribute("data-behind");
      const below = el.offsetHeight + parseFloat(getComputedStyle(host).bottom) + 16;
      const kf: Keyframe[] = still
        ? [{ opacity: 1 }, { opacity: 0 }]
        : sink
          ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.9)" }]
          : [{ opacity: 1, transform: "none" }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: `translateY(${below}px)` }];
      animateOnce(el, "enter", kf, { duration: still || sink ? ms("--dur") : ms("--dur") * 1.35, delay: it.leaving!.delay, easing: easing("--ease-in"), fill: "forwards" });
    }

    // Heights are measured here, on a render: a message that wraps differently later (the band follows the window's
    // width; a node in it loads) would be clipped at the card's top edge, or leave a gap. A body that changed size
    // since it was measured places the stack again (a render: nothing replays, every animation above runs once).
    if (typeof ResizeObserver === "function") {
      ro.current ??= new ResizeObserver((entries) => {
        if (entries.some(({ target }) => measured.current.has(target) && measured.current.get(target) !== (target as HTMLElement).offsetHeight)) remeasure();
      });
      const now = new Set<Element>(live.map((it) => cards.current.get(it.id)!.querySelector(".toast-body")!));
      // A card that left is let go, so the observer doesn't keep it alive.
      for (const b of seen.current) if (!now.has(b)) { seen.current.delete(b); ro.current.unobserve(b); }
      for (const b of now) if (!seen.current.has(b)) { seen.current.add(b); ro.current.observe(b); }
    }

    // Focus can leave without a blur: its button removed (the card dismissed in code, or updated without its action) or
    // made inert while it had focus. Engines don't all send one then, and the clocks would stay held.
    const a = document.activeElement;
    if (focused.current && !(a && host.contains(a) && !a.closest("[inert]")) && !host.matches(":hover")) {
      focused.current = false;
      expand(false);
    }
  });
  useEffect(() => () => { ro.current?.disconnect(); ro.current = null; seen.current = new Set(); }, []);

  // The hotkey focuses the newest toast's first button; focus inside pauses every clock (onFocus below).
  useEffect(() => {
    if (!hotkey) return;
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !isHotkey(e, hotkey)) return;
      const newest = latest.current.filter((it) => !it.leaving).at(-1);
      const button = newest && cards.current.get(newest.id)?.querySelector<HTMLElement>("button");
      if (!button) return;
      e.preventDefault();
      button.focus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [hotkey]);

  // Writes a message into the polite (or, for danger, the assertive) region as a new line, which is read out once.
  function speak(text: string, urgent: boolean) {
    if (!text.trim()) return;
    setTimeout(() => {
      const region = (urgent ? assertive : polite).current;
      if (!region) return;
      const line = document.createElement("div");
      line.textContent = text;
      region.append(line);
      setTimeout(() => line.remove(), KEEP_MS);
    }, SPEAK_MS);
  }

  // Time left: each card drains its own line, in step with its clock (paused, resumed, restarted on update).
  function drain(el: HTMLElement, it: ToastItem) {
    const line = el.querySelector<HTMLElement>(".toast-time");
    if (!line || typeof line.animate !== "function") return;
    let a = drains.current.get(el);
    const left = remaining(it);
    if (it.life === undefined || left === undefined) {
      a?.cancel();
      drains.current.delete(el);
      return;
    }
    if (!a || a.effect?.getTiming().duration !== it.life) {
      a?.cancel();
      a = line.animate([{ scale: "1 1" }, { scale: "0 1" }], { duration: it.life, fill: "forwards" });
      drains.current.set(el, a);
    }
    a.currentTime = it.life - left;
    if (isPaused()) a.pause();
    else a.play();
  }

  // Swipe sideways to dismiss: far or fast enough flings it away, else it springs back. A press that hasn't moved
  // sideways yet is left alone, so the message can still be selected (double-click, or a drag that starts downward).
  function swipe(e: ReactPointerEvent<HTMLElement>, it: ToastItem) {
    const el = e.currentTarget;
    if (e.button !== 0 || (e.target as Element).closest("button") || el.hasAttribute("data-behind")) return;
    const x0 = e.clientX, y0 = e.clientY;
    const t0 = performance.now();
    const s = slot.current.get(it.id)!;
    let dx = 0, dragging = false;
    const move = (m: PointerEvent) => {
      // The button came up somewhere this card never heard of: the press is over.
      if (m.buttons === 0) return up();
      if (!dragging) {
        const ax = Math.abs(m.clientX - x0), ay = Math.abs(m.clientY - y0);
        if (ax < SLOP && ay < SLOP) return;
        if (ay > ax) return stop();
        dragging = true;
        el.setPointerCapture?.(m.pointerId);
        el.setAttribute("data-dragging", "");
      }
      getSelection()?.removeAllRanges();
      dx = m.clientX - x0;
      s.dx = dx;
      el.style.translate = `${dx}px ${s.y}px`;
      el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 260));
    };
    // Move is heard on the card (captured once dragging); the release anywhere, so a press that leaves the card before it
    // counts as a drag still ends, and its listeners never stay behind to drag the card on a later hover.
    const stop = () => {
      el.removeEventListener("pointermove", move);
      removeEventListener("pointerup", up, true);
      removeEventListener("pointercancel", up, true);
    };
    const up = () => {
      stop();
      if (!dragging) return;
      el.removeAttribute("data-dragging");
      const v = Math.abs(dx) / Math.max(1, performance.now() - t0);
      if (Math.abs(dx) > 80 || (v > 0.5 && Math.abs(dx) > 16)) {
        const to = Math.sign(dx) * (el.offsetWidth + 80);
        const a = el.animate?.([{ translate: `${dx}px ${s.y}px`, opacity: el.style.opacity }, { translate: `${to}px ${s.y}px`, opacity: 0 }], { duration: 180, easing: easing("--ease-out"), fill: "forwards" });
        if (a) a.finished.then(() => dismiss(it.id, true), () => dismiss(it.id, true));
        else dismiss(it.id, true);
      } else {
        s.dx = 0;
        el.setAttribute("data-springback", "");
        el.style.opacity = "";
        el.style.translate = `0px ${s.y}px`;
        setTimeout(() => el.removeAttribute("data-springback"), 320);
      }
    };
    el.addEventListener("pointermove", move);
    addEventListener("pointerup", up, true);
    addEventListener("pointercancel", up, true);
  }

  // A keyboard dismissal (Enter/Space on a card's button: a click with no pointer detail) would drop focus with the
  // card. It moves to the next remaining card's close button (or the previous one), else back where it came from.
  function handOff(e: MouseEvent, id: number) {
    if (e.detail !== 0) return;
    const rest = items.filter((x) => !x.leaving);
    const i = rest.findIndex((x) => x.id === id);
    const next = rest[i + 1] ?? rest[i - 1];
    const close = next && cards.current.get(next.id)?.querySelector<HTMLElement>(".toast-close");
    if (close) close.focus();
    else returnFocus(origin.current?.isConnected ? origin.current : null);
  }

  if (!hydrated) return null;
  return createPortal(
    <section
      ref={hostRef}
      popover="manual"
      role="region"
      aria-label={label}
      className={cx("toaster", className)}
      data-expanded={expanded || undefined}
      onPointerLeave={(e) => {
        if (!e.currentTarget.contains(document.activeElement)) expand(false);
        onPointerLeave?.(e);
      }}
      // Focus inside pauses and fans out, so a focused button is never hidden in the pile.
      onFocus={(e: FocusEvent<HTMLElement>) => {
        const from = e.relatedTarget as HTMLElement | null;
        if (!e.currentTarget.contains(from)) origin.current = from;
        focused.current = true;
        expand(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        const host = e.currentTarget;
        if (!host.contains(e.relatedTarget as Node | null)) {
          focused.current = false;
          if (!host.matches(":hover")) expand(false);
        }
        onBlur?.(e);
      }}
      aria-keyshortcuts={hotkey ? hotkey.replace(/\bctrl\b/i, "Control") : undefined}
      {...rest}
    >
      {/* Always mounted and empty until a message is written in; see speak(). */}
      <div ref={polite} className="toaster-live" role="status" aria-live="polite" />
      <div ref={assertive} className="toaster-live" role="alert" aria-live="assertive" />
      {items.map((it) => (
        <div
          key={it.id}
          ref={(el) => {
            if (!el) return;
            cards.current.set(it.id, el);
            return () => void (cards.current.get(it.id) === el && cards.current.delete(it.id));
          }}
          className="toast"
          data-tone={it.tone}
          data-leaving={it.leaving ? "" : undefined}
          aria-hidden={it.leaving ? true : undefined}
          inert={!!it.leaving}
          onPointerEnter={() => expand(true)}
          onPointerDown={(e) => swipe(e, it)}
        >
          <div className="toast-body">
            {paths[it.tone] && <span className="toast-icon"><Icon>{paths[it.tone]}</Icon></span>}
            <p className="toast-message" title={typeof it.message === "string" ? it.message : undefined}>{it.message}</p>
            {it.action && (
              <button
                type="button"
                className="toast-action"
                onClick={(e) => {
                  handOff(e, it.id);
                  dismiss(it.id);
                  it.action!.onClick();
                }}
              >
                {it.action.label}
              </button>
            )}
            <button type="button" className="toast-close" aria-label={closeLabel} onClick={(e) => { handOff(e, it.id); dismiss(it.id); }}>
              <Icon><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Icon>
            </button>
          </div>
          <span className="toast-time" aria-hidden />
        </div>
      ))}
    </section>,
    modal ?? document.body,
  );
}

const toggle = (el: HTMLElement, name: string, on: boolean) => (on ? el.setAttribute(`data-${name}`, "") : el.removeAttribute(`data-${name}`));

// The icon pops and the words rise once the card has nearly landed (or at once when a loading toast resolves);
// a success tick draws itself.
function swap(el: HTMLElement, entering: boolean, still: boolean) {
  if (still) return;
  const wait = entering ? 220 : 0;
  const icon = el.querySelector(".toast-icon");
  const text = el.querySelector(".toast-message");
  const tick = el.querySelector(".toast-tick");
  const slow = ms("--dur-slow");
  if (icon) animateOnce(icon, "swap", [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], { duration: slow, delay: wait, easing: easing("--ease-spring"), fill: "backwards" });
  if (text) animateOnce(text, "swap", [{ opacity: 0, translate: `0 ${getComputedStyle(el).getPropertyValue("--rise")}` }, { opacity: 1, translate: "0 0" }], { duration: ms("--dur"), delay: wait, easing: easing("--ease-out"), fill: "backwards" });
  if (tick) animateOnce(tick, "swap", [{ strokeDashoffset: 16 }, { strokeDashoffset: 0 }], { duration: slow * 1.25, delay: wait + ms("--dur") * 0.5, easing: easing("--ease-out"), fill: "both" });
}
