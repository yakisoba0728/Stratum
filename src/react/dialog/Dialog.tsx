import { cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type MouseEvent as ReactMouseEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { animateOnce, dropsAtOnce, duration, easing } from "../internal/motion.js";
import { useControllable } from "../internal/controllable.js";
import { quietly, returnFocus } from "../internal/focus.js";
import { registerModal, topModal } from "../internal/layers.js";
import { useMergedRefs } from "../internal/refs.js";
import { renderTrigger, type Trigger, type TriggerProps } from "../popover/place.js";

type Part = "title" | "description";
/** `mark` records the id a part ended up with (its own, or ours), or "" when it unmounts. `request` asks to close, the
 * way Escape and a backdrop click do. */
const DialogContext = createContext<{
  ids: Record<Part, string>;
  mark: (part: Part, id: string) => void;
  observe: (node: HTMLElement | null) => (() => void) | undefined;
  request: () => void;
} | null>(null);

// Background scroll stays put while any modal is open. Only a page that had a space-taking scrollbar keeps its room
// (a stable gutter, or padding where the gutter isn't honoured: WebKit ignores it on a root with overflow hidden), so
// nothing shifts either way.
let locks = 0;
let saved: [string, string, string] = ["", "", ""];
function lockScroll() {
  const root = document.documentElement;
  if (locks++ === 0) {
    saved = [root.style.overflow, root.style.scrollbarGutter, root.style.paddingRight];
    const bar = innerWidth - root.clientWidth;
    const pad = parseFloat(getComputedStyle(root).paddingRight) || 0;
    root.style.overflow = "hidden";
    if (bar > 0) root.style.scrollbarGutter = "stable";
    const lost = bar - (innerWidth - root.clientWidth);
    if (lost > 0) {
      root.style.scrollbarGutter = saved[1];
      root.style.paddingRight = `${pad + lost}px`;
    }
  }
  return () => {
    if (--locks > 0) return;
    [root.style.overflow, root.style.scrollbarGutter, root.style.paddingRight] = saved;
  };
}

// Pinned-actions hairline, fade edges and keyboard scrolling, from the body's overflow and scroll position.
function edges(el: HTMLElement) {
  const b = el.querySelector<HTMLElement>(".dialog-body");
  if (!b) return;
  const overflow = b.scrollHeight > b.clientHeight + 1;
  el.toggleAttribute("data-scrolls", overflow);
  b.toggleAttribute("data-fade-top", overflow && b.scrollTop > 2);
  b.toggleAttribute("data-fade-bottom", overflow && b.scrollTop + b.clientHeight < b.scrollHeight - 2);
  if (overflow) b.tabIndex = 0;
  else b.removeAttribute("tabindex");
}

// WebKit does not focus a button on click, so the opener is the last element the user pressed or typed on.
let lastInput: Element | null = null;
const track = (e: Event) => (lastInput = e.target instanceof Element ? e.target : null);
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", track, true);
  document.addEventListener("keydown", track, true);
}
const opener = (): HTMLElement | null => {
  const active = document.activeElement;
  const el = active && active !== document.body ? active : lastInput;
  return (el?.closest<HTMLElement>("button, a, input, select, textarea, [tabindex]") ?? (el instanceof HTMLElement ? el : null));
};

export interface DialogProps extends Omit<ComponentProps<"dialog">, "open"> {
  /** Controlled: the parent owns the state and updates it from onOpenChange. */
  open?: boolean;
  /** Uncontrolled: shown on mount; it then closes itself when the user asks. */
  defaultOpen?: boolean;
  /** Called with false when the user asks to close (Escape, backdrop click, Dialog.Close, a native `<form method="dialog">`),
   * and with true when the `trigger` is pressed. */
  onOpenChange?: (open: boolean) => void;
  /** The button that opens it: an element (it receives the trigger props and ref; its own onClick runs first and can
   * preventDefault) or a render function that spreads them on its own element. It gets `aria-haspopup="dialog"` and
   * `aria-expanded`, and focus returns to it on close. Without `open`, the dialog keeps its own state. */
  trigger?: Trigger;
  size?: "md" | "lg";
  /** When false, Escape, backdrop clicks and `<form method="dialog">` submits are refused with a small nudge instead of
   * closing (e.g. while work runs). */
  dismissible?: boolean;
}

/**
 * Modal dialog on the native `<dialog>` + `showModal()`. Compose with Dialog.Body (Title, Description, content) and
 * Dialog.Actions; Dialog.Close around a button makes it ask to close. Open it with `trigger` (no state needed) or
 * `open`. Focus goes to the first `[data-autofocus]` element (else the browser's first focusable) and returns to the
 * trigger (else the opener) on close. Content stays mounted through the exit animation and unmounts after it.
 */
function DialogRoot({ open: openProp, defaultOpen = false, onOpenChange, trigger, size = "md", dismissible = true, className, children, ref, id: idProp, ...rest }: DialogProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const inner = useRef<HTMLDialogElement | null>(null);
  const dialogRef = useMergedRefs(inner, ref);
  const from = useRef<HTMLElement | null>(null);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();
  const triggerRef = useRef<HTMLElement | null>(null);
  const closeRequest = useRef<() => void>(() => {});
  const [parts, setParts] = useState({ title: "", description: "" });
  const [ctx] = useState(() => {
    // Height morph: when the content changes size, animate the panel from its old height to the new one. Only the
    // content (inside the body) is observed, never the panel, so the morph can't feed back into the observer.
    let last = 0, vw = 0, vh = 0, morph: Animation | null = null;
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
      const el = inner.current;
      if (!el?.open) return void (last = 0);
      const current = el.offsetHeight, morphing = morph?.playState === "running";
      morph?.cancel();
      const h = el.offsetHeight, start = morphing ? current : last, resized = vw !== innerWidth || vh !== innerHeight;
      last = h; vw = innerWidth; vh = innerHeight;
      morph = start && !resized && Math.abs(h - start) > 1
        ? animateOnce(el, "height", [{ height: `${start}px` }, { height: `${h}px` }], { duration: duration("--dur-slow"), easing: easing("--ease-emph") })
        : null;
      // The body overflows mid-morph, so only judge the edges once the height has settled.
      if (morph) morph.finished.then(() => edges(el), () => {});
      else edges(el);
    }) : null;
    return {
      ids: { title: `${id}-title`, description: `${id}-description` },
      mark: (part: Part, to: string) => setParts((p) => (p[part] === to ? p : { ...p, [part]: to })),
      observe: (node: HTMLElement | null) => {
        if (!node || !ro) return;
        ro.observe(node);
        return () => ro.unobserve(node);
      },
      request: () => closeRequest.current(),
    };
  });
  const latest = useRef({ open, setOpen, dismissible });
  latest.current = { open, setOpen, dismissible };

  // Keep content through the exit; unmount it after so the next open starts fresh.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) return;
    // A few frames at least: with reduced motion the durations read 0 but the discrete display hold still takes a frame.
    const t = setTimeout(() => setMounted(false), Math.max(duration("--dur-slow"), 100));
    return () => clearTimeout(t);
  }, [open]);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    if (open && !el.open) {
      // Reopened mid-exit: entering the top layer again restarts the entrance from @starting-style (a blink to 0), so
      // turn around from the values on screen instead, keeping the same origin.
      const leaving = el.hasAttribute("data-closing");
      const cs = getComputedStyle(el);
      const turn = leaving ? { panel: { opacity: cs.opacity, scale: cs.scale, translate: cs.translate }, backdrop: getComputedStyle(el, "::backdrop").opacity } : null;
      clearTimeout(closing.current);
      el.removeAttribute("data-closing");
      el.removeAttribute("popover"); // the exit stand-in below, if it is up (showModal throws on a showing popover)
      // With a trigger, focus goes back to it, whatever opened the dialog.
      if (!leaving) from.current = triggerRef.current?.isConnected ? triggerRef.current : opener();
      if (!leaving) el.style.removeProperty("--origin");
      el.showModal();
      if (turn) {
        animateOnce(el, "turn", [turn.panel, { opacity: 1, scale: 1, translate: "0 0" }], { duration: duration("--dur-slow"), easing: easing("--ease-out") });
        animateOnce(el, "turn-backdrop", [{ opacity: turn.backdrop }, { opacity: 1 }], { duration: duration("--dur"), easing: easing("--ease-out"), pseudoElement: "::backdrop" });
      }
      // Grow toward the control that opened it: the scale origin points at it, clamped to the panel.
      const o = from.current;
      if (o && !leaving && !el.contains(o)) {
        const d = el.getBoundingClientRect(), t = o.getBoundingClientRect();
        const x = Math.min(Math.max(t.left + t.width / 2 - d.left, 0), d.width);
        const y = Math.min(Math.max(t.top + t.height / 2 - d.top, 0), d.height);
        el.style.setProperty("--origin", `${Math.round(x)}px ${Math.round(y)}px`);
      }
      el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && el.open) {
      const focusInside = el.contains(document.activeElement) || document.activeElement === document.body;
      const d = duration("--dur"), stand = d > 0 && dropsAtOnce();
      const backdrop = stand ? getComputedStyle(el, "::backdrop").opacity : "";
      // Engines without `display` transitions (WebKit, Firefox) would hide it at once: hold it for the exit. Set before
      // close(), which may flush style; one hidden frame in between would cancel the exit transition.
      el.setAttribute("data-closing", "");
      // close() hands focus back to the opener itself; like a menu's, that returned focus doesn't pop its tooltip.
      quietly(() => el.close());
      // There it also leaves the top layer, and the backdrop with it: put it back as a manual popover (not modal, so the
      // page answers at once, as in Chromium) and fade the backdrop by hand. The panel's own exit transition runs on.
      if (stand) {
        el.popover = "manual";
        el.showPopover();
        animateOnce(el, "turn-backdrop", [{ opacity: backdrop }, { opacity: 0 }], { duration: d, easing: easing("--ease-out"), pseudoElement: "::backdrop" });
      }
      closing.current = setTimeout(() => {
        el.removeAttribute("data-closing");
        el.removeAttribute("popover");
      }, d);
      if (focusInside && from.current?.isConnected) returnFocus(from.current);
    }
  }, [open]);

  // Unmounted while open: close it so focus still returns to the opener.
  useLayoutEffect(() => {
    const el = inner.current;
    return () => {
      if (!el?.open) return;
      quietly(() => el.close());
      if (from.current?.isConnected) returnFocus(from.current);
    };
  }, []);

  useEffect(() => {
    if (!open || !inner.current) return;
    const unregister = registerModal(inner.current), unlock = lockScroll();
    return () => { unregister(); unlock(); };
  }, [open]);

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const nudge = () => animateOnce(el, "nudge", [{ scale: 1 }, { scale: 1.015 }, { scale: 1 }], { duration: duration("--dur"), easing: easing("--ease-spring") });
    const request = () => (latest.current.dismissible ? latest.current.setOpen(false) : nudge());
    closeRequest.current = () => { if (el.open) request(); };
    // Escape is handled on keydown (and its default prevented) so a repeated Escape can't force-close a refusing dialog.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || !el.open || topModal() !== el) return;
      // A menu or popover open inside closes first (the browser does it); this Escape is not the dialog's.
      if (el.querySelector('[popover]:not([popover="manual"], [popover="hint"]):popover-open')) return;
      e.preventDefault();
      request();
    };
    const onCancel = (e: Event) => { e.preventDefault(); request(); };
    // A `<form method="dialog">` would close it natively, past `dismissible` and a parent that keeps it open: it asks
    // instead, and the exit plays like any other close. Heard on the document, after the form's own onSubmit, so one
    // that calls preventDefault (validation, its own save) still keeps it open. The button's value becomes returnValue.
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement, by = e.submitter as HTMLButtonElement | null;
      const method = by?.hasAttribute("formmethod") ? by.formMethod : form.method;
      if (e.defaultPrevented || method !== "dialog" || form.closest("dialog") !== el) return;
      e.preventDefault();
      if (latest.current.dismissible && by?.hasAttribute("value")) el.returnValue = by.value;
      request();
    };
    // Closed natively all the same (a close request the browser wouldn't let us cancel, Android Back, form.submit()):
    // it asks like Escape does, and while the answer is still open it is put back, so it never sits closed with `open`
    // true (the scroll lock, the modal stack and a later reopen all follow `open`). The answer lands before a 0ms timer.
    const reopen = () => {
      if (!latest.current.open || el.open || !el.isConnected) return;
      el.showModal();
      el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    };
    const onClose = () => {
      if (!latest.current.open || el.open) return;
      if (!latest.current.dismissible) return void (reopen(), nudge());
      latest.current.setOpen(false);
      setTimeout(reopen);
    };
    // Backdrop click closes; a drag that starts inside (text selection) does not.
    let downOutside = false;
    const outside = (e: MouseEvent) => {
      if (e.target !== el) return false;
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => (downOutside = outside(e));
    const onClick = (e: MouseEvent) => { if (downOutside && outside(e)) request(); downOutside = false; };

    const onScroll = () => edges(el);

    document.addEventListener("keydown", onKey);
    el.addEventListener("cancel", onCancel);
    el.addEventListener("close", onClose);
    document.addEventListener("submit", onSubmit);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("click", onClick);
    el.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      el.removeEventListener("cancel", onCancel);
      el.removeEventListener("close", onClose);
      document.removeEventListener("submit", onSubmit);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("click", onClick);
      el.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, []);

  // The trigger's own onClick (an element trigger's) runs first; a render-function trigger composes its own.
  const setTrigger = useCallback((node: HTMLElement | null) => void (triggerRef.current = node), []);
  const dialogId = idProp ?? (trigger ? `${id}-dialog` : undefined);
  const own = isValidElement<{ onClick?: (e: ReactMouseEvent) => void }>(trigger) ? trigger.props.onClick : undefined;
  const triggerProps: TriggerProps = {
    ref: setTrigger,
    id: `${id}-trigger`,
    onClick: (e: ReactMouseEvent) => { own?.(e); if (!e.defaultPrevented) setOpen(true); },
    "aria-haspopup": "dialog",
    "aria-expanded": open,
    "aria-controls": dialogId,
  };

  return (
    <>
      {trigger !== undefined && renderTrigger(trigger, triggerProps)}
      <dialog
        ref={dialogRef}
        id={dialogId}
        className={cx("dialog", className)}
        data-size={size === "lg" ? "lg" : undefined}
        aria-labelledby={parts.title || undefined}
        aria-describedby={parts.description || undefined}
        {...rest}
      >
        <DialogContext value={ctx}>{(open || mounted) && children}</DialogContext>
      </dialog>
    </>
  );
}

/** The part's id (the caller's own, else ours), registered with the dialog for aria-labelledby/-describedby. */
function usePart(part: Part, own: string | undefined) {
  const ctx = useContext(DialogContext);
  const id = own ?? ctx?.ids[part];
  useLayoutEffect(() => {
    if (!ctx || !id) return;
    ctx.mark(part, id);
    return () => ctx.mark(part, "");
  }, [ctx, part, id]);
  return id;
}

/** The dialog's accessible name. */
function DialogTitle({ id, className, ...rest }: ComponentProps<"h2">) {
  return <h2 id={usePart("title", id)} className={cx("dialog-title", className)} {...rest} />;
}

/** The dialog's accessible description, under the title. */
function DialogDescription({ id, className, ...rest }: ComponentProps<"p">) {
  return <p id={usePart("description", id)} className={cx("dialog-description", className)} {...rest} />;
}

/** Scrolls when the content is taller than the screen; its children fill in one after another on open and the panel
 * morphs its height when they change. */
function DialogBody({ className, children, ...rest }: ComponentProps<"div">) {
  const ctx = useContext(DialogContext);
  return (
    <div className={cx("dialog-body", className)} {...rest}>
      <div className="dialog-content" ref={ctx?.observe}>{children}</div>
    </div>
  );
}

/** Buttons, right-aligned (stacked, primary on top, on a phone). Put the primary action last. */
function DialogActions({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("dialog-actions", className)} {...rest} />;
}

const Alert = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
);
const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);

export interface DialogIconProps extends ComponentProps<"div"> {
  tone?: "default" | "danger" | "warning" | "success";
  /** An <svg>; defaults to a warning sign (a tick for success). */
  children?: ReactNode;
}

/** Round tone badge at the top of the body; pops in and sends out one ring. Decorative. */
function DialogIcon({ tone = "default", className, children, ...rest }: DialogIconProps) {
  return (
    <div className={cx("dialog-icon", className)} data-tone={tone} aria-hidden {...rest}>
      {children ?? (tone === "success" ? <Check /> : <Alert />)}
    </div>
  );
}

/** Asks the dialog around it to close, the way Escape does (a no-op outside one). For Drawer, which is a Dialog. */
export function useCloseRequest(): () => void {
  return useContext(DialogContext)?.request ?? noop;
}
const noop = () => {};

/** Makes its child (a button) ask the dialog it is in to close, after the child's own onClick (preventDefault skips
 * it). It is the same request as Escape: a dialog that isn't dismissible refuses it with a nudge, and a controlled
 * parent that keeps `open` true keeps it open. */
function DialogClose({ children }: { children: ReactElement }) {
  const request = useCloseRequest();
  if (!isValidElement<{ onClick?: (e: ReactMouseEvent) => void }>(children)) return children;
  const own = children.props.onClick;
  return cloneElement(children, { onClick: (e: ReactMouseEvent) => { own?.(e); if (!e.defaultPrevented) request(); } });
}

export const Dialog = Object.assign(DialogRoot, { Title: DialogTitle, Description: DialogDescription, Body: DialogBody, Actions: DialogActions, Icon: DialogIcon, Close: DialogClose });
export { DialogTitle, DialogDescription, DialogBody, DialogActions, DialogIcon, DialogClose };
