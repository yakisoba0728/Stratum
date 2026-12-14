import { cloneElement, isValidElement, useEffect, useRef, type ComponentProps, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactElement } from "react";
import { IconButton } from "../button/index.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useControllable } from "../internal/controllable.js";
import { useMergedRefs } from "../internal/refs.js";
import { Dialog, DialogDescription, DialogTitle, type DialogProps } from "../dialog/index.js";
import { useCloseRequest } from "../dialog/Dialog.js";
import { drawerMessages } from "./messages.js";

export interface DrawerProps extends Omit<DialogProps, "size"> {
  /** The edge it slides in from. `start`/`end` follow the writing direction's left/right. */
  side?: "start" | "end" | "top" | "bottom";
  /** Width for start/end, the most height for top/bottom (it fits its content up to that). Or set `--drawer-size`. */
  size?: "sm" | "md" | "lg" | "full";
}

const X = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

/**
 * A modal sheet attached to one edge of the screen. It is a Dialog (native `<dialog>`, same modal stack, scroll lock,
 * Escape and backdrop rules, focus trap and return), placed on an edge and sliding in on the emphasised curve.
 * Compose with Drawer.Header (Title, Description, close button), Drawer.Body (scrolls) and Drawer.Footer. A bottom
 * drawer can be dragged down by its handle or header to close. Like Dialog, it takes a `trigger` to open it without state.
 */
function DrawerRoot({ side = "end", size = "md", open: openProp, defaultOpen = false, onOpenChange, dismissible = true, className, children, ref, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, ...rest }: DrawerProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const el = useRef<HTMLDialogElement | null>(null);
  const elRef = useMergedRefs(el, ref);
  const drag = useRef<{ id: number; y: number; dy: number; vy: number; t: number; on: boolean } | null>(null);
  const close = () => setOpen(false);

  // Bottom sheet: drag the handle or header down. It follows the finger; past a third of its height (or a flick) it
  // closes from where it is, else it springs back. Dropping the inline translate hands that position to the transition.
  const down = (e: ReactPointerEvent<HTMLDialogElement>) => {
    const t = e.target as Element;
    if (side !== "bottom" || !dismissible || e.button !== 0 || !t.closest(".drawer-handle, .drawer-header") || t.closest("button, a, input, select, textarea, [tabindex]")) return;
    drag.current = { id: e.pointerId, y: e.clientY, dy: 0, vy: 0, t: e.timeStamp, on: false };
  };
  const move = (e: ReactPointerEvent<HTMLDialogElement>) => {
    const d = drag.current, node = el.current;
    if (!d || !node || e.pointerId !== d.id) return;
    const dy = Math.max(0, e.clientY - d.y);
    if (!d.on) {
      if (dy < 4) return;
      d.on = true;
      node.setPointerCapture(e.pointerId);
      node.setAttribute("data-dragging", "");
    }
    d.vy = (dy - d.dy) / Math.max(1, e.timeStamp - d.t);
    d.dy = dy;
    d.t = e.timeStamp;
    node.style.translate = `0 ${dy}px`;
  };
  const up = (e: ReactPointerEvent<HTMLDialogElement>) => {
    const d = drag.current, node = el.current;
    drag.current = null;
    if (!d?.on || !node) return;
    getComputedStyle(node).translate; // commit the dragged position as the transition's start
    node.removeAttribute("data-dragging");
    node.style.removeProperty("translate");
    if (d.dy > node.offsetHeight / 3 || (d.vy > 0.5 && e.timeStamp - d.t < 100)) close();
  };

  return (
    <Dialog
      {...rest}
      ref={elRef}
      open={open}
      onOpenChange={setOpen}
      dismissible={dismissible}
      className={cx("drawer", className)}
      data-side={side}
      data-size={size}
      onPointerDown={(e) => { onPointerDown?.(e); down(e); }}
      onPointerMove={(e) => { onPointerMove?.(e); move(e); }}
      onPointerUp={(e) => { onPointerUp?.(e); up(e); }}
      onPointerCancel={(e) => { onPointerCancel?.(e); up(e); }}
    >
      {side === "bottom" && <div className="drawer-handle" aria-hidden />}
      {children}
    </Dialog>
  );
}

export interface DrawerHeaderProps extends ComponentProps<"div"> {
  /** Accessible name of the close button; `false` leaves it out. */
  closeLabel?: string | false;
}

/** The top row: put Drawer.Title (and Drawer.Description) in it; a close button sits at the end. It asks to close the
 * way Escape does, so a drawer that isn't dismissible refuses it with a nudge. */
function DrawerHeader(props: DrawerHeaderProps) {
  const m = useMessages(drawerMessages);
  const { closeLabel = m.close, className, children, ...rest } = props;
  const close = useCloseRequest();
  return (
    <div className={cx("drawer-header", className)} {...rest}>
      <div className="drawer-heading">{children}</div>
      {closeLabel !== false && <IconButton label={closeLabel} icon={<X />} onClick={close} />}
    </div>
  );
}

/** The drawer's accessible name. */
function DrawerTitle({ className, ...rest }: ComponentProps<"h2">) {
  return <DialogTitle className={cx("drawer-title", className)} {...rest} />;
}

/** The drawer's accessible description, under the title. */
function DrawerDescription({ className, ...rest }: ComponentProps<"p">) {
  return <DialogDescription className={cx("drawer-description", className)} {...rest} />;
}

/** Takes the room between header and footer and scrolls on its own (then it is a tab stop, so keys can scroll it). */
function DrawerBody({ className, ref, ...rest }: ComponentProps<"div">) {
  const body = useRef<HTMLDivElement>(null);
  const bodyRef = useMergedRefs(body, ref);
  useEffect(() => {
    const b = body.current;
    if (!b || typeof ResizeObserver !== "function") return;
    const check = () => {
      if (b.scrollHeight > b.clientHeight + 1) b.tabIndex = 0;
      else b.removeAttribute("tabindex");
    };
    const ro = new ResizeObserver(check);
    for (const el of [b, ...b.children]) ro.observe(el);
    // The body's own box doesn't grow with its content (it scrolls), so rows added or removed later are watched too.
    const mo = typeof MutationObserver === "function" ? new MutationObserver((records) => {
      for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && ro.observe(n));
      check();
    }) : null;
    mo?.observe(b, { childList: true });
    return () => { ro.disconnect(); mo?.disconnect(); };
  }, []);
  return <div ref={bodyRef} className={cx("drawer-body", className)} {...rest} />;
}

/** A row of actions pinned to the bottom. Put the primary action last. */
function DrawerFooter({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("drawer-footer", className)} {...rest} />;
}

/** Makes its child (a button) ask the drawer it is in to close, after the child's own onClick (preventDefault skips it).
 * The same request as Escape (and Dialog.Close): refused with a nudge when the drawer isn't dismissible. */
function DrawerClose({ children }: { children: ReactElement }) {
  const close = useCloseRequest();
  if (!isValidElement<{ onClick?: (e: MouseEvent) => void }>(children)) return children;
  const own = children.props.onClick;
  return cloneElement(children, { onClick: (e: MouseEvent) => { own?.(e); if (!e.defaultPrevented) close(); } });
}

export const Drawer = Object.assign(DrawerRoot, { Header: DrawerHeader, Title: DrawerTitle, Description: DrawerDescription, Body: DrawerBody, Footer: DrawerFooter, Close: DrawerClose });
export { DrawerHeader, DrawerTitle, DrawerDescription, DrawerBody, DrawerFooter, DrawerClose };
