import { cloneElement, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useRef, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { IconButton } from "../button/index.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { focusMarked } from "../internal/focus.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { Tooltip } from "../tooltip/Tooltip.js";
import { useMergedRefs } from "../internal/refs.js";
import { renderTrigger, useAnchored, type OpenProps, type PlacementProps, type Trigger } from "./place.js";
import { popoverMessages } from "./messages.js";

const PopoverContext = createContext("");

export interface PopoverProps extends Omit<ComponentProps<"div">, "title" | "content" | "children">, OpenProps, PlacementProps {
  /** The button that opens the panel: an element (it receives the popover props and ref) or a render function. */
  trigger: Trigger;
  /** The panel's body. Mark the control that should take focus on open with `data-autofocus`; otherwise (or when it
   * can't take focus) the panel itself does. */
  content: ReactNode;
  /** A title row with a close button; it also names the panel. Without it, give the panel an `aria-label` (else the
   * trigger names it). */
  title?: ReactNode;
  /** A row of actions under the body. `Popover.Close` around a button makes it close the panel. */
  footer?: ReactNode;
  /** Which side of the trigger it opens on (default "bottom"); it flips when that side lacks room. */
  side?: PlacementProps["side"];
  /** Which edge of the trigger the panel lines up with (default "end"), or its centre. */
  align?: PlacementProps["align"];
  /** Accessible name of the title row's close button. */
  closeLabel?: string;
}

const X = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

/**
 * A non-modal panel anchored to its trigger (`popover="auto"`, role="dialog"). Focus moves in on open and back to the
 * trigger on close; a click outside or Escape closes it. When its content grows or shrinks, the height eases.
 */
export function Popover(props: PopoverProps) {
  const m = useMessages(popoverMessages);
  const { trigger, content, title, footer, side = "bottom", align = "end", sideOffset, alignOffset, arrow = false, closeLabel = m.close, open, defaultOpen, onOpenChange, id: idProp, ref, className, ...rest } = props;
  const titleId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const { id, panelRef, triggerRef, openRef, triggerProps } = useAnchored({ side, align, sideOffset, alignOffset, arrow }, (now, panel) => {
    // A marked control that can't take focus (one in a nested popover still closed) hands it to the panel, never
    // leaving it on the trigger outside.
    if (now && !panel.contains(document.activeElement) && !focusMarked(panel, { preventScroll: true })) panel.focus({ preventScroll: true });
  }, { id: idProp, open, defaultOpen, onOpenChange });

  // No title and no name given: the trigger names it (whatever id it ended up with), so the dialog is never nameless.
  const named = !!(title || rest["aria-label"] || rest["aria-labelledby"]);
  useLayoutEffect(() => {
    const panel = panelRef.current, label = triggerRef.current?.id;
    if (!named && label) panel?.setAttribute("aria-labelledby", label);
    else if (!title && !rest["aria-labelledby"]) panel?.removeAttribute("aria-labelledby");
  });

  // Row order for the entrance stagger.
  useLayoutEffect(() => {
    const box = contentRef.current;
    if (!box) return;
    const rows = [box.querySelector(".popover-head"), ...(box.querySelector(".popover-body")?.children ?? []), box.querySelector(".popover-foot")];
    rows.forEach((row, i) => (row as HTMLElement | null)?.style.setProperty("--i", String(i)));
  });

  // Eases the panel between its old and new height when the content changes. Measured px, not auto, so it also works
  // without interpolate-size and stays within the max-height placement set.
  useEffect(() => {
    const panel = panelRef.current, box = contentRef.current;
    if (!panel || !box || typeof ResizeObserver === "undefined") return;
    let last = 0;
    let running: Animation | null = null;
    const ro = new ResizeObserver(() => {
      const from = running ? panel.offsetHeight : last;
      running?.cancel();
      running = null;
      const to = panel.offsetHeight;
      last = to; // 0 while closed (display: none), so the first size after opening is never eased
      if (!openRef.current || !from || from === to || reducedMotion()) return;
      panel.setAttribute("data-sizing", "");
      const anim = animateOnce(panel, "height", [{ height: `${from}px` }, { height: `${to}px` }], { duration: duration("--dur-slow"), easing: easing("--ease-emph") });
      running = anim;
      anim?.finished.then(() => {
        if (running === anim) running = null;
        panel.removeAttribute("data-sizing");
      }, () => {});
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [panelRef, openRef]);
  const setPanel = useMergedRefs(panelRef, ref);

  return (
    <>
      {renderTrigger(trigger, { ...triggerProps, "aria-haspopup": "dialog" })}
      <div
        ref={setPanel}
        id={id}
        popover="auto"
        role="dialog"
        tabIndex={-1}
        aria-labelledby={title ? titleId : undefined}
        className={cx("popover", className)}
        data-arrow={arrow ? "" : undefined}
        {...rest}
      >
        <PopoverContext value={id}>
          <div ref={contentRef} className="popover-content">
            {title && (
              <div className="popover-head">
                <h2 id={titleId} className="popover-title">{title}</h2>
                <Tooltip content={closeLabel}>
                  <IconButton size="xs" label={closeLabel} icon={<X />} popoverTarget={id} popoverTargetAction="hide" />
                </Tooltip>
              </div>
            )}
            <div className="popover-body">{content}</div>
            {footer && <div className="popover-foot">{footer}</div>}
          </div>
        </PopoverContext>
        {arrow && <span className="popover-arrow" aria-hidden />}
      </div>
    </>
  );
}

/** Makes its child (a button) close the popover it is in. */
function PopoverClose({ children }: { children: ReactElement }) {
  const id = useContext(PopoverContext);
  return isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { popoverTarget: id, popoverTargetAction: "hide" }) : children;
}

Popover.Close = PopoverClose;
export { PopoverClose };
