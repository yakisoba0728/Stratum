import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { returnFocus } from "../internal/focus.js";
import { registerModal } from "../internal/layers.js";
import { duration, reducedMotion, replayClass } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { place, type Align, type Side } from "../popover/place.js";
import { tourMessages } from "./messages.js";

/** What a step points at: an element, a ref to one, a CSS selector, or a function that finds one (browser only). */
export type TourTarget = Element | null | string | RefObject<Element | null> | (() => Element | null);

export interface TourStep {
  /** What the step points at. Without one (or when it isn't on the page), the step is a dialog in the middle. */
  target?: TourTarget;
  title: ReactNode;
  description?: ReactNode;
  /** More content under the description (an image, a link). */
  content?: ReactNode;
  /** Which side of the target the bubble prefers (it flips when there's no room). Default "bottom". */
  side?: Side;
  align?: Align;
}

export interface TourProps extends Omit<ComponentProps<"dialog">, "open" | "title" | "children"> {
  steps: TourStep[];
  /** Controlled: shown while true; the parent updates it from onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called when the tour closes (finished, skipped, Escape, the close button) or opens from defaultOpen. */
  onOpenChange?: (open: boolean) => void;
  /** The current step (0-based). Uncontrolled: `defaultStep` (default 0); it starts over at 0 on each open. */
  step?: number;
  defaultStep?: number;
  onStepChange?: (step: number) => void;
  /** Called when the last step's "완료" is pressed (then it closes). */
  onFinish?: () => void;
  /** Modal (default): the page is dimmed and inert, focus stays in the bubble, Escape closes. false: the page stays
   * usable around it (the dimming lets clicks through); Escape still closes while focus is in the bubble. */
  modal?: boolean;
  /** Room around the target inside the cut-out, in px. Default 8. */
  padding?: number;
  /** Hide the "건너뛰기" button. */
  hideSkip?: boolean;
}

const resolve = (t: TourTarget | undefined): Element | null => {
  if (t == null || typeof document === "undefined") return null;
  if (typeof t === "string") return document.querySelector(t);
  if (typeof t === "function") return t();
  return t instanceof Element ? t : t.current;
};

const CLOSE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
);

/** Whether a box is fully inside the viewport. */
const inView = (r: DOMRect) => r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;

/**
 * A guided tour (as Ant Design's Tour and Ark's Tour): one step at a time, the page dimmed around a cut-out over the
 * step's target and a bubble beside it with the step's title and text, "2 / 5", and 이전 · 다음 (완료 on the last) ·
 * 건너뛰기. A target off screen is scrolled into view first, and the cut-out and bubble follow it as it moves or resizes;
 * a step without a target (or whose target isn't on the page) shows as a dialog in the middle. Between steps the
 * cut-out glides to the next target (with reduced motion it only fades). Modal by default: focus is kept in the bubble
 * and Escape closes; `modal={false}` leaves the page usable. `open` and `step` may be controlled.
 */
export function Tour(props: TourProps) {
  const m = useMessages(tourMessages);
  const {
    steps, open: openProp, defaultOpen = false, onOpenChange, step: stepProp, defaultStep = 0, onStepChange, onFinish, modal = true,
    padding = 8, hideSkip = false, className, style, "aria-label": ariaLabel, ref, ...rest
  } = props;
  const [open, setOpen] = useOpenState(openProp, defaultOpen, onOpenChange);
  const [stepState, setStep] = useControllable(stepProp, defaultStep, onStepChange);
  const total = steps.length;
  const at = Math.max(0, Math.min(total - 1, stepState));
  const current = steps[at];
  // Mounted from the first client render on (a portal needs the document), and kept for the exit fade.
  const [client, setClient] = useState(false);
  const [shown, setShown] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const from = useRef<Element | null>(null);
  const uid = useId();
  const titleId = `${uid}t`, descId = `${uid}d`;
  const setDialog = useMergedRefs(dialog, ref);

  useEffect(() => setClient(true), []);
  // On screen while open, and for the exit fade after. Derived, not waited for: opening shows the dialog (and moves focus
  // into it) in the same commit, so a key pressed right after the click that opened it (Escape) already reaches it.
  const live = client && (open || shown);
  useEffect(() => {
    if (open) return setShown(true);
    const t = setTimeout(() => setShown(false), Math.max(duration("--dur"), 0));
    return () => clearTimeout(t);
  }, [open]);

  // Into the top layer (modal) or just shown; focus to the main button, and back where it was on close.
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el || !live) return;
    if (open && !el.open) {
      from.current = document.activeElement;
      el.removeAttribute("data-closing");
      if (modal && typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
      primary.current?.focus({ preventScroll: true });
    } else if (!open && el.open) {
      el.setAttribute("data-closing", "");
      const inside = el.contains(document.activeElement) || document.activeElement === document.body;
      const done = () => {
        if (el.open) el.close?.();
        el.removeAttribute("open");
      };
      const d = duration("--dur");
      if (d > 0) setTimeout(done, d);
      else done();
      if (inside && from.current instanceof HTMLElement) returnFocus(from.current);
    }
  }, [open, live, modal]);
  useEffect(() => {
    if (!open || !modal || !dialog.current) return;
    return registerModal(dialog.current);
  }, [open, modal, live]);

  // Places the cut-out over the target (padded) and the bubble beside it; no target: a closed cut-out in the middle
  // (the page all dimmed) and the bubble centred.
  const sync = () => {
    const h = hole.current, b = bubble.current, d = dialog.current;
    if (!h || !b || !d) return;
    const el = resolve(current?.target);
    if (el) {
      const r = el.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      d.style.setProperty("--tour-x", `${r.left - padding}px`);
      d.style.setProperty("--tour-y", `${r.top - padding}px`);
      d.style.setProperty("--tour-w", `${r.width + padding * 2}px`);
      d.style.setProperty("--tour-h", `${r.height + padding * 2}px`);
      d.style.setProperty("--tour-r", `${radius + padding / 2}px`);
      b.removeAttribute("data-center");
      place(b, el, { side: current?.side ?? "bottom", align: current?.align ?? "center", sideOffset: padding + 8 }, true);
    } else {
      d.style.setProperty("--tour-x", `${innerWidth / 2}px`);
      d.style.setProperty("--tour-y", `${innerHeight / 2}px`);
      d.style.setProperty("--tour-w", "0px");
      d.style.setProperty("--tour-h", "0px");
      b.setAttribute("data-center", "");
      for (const k of ["top", "left", "bottom", "right", "maxHeight"] as const) b.style[k] = "";
    }
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;

  // A new step: scroll its target into view if it isn't, glide the cut-out there (not while following a scroll).
  useLayoutEffect(() => {
    const d = dialog.current;
    if (!open || !live || !d) return;
    const el = resolve(current?.target);
    if (el && !inView(el.getBoundingClientRect())) el.scrollIntoView?.({ block: "center", inline: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    const first = !d.hasAttribute("data-placed");
    d.toggleAttribute("data-moving", !first);
    sync();
    // The bubble comes in afresh at each step (the same element: the button that was pressed keeps the focus).
    if (!first && bubble.current) replayClass(bubble.current, "tour-enter");
    // The button pressed may be gone (이전 on the first step): focus goes on to the main one.
    const a = document.activeElement;
    if (!a || a === document.body) primary.current?.focus({ preventScroll: true });
    d.setAttribute("data-placed", "");
    if (first) return;
    const t = setTimeout(() => d.removeAttribute("data-moving"), duration("--dur-slow") + 50);
    return () => clearTimeout(t);
  }, [open, live, at, current?.target]);

  // Follows the target as the page scrolls or resizes, or the target itself changes size.
  useEffect(() => {
    if (!open || !live) return;
    let frame = 0;
    const later = () => void (frame ||= requestAnimationFrame(() => { frame = 0; syncRef.current(); }));
    addEventListener("scroll", later, { capture: true, passive: true });
    addEventListener("resize", later);
    const el = resolve(current?.target);
    const ro = el && typeof ResizeObserver === "function" ? new ResizeObserver(later) : null;
    if (el) ro?.observe(el);
    return () => {
      removeEventListener("scroll", later, { capture: true });
      removeEventListener("resize", later);
      ro?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [open, live, at, current?.target]);

  // Each open starts at the first step (uncontrolled), and drops the placed flag so the cut-out appears in place.
  useEffect(() => {
    if (!open) {
      dialog.current?.removeAttribute("data-placed");
      return;
    }
    if (stepProp === undefined && stepState !== defaultStep) setStep(defaultStep);
  }, [open]);

  if (!live || !current) return null;

  const close = () => setOpen(false);
  const go = (i: number) => {
    if (i < 0) return;
    if (i >= total) {
      onFinish?.();
      return close();
    }
    setStep(i);
  };
  const last = at === total - 1;

  return createPortal(
    <dialog
      {...rest}
      ref={setDialog}
      className={cx("tour", className)}
      style={style as CSSProperties}
      data-modal={modal || undefined}
      aria-labelledby={ariaLabel ? undefined : titleId}
      aria-label={ariaLabel}
      aria-describedby={current.description != null ? descId : undefined}
      onCancel={(e) => {
        // Escape on a modal: closed through our state, so a controlled `open` decides.
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        rest.onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if (e.key === "Escape") {
          e.preventDefault();
          return close();
        }
        const t = e.target as HTMLElement;
        if (t.closest("input, textarea, select, [contenteditable]")) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const forward = (e.key === "ArrowRight") !== (getComputedStyle(e.currentTarget).direction === "rtl");
          e.preventDefault();
          go(at + (forward ? 1 : -1));
        }
      }}
    >
      <div ref={hole} className="tour-hole" aria-hidden />
      <div ref={bubble} className="tour-bubble" data-step={at}>
        <div className="tour-head">
          <h2 id={titleId} className="tour-title">{current.title}</h2>
          <button type="button" className="tour-close" aria-label={m.close} onClick={close}>{CLOSE}</button>
        </div>
        {current.description != null && <div id={descId} className="tour-description">{current.description}</div>}
        {current.content != null && <div className="tour-content">{current.content}</div>}
        <div className="tour-foot">
          <span className="tour-progress">
            <span aria-hidden>{at + 1} / {total}</span>
            <span className="sr-only">{m.progress(at + 1, total)}</span>
          </span>
          {!hideSkip && !last && <button type="button" className="btn btn-transparent btn-sm tour-skip" onClick={close}>{m.skip}</button>}
          {at > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => go(at - 1)}>{m.prev}</button>}
          <button ref={primary} type="button" className="btn btn-sm" data-autofocus="" onClick={() => go(at + 1)}>{last ? m.done : m.next}</button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
