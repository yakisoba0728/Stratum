import { Children, cloneElement, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type FocusEvent, type PointerEvent, type ReactElement, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { focusIsQuiet } from "../internal/focus.js";
import { mergeRefs } from "../internal/refs.js";
import { place, type Align, type OpenProps } from "../popover/place.js";

export interface HoverCardProps extends Omit<ComponentProps<"div">, "content" | "children">, OpenProps {
  /** One element that takes a ref (a link, a button). It keeps its own handlers. */
  children: ReactElement;
  /** The card's content: a preview of what the trigger points to. It may hold links and buttons. */
  content: ReactNode;
  /** Which edge of the trigger the card lines up with. */
  align?: Align;
  /** How long the pointer (or keyboard focus) rests on the trigger before the card shows, in ms. */
  openDelay?: number;
  /** How long the card stays after the pointer leaves, so it can cross the gap into the card, in ms. */
  closeDelay?: number;
}

type Handlers = {
  onPointerEnter?: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (e: PointerEvent<HTMLElement>) => void;
  onFocus?: (e: FocusEvent<HTMLElement>) => void;
  onBlur?: (e: FocusEvent<HTMLElement>) => void;
  ref?: Ref<HTMLElement>;
};

/**
 * A preview card for a link or trigger: shows after the pointer rests on it (or keyboard focus lands on it), stays while
 * the pointer moves into the card (or focus is in it), and leaves a beat after both are left. Non-modal: focus never
 * moves on its own. The card is rendered into the dialog, popover or main around the trigger (else the body), so a trigger inside running
 * text stays valid HTML; its controls are for the pointer, so keep what matters reachable from the trigger's target.
 * Touch never opens it (a tap is the link's). Escape hides it without closing a dialog around it.
 */
export function HoverCard({ children, content, align = "start", openDelay = 500, closeDelay = 300, open: openProp, defaultOpen = false, onOpenChange, className, ref, onPointerEnter, onPointerLeave, onFocus, onBlur, ...rest }: HoverCardProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const trigger = useRef<HTMLElement | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const hovering = useRef(false);
  // Client-only host, found from where the trigger landed: the dialog or popover around it (outside a modal it would be
  // inert; outside a popover it would light-dismiss it), else the main landmark, else the body.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setHost(trigger.current?.closest<HTMLElement>("dialog, [popover], main") ?? document.body), []);
  const latest = useRef({ open, setOpen });
  latest.current = { open, setOpen };

  const later = (want: boolean, ms: number) => {
    clearTimeout(timer.current);
    if (want === latest.current.open) return;
    timer.current = window.setTimeout(() => latest.current.open !== want && latest.current.setOpen(want), ms);
  };
  const within = (node: unknown) => node instanceof Node && (!!trigger.current?.contains(node) || !!card.current?.contains(node));
  const enter = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    hovering.current = true;
    later(true, latest.current.open ? 0 : openDelay);
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    hovering.current = false;
    if (!within(document.activeElement)) later(false, closeDelay);
  };
  const focusIn = (e: FocusEvent<HTMLElement>) => {
    // A click's focus or focus handed back by a closing menu doesn't count; Tab into the card keeps it.
    if (within(e.relatedTarget)) return clearTimeout(timer.current);
    if (!focusIsQuiet() && e.target.matches(":focus-visible")) later(true, openDelay);
  };
  const focusOut = (e: FocusEvent<HTMLElement>) => {
    if (!within(e.relatedTarget) && !hovering.current) later(false, 0);
  };

  // The card follows `open`: shown in the top layer beside the trigger before the first paint, so it enters from @starting-style.
  useLayoutEffect(() => {
    const el = card.current, t = trigger.current;
    if (!el || !t) return;
    const showing = el.matches(":popover-open");
    if (open && !showing) {
      el.showPopover();
      place(el, t, align, true);
    } else if (!open && showing) el.hidePopover();
  }, [open, align, host]);

  useEffect(() => {
    if (!open) return;
    const el = card.current, t = trigger.current;
    // Escape hides it and goes no further: a dialog around it reads defaultPrevented and stays.
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      clearTimeout(timer.current);
      latest.current.setOpen(false);
    };
    const follow = (e: Event) => {
      if (el && t && !(e.target instanceof Node && el.contains(e.target))) place(el, t, align, true);
    };
    document.addEventListener("keydown", key, true);
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow);
    return () => {
      document.removeEventListener("keydown", key, true);
      removeEventListener("scroll", follow, { capture: true });
      removeEventListener("resize", follow);
    };
  }, [open, align]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const child = Children.only(children) as ReactElement<Handlers>;
  const own = child.props;
  const both = <E,>(a: ((e: E) => void) | undefined, b: (e: E) => void) => (e: E) => { a?.(e); b(e); };
  return (
    <>
      {cloneElement(child, {
        ref: mergeRefs(own.ref, (n: HTMLElement | null) => void (trigger.current = n)),
        onPointerEnter: both(own.onPointerEnter, enter),
        onPointerLeave: both(own.onPointerLeave, leave),
        onFocus: both(own.onFocus, focusIn),
        onBlur: both(own.onBlur, focusOut),
      })}
      {host &&
        createPortal(
          <div
            ref={mergeRefs(card, ref)}
            popover="manual"
            className={cx("hovercard", className)}
            onPointerEnter={both(onPointerEnter, enter)}
            onPointerLeave={both(onPointerLeave, leave)}
            onFocus={both(onFocus, focusIn)}
            onBlur={both(onBlur, focusOut)}
            {...rest}
          >
            {content}
          </div>,
          host,
        )}
    </>
  );
}
