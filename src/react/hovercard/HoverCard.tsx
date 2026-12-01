import { Children, cloneElement, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type FocusEvent, type PointerEvent, type ReactElement, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { focusIsQuiet, returnFocus } from "../internal/focus.js";
import { useMergedRefs } from "../internal/refs.js";
import { place, type OpenProps, type PlacementProps } from "../popover/place.js";
import { focusables } from "../shell/AppShell.js";

export interface HoverCardProps extends Omit<ComponentProps<"div">, "content" | "children">, OpenProps, PlacementProps {
  /** One element that takes a ref (a link, a button). It keeps its own handlers. */
  children: ReactElement;
  /** The card's content: a preview of what the trigger points to. It may hold links and buttons. */
  content: ReactNode;
  /** Which side of the trigger it shows on (default "bottom"); it flips when that side lacks room. */
  side?: PlacementProps["side"];
  /** Which edge of the trigger the card lines up with (default "start"), or its centre. */
  align?: PlacementProps["align"];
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
  "aria-details"?: string;
};

/**
 * A preview card for a link or trigger: shows after the pointer rests on it (or keyboard focus lands on it), stays while
 * the pointer moves into the card (or focus is in it), and leaves a beat after both are left. Non-modal: focus never
 * moves on its own. The card is rendered into the dialog, popover or main around the trigger (else the body), so a trigger inside running
 * text stays valid HTML. While it is open, Tab from the trigger goes into the card's links and buttons, Tab past the last one
 * goes on to what follows the trigger and Shift+Tab from the first comes back to it (a card with nothing to focus is skipped,
 * as before). The trigger points at the card with `aria-details`. Touch never opens it (a tap is the link's). Escape hides
 * it without closing a dialog around it, and brings focus back to the trigger if it was in the card.
 */
export function HoverCard({ children, content, side = "bottom", align = "start", sideOffset, alignOffset, arrow = false, openDelay = 500, closeDelay = 300, open: openProp, defaultOpen = false, onOpenChange, className, ref, onPointerEnter, onPointerLeave, onFocus, onBlur, ...rest }: HoverCardProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const trigger = useRef<HTMLElement | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const cardRef = useMergedRefs(card, ref);
  const timer = useRef(0);
  const hovering = useRef(false);
  const autoId = useId();
  const cardId = rest.id ?? autoId;
  // Client-only host, found from where the trigger landed: the dialog or popover around it (outside a modal it would be
  // inert; outside a popover it would light-dismiss it), else the main landmark, else the body.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setHost(trigger.current?.closest<HTMLElement>("dialog, [popover], main") ?? document.body), []);
  const latest = useRef({ open, setOpen });
  latest.current = { open, setOpen };
  // Read when it places; a change shows on the next open (or the next scroll or resize while open).
  const where = useRef<PlacementProps>({});
  where.current = { side, align, sideOffset, alignOffset, arrow };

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
    // Only keyboard focus holds it (as only keyboard focus opens it): a click's focus on the trigger doesn't.
    const active = document.activeElement;
    if (!within(active) || !(active as Element).matches(":focus-visible")) later(false, closeDelay);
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
      place(el, t, where.current, true);
    } else if (!open && showing) {
      // Focus in a card that goes would fall to the body (WebKit and Firefox drop it at once): it goes back to the trigger.
      if (el.contains(document.activeElement)) returnFocus(t);
      el.hidePopover();
    }
  }, [open, align, host]);

  useEffect(() => {
    if (!open) return;
    const el = card.current, t = trigger.current;
    // Escape hides it and goes no further: a dialog around it reads defaultPrevented and stays.
    const key = (e: KeyboardEvent) => {
      // The card sits elsewhere in the DOM (the end of main), so Tab is bridged by hand between it and the trigger.
      if (e.key === "Tab" && el && t) {
        const inner = focusables(el), at = document.activeElement;
        if (!inner.length) return;
        if (at === t && !e.shiftKey) {
          e.preventDefault();
          inner[0].focus();
        } else if (at === inner[0] && e.shiftKey) {
          e.preventDefault();
          t.focus();
        } else if (at === inner.at(-1) && !e.shiftKey) {
          // On to what follows the trigger, found by hand: the card sits at the end of its host, so when nothing
          // focusable follows the trigger there, the browser's next stop after it would be the card again (a loop).
          // A modal dialog keeps the search inside it; with nothing after the trigger, Tab leaves the card as it would.
          let scope: HTMLElement = document.body;
          try {
            scope = t.closest<HTMLElement>("dialog:modal") ?? scope;
          } catch {
            /* an engine without :modal */
          }
          const order = focusables(scope).filter((x) => !el.contains(x));
          const next = order[order.indexOf(t) + 1];
          if (next) {
            e.preventDefault();
            next.focus();
          }
        }
        return;
      }
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      clearTimeout(timer.current);
      latest.current.setOpen(false);
    };
    const follow = (e: Event) => {
      if (el && t && !(e.target instanceof Node && el.contains(e.target))) place(el, t, where.current, true);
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
  const triggerRef = useMergedRefs(own.ref, trigger);
  const both = <E,>(a: ((e: E) => void) | undefined, b: (e: E) => void) => (e: E) => { a?.(e); b(e); };
  return (
    <>
      {cloneElement(child, {
        ref: triggerRef,
        onPointerEnter: both(own.onPointerEnter, enter),
        onPointerLeave: both(own.onPointerLeave, leave),
        onFocus: both(own.onFocus, focusIn),
        onBlur: both(own.onBlur, focusOut),
        "aria-details": own["aria-details"] ?? (host ? cardId : undefined),
      })}
      {host &&
        createPortal(
          <div
            ref={cardRef}
            id={cardId}
            popover="manual"
            className={cx("hovercard", className)}
            onPointerEnter={both(onPointerEnter, enter)}
            onPointerLeave={both(onPointerLeave, leave)}
            onFocus={both(onFocus, focusIn)}
            onBlur={both(onBlur, focusOut)}
            data-arrow={arrow ? "" : undefined}
            {...rest}
          >
            {/* With an arrow the card lets it stand out, and an inner box scrolls instead (hovercard.css). */}
            {arrow ? <><div className="hovercard-content">{content}</div><span className="popover-arrow" aria-hidden /></> : content}
          </div>,
          host,
        )}
    </>
  );
}
