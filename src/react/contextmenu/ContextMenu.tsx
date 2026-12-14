import { cloneElement, useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactElement } from "react";
import { returnFocus } from "../internal/focus.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useMergedRefs } from "../internal/refs.js";
import { Menu, type MenuProps } from "../menu/index.js";
import { place, viewport } from "../popover/place.js";
import { contextMenuMessages } from "./messages.js";

const LONG_PRESS = 450, SLOP = 10, EDGE = 8;
/** From a point the menu sits close to the pointer (anchored to an element it keeps place()'s wider gap). */
const POINT_GAP = 4;

type Area = {
  onContextMenu?: (e: MouseEvent<HTMLElement>) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  onPointerDown?: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove?: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp?: (e: PointerEvent<HTMLElement>) => void;
  onPointerCancel?: (e: PointerEvent<HTMLElement>) => void;
  onClickCapture?: (e: MouseEvent<HTMLElement>) => void;
};

/**
 * Puts the anchor's box at a point on screen, `w` wide. It is a plain fixed element (the menu is in the top layer, it
 * isn't): an ancestor with a transform, filter or paint containment becomes its containing block, and set from
 * clientX/clientY it would land offset (and scaled) with that ancestor. Its box at a known place and size shows how that
 * ancestor maps it, and the point is mapped back through that. A rotated or skewed ancestor isn't undone.
 */
function pin(a: HTMLElement) {
  const s = a.style;
  Object.assign(s, { left: "0px", top: "0px", width: "100px", height: "100px" });
  const r = a.getBoundingClientRect();
  s.height = "";
  // Without layout (jsdom) it reports no box: as if nothing held it.
  const [ox, oy, kx, ky] = r.width && r.height ? [r.left, r.top, r.width / 100, r.height / 100] : [0, 0, 1, 1];
  return (x: number, y: number, w: number) => Object.assign(s, { left: `${(x - ox) / kx}px`, top: `${(y - oy) / ky}px`, width: `${w / kx}px` });
}

/** Menu's props without its placement: a context menu opens at the pointer (or under the focused element), so side,
 * offsets and an arrow would mean nothing there. */
export interface ContextMenuProps extends Omit<MenuProps, "trigger" | "align" | "side" | "sideOffset" | "alignOffset" | "arrow"> {
  /** The area that answers a right-click, a long press, Shift+F10 or the ContextMenu key: one element that takes a ref.
   * Its own handlers still run; one that calls preventDefault on `contextmenu` lets the browser's menu through. */
  trigger: ReactElement;
  /** The menu's accessible name. */
  label?: string;
}

/**
 * A context menu: the same menu as Menu (rows, keyboard, typeahead, highlight), opened at the pointer by a right-click
 * or a touch long press, or under the focused element by Shift+F10 / the ContextMenu key. It flips above or to the left
 * of the point near the screen's edges (in RTL it opens to the left and flips right); on a phone it is a bottom sheet.
 * Focus returns to where it was. Checkbox items and submenus are Menu's (`ContextMenu.CheckboxItem`, `ContextMenu.Sub`).
 */
export function ContextMenu(props: ContextMenuProps) {
  const m = useMessages(contextMenuMessages);
  const { trigger, label = m.label, children, onContextMenu, ref, ...rest } = props;
  const panel = useRef<HTMLDivElement>(null);
  const panelRef = useMergedRefs(panel, ref);
  const anchor = useRef<HTMLSpanElement>(null);
  // Menu's own trigger ref, aimed by hand: the point for a pointer, the focused element for the keyboard.
  const aim = useRef<(node: HTMLElement | null) => void>(() => {});
  const from = useRef<Element | null>(null);
  const held = useRef<number | null>(null);
  const press = useRef({ timer: 0, x: 0, y: 0, fired: false, touch: false });
  const keyAt = useRef(-Infinity);

  const openAt = (x: number, y: number, target: HTMLElement | null, pointerId: number | null) => {
    const p = panel.current, a = anchor.current;
    if (!p || !a) return;
    const was = p.matches(":popover-open");
    if (!was) from.current = document.activeElement;
    const put = pin(a);
    put(x, y, 0);
    const at = target ?? a;
    aim.current(at);
    if (was) place(p, at, { align: "start", sideOffset: target ? undefined : POINT_GAP }, true);
    else p.showPopover(); // Menu places it on beforetoggle and moves focus in on toggle
    // From a point it opens toward the inline end (right; left in RTL), and the other way where that has no room
    // (place() itself only clamps sideways). The anchor then spans the panel's own width, so it lands there whichever
    // edge place() lines up with.
    if (!target) {
      const w = p.offsetWidth;
      const fitsRight = x + w <= viewport().w - EDGE, fitsLeft = x - w >= EDGE;
      const toLeft = getComputedStyle(a).direction === "rtl" ? fitsLeft || !fitsRight : !fitsRight && fitsLeft;
      put(toLeft ? x - w : x, y, w);
      place(p, a, { align: "start", sideOffset: POINT_GAP }, true);
      p.style.transformOrigin = p.style.transformOrigin.replace(/^(left|right)/, toLeft ? "right" : "left");
    }
    // A button still held (a right-click on macOS, a long press) would light-dismiss the new menu on release: the
    // release goes to the menu instead.
    if (pointerId !== null) {
      try {
        p.setPointerCapture(pointerId);
      } catch {
        /* the pointer is already gone */
      }
    }
  };

  useEffect(() => {
    const p = panel.current;
    aim.current(anchor.current);
    if (!p) return;
    // A closing menu aims at the point again before anything else hears of it (Menu re-binds its trigger keys on the
    // render that follows), so its arrow keys never stay on the area; focus that fell to the page goes back.
    const before = (e: Event) => {
      if ((e as Event & { newState?: string }).newState === "closed") aim.current(anchor.current);
    };
    const toggle = (e: Event) => {
      if ((e as Event & { newState?: string }).newState === "open") return;
      const active = document.activeElement;
      if (!active || active === document.body || active === anchor.current || p.contains(active)) back();
    };
    p.addEventListener("beforetoggle", before);
    p.addEventListener("toggle", toggle);
    return () => {
      p.removeEventListener("beforetoggle", before);
      p.removeEventListener("toggle", toggle);
      clearTimeout(press.current.timer);
    };
  }, []);

  // Menu hands focus to its trigger (the point) synchronously after a pick, before onSelect: pass it on at once, so
  // a dialog that onSelect opens returns focus to the right place.
  const back = () => {
    const f = from.current;
    if (f instanceof HTMLElement && f !== document.body && f.isConnected) returnFocus(f);
    else anchor.current?.blur();
  };

  const area = trigger.props as Area;
  const both = <E,>(a: ((e: E) => void) | undefined, b: (e: E) => void) => (e: E) => { a?.(e); b(e); };
  const release = () => {
    clearTimeout(press.current.timer);
    held.current = null;
  };
  const region = cloneElement(trigger as ReactElement<Area & { "data-contextmenu"?: string }>, {
    "data-contextmenu": "",
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      area.onContextMenu?.(e);
      if (e.defaultPrevented) return;
      e.preventDefault();
      // Already opened by this long press, or by the key that sent this event.
      const pr = press.current;
      if (pr.fired || performance.now() - keyAt.current < 1000) return;
      clearTimeout(pr.timer);
      pr.fired = pr.touch; // the browser's own long press got here first: still swallow the click after it
      openAt(e.clientX, e.clientY, null, held.current);
    },
    onKeyDown: both(area.onKeyDown, (e: KeyboardEvent<HTMLElement>) => {
      if (e.defaultPrevented || !((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu")) return;
      e.preventDefault();
      keyAt.current = performance.now();
      const t = e.target as HTMLElement, r = t.getBoundingClientRect();
      openAt(r.left, r.bottom, t, null);
    }),
    onPointerDown: both(area.onPointerDown, (e: PointerEvent<HTMLElement>) => {
      const pr = press.current;
      clearTimeout(pr.timer);
      // Held until it is released: a contextmenu event that comes meanwhile (macOS fires it on press) captures it.
      held.current = e.pointerId;
      Object.assign(pr, { x: e.clientX, y: e.clientY, fired: false, touch: e.pointerType === "touch" });
      if (!pr.touch || !e.isPrimary) return;
      pr.timer = window.setTimeout(() => {
        pr.fired = true;
        openAt(pr.x, pr.y, null, e.pointerId);
      }, LONG_PRESS);
    }),
    onPointerMove: both(area.onPointerMove, (e: PointerEvent<HTMLElement>) => {
      const pr = press.current;
      if (pr.touch && Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > SLOP) clearTimeout(pr.timer);
    }),
    onPointerUp: both(area.onPointerUp, release),
    onPointerCancel: both(area.onPointerCancel, release),
    // A long press only opens the menu; it doesn't also click what was under the finger.
    onClickCapture: both(area.onClickCapture, (e: MouseEvent<HTMLElement>) => {
      if (!press.current.fired) return;
      press.current.fired = false;
      e.preventDefault();
      e.stopPropagation();
    }),
  });

  return (
    <>
      {region}
      <Menu
        {...rest}
        ref={panelRef}
        aria-label={label}
        onContextMenu={(e) => {
          onContextMenu?.(e);
          e.preventDefault();
        }}
        trigger={(p) => {
          aim.current = p.ref;
          // Only a point to place the menu from and to catch the focus a closing menu hands back: the menu is named by
          // its aria-label, so the anchor has no text and stays out of the reading order (a browse-mode reader would
          // otherwise read the label after the area, and its virtual cursor could land here and be thrown elsewhere).
          return <span ref={anchor} id={p.id} className="contextmenu-anchor" tabIndex={-1} aria-hidden onFocus={back} />;
        }}
      >
        {children}
      </Menu>
    </>
  );
}

ContextMenu.Item = Menu.Item;
ContextMenu.RadioGroup = Menu.RadioGroup;
ContextMenu.RadioItem = Menu.RadioItem;
ContextMenu.CheckboxItem = Menu.CheckboxItem;
ContextMenu.Sub = Menu.Sub;
ContextMenu.SubTrigger = Menu.SubTrigger;
ContextMenu.SubContent = Menu.SubContent;
ContextMenu.Label = Menu.Label;
ContextMenu.Separator = Menu.Separator;
