import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
  type ComponentProps, type FocusEvent, type ReactElement, type ReactNode, type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { IconButton } from "../button/index.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { isRtl } from "../internal/direction.js";
import { topModal } from "../internal/layers.js";
import { useMergedRefs } from "../internal/refs.js";
import { still } from "./motion.js";
import { appShellMessages } from "./messages.js";

/** Renders a link: given the anchor props (href, className, children, aria-*, onClick, ref), returns your router's link. */
export type RenderLink = (props: ComponentProps<"a"> & { href: string }) => ReactElement;

interface ShellContextValue {
  /** Collapsed to the rail (never while the drawer layout is on). */
  rail: boolean;
  setRail: (rail: boolean) => void;
  /** ≤900px: the sidebar is an off-canvas drawer. */
  phone: boolean;
  open: boolean;
  /** Opens or closes the drawer; synchronous, so focus can move into it right after. */
  setOpen: (open: boolean) => void;
  renderLink?: RenderLink;
  main: RefObject<HTMLElement | null>;
  /** The page header reports its title here: the phone bar shows it, and the large title shrinks into it. */
  setHeading: (h: { el: HTMLElement; title: ReactNode } | null) => void;
  /** ⌘\ / Ctrl+\ toggles the rail (the rail toggle shows the hint only then). */
  shortcut: boolean;
}
export const ShellContext = createContext<ShellContextValue | null>(null);
export const useShell = () => useContext(ShellContext);

/** Runs `fn` (a layout effect) when `value` changes after the first commit; StrictMode's replayed mount doesn't count. */
export function useChange<T>(value: T, fn: () => void | (() => void)) {
  const prev = useRef(value);
  useLayoutEffect(() => {
    if (Object.is(prev.current, value)) return;
    prev.current = value;
    return fn();
  }, [value]);
}

export const PHONE = "(max-width: 900px)";
// Guarded: a test environment (jsdom) may have no matchMedia; that is the wide layout.
const hasMatchMedia = () => typeof matchMedia === "function";
const subscribe = (fn: () => void) => {
  if (!hasMatchMedia()) return () => {};
  const mq = matchMedia(PHONE);
  mq.addEventListener?.("change", fn);
  return () => mq.removeEventListener?.("change", fn);
};
const usePhone = () => useSyncExternalStore(subscribe, () => hasMatchMedia() && matchMedia(PHONE).matches, () => false);

/** Where a key is typed into (a field, an editor): app shortcuts leave it alone. */
const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

const svg = (d: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const MenuIcon = () => svg(<><path d="M4 12h16" /><path d="M4 6h16" /><path d="M4 18h16" /></>);

export interface AppShellProps extends Omit<ComponentProps<"div">, "children"> {
  /** The sidebar: usually a <Nav>. */
  sidebar: ReactNode;
  /** The page: a PageHeader and its content. */
  children?: ReactNode;
  /** Collapsed to the icon rail (controlled). */
  rail?: boolean;
  defaultRail?: boolean;
  onRailChange?: (rail: boolean) => void;
  /** The drawer at ≤900px (controlled). */
  drawerOpen?: boolean;
  defaultDrawerOpen?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
  /** Name of the drawer (a modal dialog at ≤900px). */
  drawerLabel?: string;
  /** Actions on the right of the phone top bar (e.g. the page's primary action as an IconButton). */
  barActions?: ReactNode;
  /** Router link for every Nav.Item and Breadcrumb.Item with an href. Default: a plain <a>. */
  renderLink?: RenderLink;
  /** The main area's element: "main" (default), or "div" when the page already has a <main>. */
  mainAs?: "main" | "div";
  /** Name of the phone menu button. */
  menuLabel?: string;
  /** ⌘\ / Ctrl+\ toggles the rail (not while typing in a field, nor in the drawer layout). On by default. */
  shortcut?: boolean;
  /**
   * A shell inside a page (a preview, a frame) instead of the whole screen: it fills its parent's height (or
   * `--shell-height`) instead of 100dvh, and the phone drawer, its backdrop, a docked SaveBar and a SplitView sheet stay
   * inside it. The 900px breakpoint is still the viewport's. Without it, `--shell-height` alone sets the height.
   */
  embedded?: boolean;
}

/**
 * The app frame: a sidebar beside the main area. The sidebar collapses to a rail (⌘\); at ≤900px it becomes an
 * off-canvas drawer with a backdrop (Escape, backdrop click or a swipe toward its edge closes it, focus stays inside it and
 * returns to the menu button), and a top bar appears whose title takes over as the page's large title scrolls away.
 */
export function AppShell(props: AppShellProps) {
  const m = useMessages(appShellMessages);
  const {
    sidebar, children, rail: railProp, defaultRail = false, onRailChange, drawerOpen, defaultDrawerOpen = false, onDrawerOpenChange,
    drawerLabel = m.drawer, barActions, renderLink, mainAs: Main = "main", menuLabel = m.menu, shortcut = true, embedded, className, ref, ...rest
  } = props;
  const phone = usePhone();
  const [railInner, setRailInner] = useState(defaultRail);
  const railPref = railProp ?? railInner;
  const rail = railPref && !phone;
  const [openInner, setOpenInner] = useState(defaultDrawerOpen);
  const open = (drawerOpen ?? openInner) && phone;
  const [heading, setHeading] = useState<{ el: HTMLElement; title: ReactNode } | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sideId = useId();

  // Props are read through this ref, so setRail / setOpen (and the listeners using them) are made once.
  const state = useRef({ phone, rail, open, railProp, onRailChange, drawerOpen, onDrawerOpenChange, shortcut });
  state.current = { phone, rail, open, railProp, onRailChange, drawerOpen, onDrawerOpenChange, shortcut };
  const setRail = useCallback((on: boolean) => {
    const st = state.current;
    if (st.phone || on === st.rail) return;
    if (st.railProp === undefined) setRailInner(on);
    st.onRailChange?.(on);
  }, []);
  const setOpen = useCallback((on: boolean) => {
    const st = state.current;
    if (!st.phone) on = false;
    if (on === st.open) return;
    const s = side.current, hadFocus = !!s && (s.contains(document.activeElement) || document.activeElement === document.body);
    flushSync(() => {
      if (st.drawerOpen === undefined) setOpenInner(on);
      st.onDrawerOpenChange?.(on);
    });
    if (!s) return;
    if (on) {
      if (s.contains(document.activeElement)) return;
      const first = shownFor(s.querySelector<HTMLElement>('.nav-list [aria-current="page"]')) ?? focusables(s)[0];
      first?.focus({ preventScroll: true });
      first?.scrollIntoView?.({ block: "nearest" });
      // Focus that didn't land would be left outside the open modal (the menu button is now inert): take the first stop.
      if (!s.contains(document.activeElement)) focusables(s)[0]?.focus({ preventScroll: true });
    } else if (hadFocus) menuBtn.current?.focus({ preventScroll: true });
  }, []);

  // Crossing the breakpoint: no drawer, nothing animates for that frame; the rail comes back on the way out.
  useChange(phone, () => {
    const el = root.current!;
    el.setAttribute("data-still", "");
    if (openInner) setOpenInner(false);
    if (drawerOpen) onDrawerOpenChange?.(false);
    let raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => el.removeAttribute("data-still"))));
    return () => cancelAnimationFrame(raf);
  });

  // ⌘\ toggles the rail; Escape closes the drawer; Tab stays inside the open drawer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = side.current!;
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        // Off, already handled, in a field or editor (it may bind the key itself), or with no rail to toggle (phone).
        const t = e.target instanceof Element ? e.target : null;
        if (!state.current.shortcut || e.defaultPrevented || state.current.phone || t?.closest(EDITABLE)) return;
        e.preventDefault();
        return setRail(!state.current.rail);
      }
      // A dialog over the drawer owns the keys; a menu or listbox open inside it takes Escape first (the browser closes it).
      if (!state.current.open || topModal()) return;
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (openPopoverIn(s)) return;
        e.preventDefault();
        return setOpen(false);
      }
      if (e.key !== "Tab") return;
      // Open popovers outside the drawer (the toast stack, in the top layer above the backdrop) join the cycle after it.
      const over = [...document.querySelectorAll<HTMLElement>("[popover]:popover-open")].filter((p) => !s.contains(p)).flatMap(focusables);
      const f = [...focusables(s), ...over], first = f[0], last = f.at(-1);
      if (!first) return;
      if (!f.includes(document.activeElement as HTMLElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last!.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setRail, setOpen]);

  // Swipe the open drawer toward its edge (left; right in RTL, where it sits on the right): it follows the finger and
  // the backdrop thins with it; past a third (or a flick) it closes, otherwise it springs back. Removing the drag styles
  // hands the current position to the CSS transition. Distances are taken in the LTR sense (`k` flips them in RTL).
  useEffect(() => {
    const s = side.current!, app = root.current!;
    const scrim = app.querySelector<HTMLElement>(":scope > .shell-scrim")!;
    let drag: { x: number; y: number; id: number; dx: number; on: boolean; vx: number; lx: number; lt: number; k: number } | null = null;
    let swallow = false;
    const down = (e: PointerEvent) => { if (state.current.open && e.button === 0) drag = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false, vx: 0, lx: e.clientX, lt: e.timeStamp, k: isRtl(s) ? -1 : 1 }; };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      // No button down: the press ended somewhere this never heard of, so a hover can't drag the drawer.
      if (e.buttons === 0) return up();
      const dx = (e.clientX - drag.x) * drag.k, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (drag = null);
        if (dx > -8) return;
        drag.on = true;
        s.setPointerCapture?.(e.pointerId);
        app.setAttribute("data-dragging", "");
      }
      drag.vx = ((e.clientX - drag.lx) * drag.k) / Math.max(1, e.timeStamp - drag.lt);
      drag.lx = e.clientX;
      drag.lt = e.timeStamp;
      drag.dx = Math.min(0, dx);
      s.style.translate = `${drag.dx * drag.k}px 0`;
      scrim.style.opacity = String(Math.max(0, 1 + drag.dx / s.offsetWidth));
    };
    const up = () => {
      const d = drag;
      drag = null;
      if (!d?.on) return;
      swallow = true;
      setTimeout(() => (swallow = false), 0);
      void getComputedStyle(s).translate;
      app.removeAttribute("data-dragging");
      s.style.translate = "";
      scrim.style.opacity = "";
      if (d.dx < -s.offsetWidth / 3 || d.vx < -0.5) setOpen(false);
    };
    // A drag that ends over an item doesn't also press it.
    const click = (e: MouseEvent) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } };
    // A link would start a native drag (and cancel the pointer) a few pixels in.
    const dragstart = (e: Event) => { if (state.current.open) e.preventDefault(); };
    const on: [string, EventListener, boolean][] = [["dragstart", dragstart, false], ["pointerdown", down as EventListener, true], ["pointermove", move as EventListener, false], ["click", click as EventListener, true]];
    on.forEach(([t, f, c]) => s.addEventListener(t, f, c));
    // The release is heard anywhere: a press that leaves the drawer before it counts as a drag (no capture yet) and comes
    // up over the backdrop still ends, instead of staying armed for a later hover.
    const ends = ["pointerup", "pointercancel"];
    ends.forEach((t) => addEventListener(t, up, true));
    return () => {
      on.forEach(([t, f, c]) => s.removeEventListener(t, f, c));
      ends.forEach((t) => removeEventListener(t, up, true));
    };
  }, [setOpen]);

  // Phone: the large title shrinks under the bar as it scrolls away; the bar's compact title takes over.
  const titleEnd = useRef(1), ticking = useRef(false);
  const onScroll = useCallback(() => {
    if (ticking.current) return;
    ticking.current = true;
    requestAnimationFrame(() => {
      ticking.current = false;
      const m = main.current;
      if (!m) return;
      const s = state.current.phone ? m.scrollTop : 0, p = Math.min(1, Math.max(0, s / titleEnd.current));
      const shrink = !still();
      m.toggleAttribute("data-snap", !shrink);
      m.style.setProperty("--shell-p", p.toFixed(3));
      m.style.setProperty("--shell-q", (shrink ? Math.min(1, Math.max(0, (p - 0.7) / 0.3)) : p >= 1 ? 1 : 0).toFixed(3));
      m.style.setProperty("--shell-line", s > 0 ? "1" : "0");
    });
  }, []);
  const headingEl = useRef<HTMLElement | null>(null);
  const measure = useCallback(() => {
    const m = main.current, h = headingEl.current;
    titleEnd.current = m && h ? Math.max(1, h.getBoundingClientRect().bottom - m.getBoundingClientRect().top + m.scrollTop - (bar.current?.offsetHeight ?? 0)) : 1;
    onScroll();
  }, [onScroll]);
  useEffect(() => {
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [measure]);
  useLayoutEffect(() => {
    headingEl.current = heading?.el ?? null;
    measure();
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    return () => { alive = false; };
  }, [heading, phone, measure]);

  // Focus that lands under what sticks to the top (the page header; the phone bar) scrolls out from under it
  // (WCAG 2.4.11). Not scroll-padding-top: with it, focus entering the sticky header would scroll the page too.
  const onMainFocus = useCallback((e: FocusEvent<HTMLElement>) => {
    const m = main.current, t = e.target;
    const covers = [bar.current, headingEl.current?.closest<HTMLElement>(".page-header")]
      .filter((el): el is HTMLElement => !!el && getComputedStyle(el).position === "sticky");
    if (!m || covers.some((el) => el.contains(t))) return;
    const top = Math.max(...covers.map((el) => el.getBoundingClientRect().bottom)), r = t.getBoundingClientRect();
    if (r.top < top && r.bottom > m.getBoundingClientRect().top) m.scrollTop -= top - r.top + 8;
  }, []);

  // Only a change the parts show re-renders them (not every render of the page around the shell).
  const ctx = useMemo(
    () => ({ rail, setRail, phone, open, setOpen, renderLink, main, setHeading, shortcut }),
    [rail, setRail, phone, open, setOpen, renderLink, setHeading, shortcut],
  );
  const rootRef = useMergedRefs(root, ref);

  return (
    <ShellContext value={ctx}>
      <div ref={rootRef} className={cx("shell", className)} data-rail={rail ? "" : undefined} data-open={open ? "" : undefined} data-embedded={embedded || undefined} {...rest}>
        <div
          ref={side}
          id={sideId}
          className="shell-sidebar"
          inert={phone && !open}
          // A modal dialog only while the drawer is open: on wide screens (and closed) the sidebar is part of the page.
          role={open ? "dialog" : undefined}
          aria-modal={open || undefined}
          aria-label={open ? drawerLabel : undefined}
        >
          {sidebar}
        </div>
        <div className="shell-scrim" aria-hidden onClick={() => setOpen(false)} />
        <Main ref={main as RefObject<HTMLElement & HTMLDivElement>} className="shell-main" inert={open} onScroll={onScroll} onFocus={onMainFocus}>
          <div ref={bar} className="shell-bar">
            <IconButton ref={menuBtn} label={menuLabel} icon={<MenuIcon />} aria-controls={sideId} aria-expanded={open} onClick={() => setOpen(true)} />
            <span className="shell-bar-title" aria-hidden>{heading?.title}</span>
            {barActions}
          </div>
          {children}
        </Main>
      </div>
    </ShellContext>
  );
}

/** A menu, listbox or popover (not a toast stack or tooltip) open inside `root`. */
const openPopoverIn = (root: HTMLElement) => {
  try {
    return !!root.querySelector('[popover]:not([popover="manual"], [popover="hint"]):popover-open');
  } catch {
    return false; // engines (jsdom) without the pseudo-class
  }
};

/**
 * What focus can take for a nav entry: the entry itself, or, while a group or section around it is folded (its box is
 * visibility: hidden, so focus() does nothing), the header that folds it; the highlight follows the same rule.
 */
const shownFor = (el: HTMLElement | null) => {
  for (let box = el?.closest(".nav-box"); box && el; box = box.parentElement?.closest(".nav-box")) {
    if (box.hasAttribute("data-closed")) el = box.previousElementSibling as HTMLElement | null;
  }
  return el;
};

/** What Tab can reach inside an element, in order. */
export const focusables = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [contenteditable]:not([contenteditable="false"]), [tabindex]',
  )]
    .filter((el) => el.tabIndex >= 0 && !el.closest("[inert]") && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
