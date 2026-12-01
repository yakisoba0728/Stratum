import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject,
} from "react";
import { cx } from "../internal/cx.js";
import { isRtl } from "../internal/direction.js";
import { animateOnce, duration, easing, reducedMotion, replayClass } from "../internal/motion.js";
import { useControllable } from "../internal/controllable.js";
import { isKey } from "../internal/keys.js";
import { topModal } from "../internal/layers.js";
import { useMergedRefs } from "../internal/refs.js";
import { Button, IconButton } from "../button/index.js";

// Same query as splitview.css: at or below it the pane is a full-screen sheet.
const NARROW = "(max-width: 900px)";
// The list keeps 320px, or LIST_SHARE of a frame narrower than 800px (so a narrow side-by-side frame splits 40 / 60
// instead of leaving the pane what 320px leaves; the pane's minSize gives way there too).
const MIN_LIST = 320;
const LIST_SHARE = 0.4;
const STEP = 24;
const INTERACTIVE = "a, button, input, select, textarea, label, [contenteditable]:not([contenteditable='false'])";
const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
/** A manual popover that is showing (the toast stack): it sits above the sheet, and its own keys don't include Escape. */
const OVER = '[popover="manual"]:popover-open';
/** A menu, listbox or popover that answers Escape itself (not the toast stack, not a tooltip). */
const LAYER = '[popover]:not([popover="manual"], [popover="hint"]):popover-open';

export interface SplitViewLabels {
  close: string;
  back: string;
  prev: string;
  next: string;
  resize: string;
  keepEditing: string;
  discardClose: string;
  discardSwitch: string;
  askClose: string;
  askSwitch: string;
}
const LABELS: SplitViewLabels = {
  close: "닫기",
  back: "목록으로",
  prev: "이전 항목",
  next: "다음 항목",
  resize: "상세 칸 너비",
  keepEditing: "계속 편집",
  discardClose: "버리고 닫기",
  discardSwitch: "버리고 이동",
  askClose: "저장하지 않은 변경 사항을 버리고 닫을까요?",
  askSwitch: "저장하지 않은 변경 사항을 버리고 다른 항목으로 옮길까요?",
};

type Kind = "close" | "switch";
type Guard = (run: () => void) => void;

export interface SplitViewNavigation<T> {
  /** Position of `current` in `items` (-1 when nothing is open). */
  index: number;
  current: T | null;
  prev: T | undefined;
  next: T | undefined;
  /** Shows `item`; goes through the SplitView's unsaved-changes guard when passed as its `navigation`. */
  go: (item: T) => void;
  /** null at the start / end of the list. */
  goPrev: (() => void) | null;
  goNext: (() => void) | null;
  /** Filled in by the SplitView it is passed to. */
  guard: RefObject<Guard | null>;
}
type NavLink = Pick<SplitViewNavigation<unknown>, "index" | "current" | "goPrev" | "goNext" | "guard">;

/**
 * Previous / next over a list for a SplitView. `items` are compared with `Object.is`, so pass ids when the objects are
 * rebuilt. Pass the result as `<SplitView navigation>`: it then binds J / K, fills the pane header's ↑ / ↓ buttons,
 * slides the content in the travel direction and routes every move through the unsaved-changes guard.
 */
export function useSplitViewNavigation<T>(items: readonly T[], current: T | null | undefined, onNavigate: (item: T) => void): SplitViewNavigation<T> {
  const guard = useRef<Guard | null>(null);
  const latest = useRef({ onNavigate, current });
  useLayoutEffect(() => void (latest.current = { onNavigate, current }));
  const go = useCallback((item: T) => {
    if (Object.is(item, latest.current.current)) return;
    const run = () => latest.current.onNavigate(item);
    if (guard.current) guard.current(run);
    else run();
  }, []);
  const index = current == null ? -1 : items.indexOf(current);
  const prev = index > 0 ? items[index - 1] : undefined;
  const next = index >= 0 && index < items.length - 1 ? items[index + 1] : undefined;
  return {
    index, current: current ?? null, prev, next, go, guard,
    goPrev: index > 0 ? () => go(items[index - 1]) : null,
    goNext: index >= 0 && index < items.length - 1 ? () => go(items[index + 1]) : null,
  };
}

interface Ctx {
  open: boolean;
  narrow: boolean;
  labels: SplitViewLabels;
  ids: { pane: string; title: string };
  width: number;
  min: number;
  max: number;
  setWidth: (w: number) => void;
  resetWidth: () => void;
  /** A drag or a run of resize keys starts / ends: onSizeCommit gets the width once, at the end. */
  startResize: () => void;
  commitResize: () => void;
  attempt: (kind: Kind, run: () => void) => void;
  requestClose: () => void;
  setOpen: (open: boolean) => void;
  asking: Kind | null;
  keep: () => void;
  discard: () => void;
  hasTitle: boolean;
  markTitle: (on: boolean) => void;
  navigation?: NavLink;
  refs: Record<"root" | "list" | "slot" | "scrim" | "pane" | "footer", RefObject<HTMLElement | null>> & { morphFrom: RefObject<number> };
}
const SplitViewContext = createContext<Ctx | null>(null);
const useCtx = (part: string) => {
  const ctx = useContext(SplitViewContext);
  if (!ctx) throw new Error(`SplitView.${part} must be inside <SplitView>.`);
  return ctx;
};

/** Inside a SplitView: its open state and the guarded actions, for custom rows or toolbars. */
export function useSplitView() {
  const { open, narrow, attempt, requestClose, asking, setOpen } = useCtx("useSplitView");
  // `openPane` opens the pane (it reports through onOpenChange; an uncontrolled SplitView opens itself).
  return { open, narrow, asking, requestClose, attempt: (run: () => void) => attempt("switch", run), openPane: () => setOpen(true) };
}

// Guarded: a test environment (jsdom) may have no matchMedia; that is the wide layout.
const hasMatchMedia = () => typeof matchMedia === "function";
const subscribeNarrow = (cb: () => void) => {
  if (!hasMatchMedia()) return () => {};
  const mq = matchMedia(NARROW);
  mq.addEventListener?.("change", cb);
  return () => mq.removeEventListener?.("change", cb);
};
const useNarrow = () => useSyncExternalStore(subscribeNarrow, () => hasMatchMedia() && matchMedia(NARROW).matches, () => false);

// Both guarded: engines (jsdom) without the pseudo-class throw.
const inPopover = (el: Element | null) => {
  try {
    return !!el?.closest(":popover-open");
  } catch {
    return false;
  }
};
const hasLayer = (root: Element) => {
  try {
    return !!root.querySelector(LAYER);
  } catch {
    return false;
  }
};
const px = (el: Element, name: string) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;

// The instance the user last pressed in or opened: keys typed with focus on <body> (after clicking a non-focusable
// part of the page) go to it.
let active: HTMLElement | null = null;
// The pending clear of --splitview-footer-space. One for the page, not per footer: pane content keyed by item remounts
// its footer, and the old one's clear must not wipe the value the new one has just set.
let clearSpace = 0;

// Scrolls the current item into view inside its own scroller (never the page): one within the list, or the list itself.
function reveal(el: HTMLElement, stop: HTMLElement | null) {
  for (let s = el.parentElement; s; s = s === stop ? null : s.parentElement) {
    if (s.scrollHeight <= s.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(s).overflowY)) continue;
    const r = el.getBoundingClientRect(), b = s.getBoundingClientRect();
    const d = r.top < b.top + 8 ? r.top - b.top - 8 : r.bottom > b.bottom - 8 ? r.bottom - b.bottom + 8 : 0;
    if (d) s.scrollTo?.({ top: s.scrollTop + d, behavior: reducedMotion() ? "auto" : "smooth" });
    return;
  }
}

export interface SplitViewProps extends ComponentProps<"div"> {
  /** Whether the pane is open (controlled); otherwise it starts at `defaultOpen` (open it with useSplitView().openPane). */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called with false when the user asks to close (Escape, close / back button, swipe) and nothing blocks it. */
  onOpenChange?: (open: boolean) => void;
  /** Pane width in px (controlled); otherwise it starts at `defaultSize` and the handle changes it. */
  size?: number;
  /** Default pane width in px; double-clicking the handle returns to it. Defaults to the `--peek-w` token. */
  defaultSize?: number;
  /** Lower bound in px (default 380). In a frame too narrow for it beside the list it gives way (see `maxSize`). */
  minSize?: number;
  /**
   * Upper bound in px. The list always keeps 320px, or 40% of a frame narrower than 800px: there the pane gets the
   * other 60% at most and at least (`minSize` gives way), so a narrow side-by-side frame still has room for both.
   */
  maxSize?: number;
  /** Every width change, on each pointer move of a drag. */
  onSizeChange?: (size: number) => void;
  /** The width once a resize ends (pointer released, a resize key let go, a double-click reset): the moment to save it. */
  onSizeCommit?: (size: number) => void;
  /** J / K move to the next / previous item (single-letter keys). On by default; false turns them off (WCAG 2.1.4). */
  shortcuts?: boolean;
  /** Unsaved changes in the pane: closing or moving to another item first asks in the pane footer. */
  dirty?: boolean;
  /** Called before every close request; return false to refuse it (the footer shakes), e.g. while a save runs. */
  onRequestClose?: () => boolean | void;
  /** Called when the user chooses to discard the changes, right before the close / move runs. */
  onDiscard?: () => void;
  /** The result of useSplitViewNavigation. */
  navigation?: NavLink;
  labels?: Partial<SplitViewLabels>;
  /**
   * "auto" (default): at ≤900px viewport width the pane is a full-screen sheet, for a SplitView that is the page.
   * "never": always side by side, for a SplitView inside a frame, a panel or a dialog, where the viewport says nothing
   * about its room (the pane is still kept to a width that leaves the list 320px, or 40% of a frame under 800px).
   */
  sheet?: "auto" | "never";
}

/**
 * List–detail layout. Compose with SplitView.List and SplitView.Pane (PaneHeader, PaneBody, PaneFooter). The pane opens
 * from the inline end (the right edge; the left in right-to-left text) while the list narrows with it; the edge between
 * them resizes. At ≤900px (unless `sheet="never"`) the pane is a full-screen sheet that slides in from that edge and closes with the back button
 * or a swipe toward it. Focus moves into the pane on open and returns to the list's current item (`aria-current`), else
 * the opener, on close.
 */
function SplitViewRoot({
  open: openProp, defaultOpen = false, onOpenChange, size, defaultSize, minSize = 380, maxSize, onSizeChange, onSizeCommit, shortcuts = true,
  dirty = false, onRequestClose, onDiscard, navigation, labels: labelsProp, sheet = "auto", className, style, children, ref, ...rest
}: SplitViewProps) {
  const id = useId();
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const narrow = useNarrow() && sheet !== "never";
  const refs = {
    root: useRef<HTMLElement | null>(null), list: useRef<HTMLElement | null>(null), slot: useRef<HTMLElement | null>(null),
    scrim: useRef<HTMLElement | null>(null), pane: useRef<HTMLElement | null>(null), footer: useRef<HTMLElement | null>(null),
    morphFrom: useRef(0),
  };

  // Width: the stored value is clamped on every render, so a smaller window narrows the pane without forgetting it.
  // The theme's --peek-w is read after mount: the server and the hydrating render both use 540.
  const [fallback, setFallback] = useState(540);
  const base = defaultSize ?? fallback;
  const [own, setOwn] = useState<number>();
  const [avail, setAvail] = useState(Infinity);
  // The room the list leaves: 320px of it, or 40% of a frame under 800px. There the pane's minimum gives way too, so a
  // narrow frame splits 40 / 60 rather than squeezing either side.
  const room = avail - Math.min(MIN_LIST, Math.round(avail * LIST_SHARE));
  const min = Math.max(0, Math.min(minSize, room));
  const max = Math.max(min, Math.min(maxSize ?? Infinity, room));
  const clamp = (w: number) => Math.round(Math.min(Math.max(w, min), max));
  const width = clamp(size ?? own ?? base);
  // The width a resize started at, and the last one it asked for (state may not have caught up when it ends).
  const resize = useRef<{ from: number; to: number } | null>(null);
  const setWidth = (w: number) => {
    const v = clamp(w);
    if (v === width) return;
    if (resize.current) resize.current.to = v;
    setOwn(v);
    onSizeChange?.(v);
  };
  const startResize = () => void (resize.current ??= { from: width, to: width });
  const commitResize = () => {
    const r = resize.current;
    resize.current = null;
    if (r && r.to !== r.from) onSizeCommit?.(r.to);
  };
  useLayoutEffect(() => {
    const el = refs.root.current!;
    setFallback(px(document.documentElement, "--peek-w") || 540);
    const measure = () => setAvail(el.clientWidth || Infinity);
    measure();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Guard: with unsaved changes a close or move asks in the footer; asking again shakes it.
  const [asking, setAsking] = useState<Kind | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const back = useRef<Element | null>(null);
  const restore = useRef(false);
  const latest = useRef({ open, narrow, dirty, asking, setOpen, onRequestClose, onDiscard, navigation, shortcuts });
  latest.current = { open, narrow, dirty, asking, setOpen, onRequestClose, onDiscard, navigation, shortcuts };
  const [ctx] = useState(() => {
    const shake = () => {
      const f = refs.footer.current;
      if (f && !reducedMotion()) replayClass(f, "splitview-shake");
    };
    const ask = (k: Kind | null) => {
      refs.morphFrom.current = refs.footer.current?.offsetHeight ?? 0;
      setAsking(k);
    };
    const attempt = (kind: Kind, run: () => void) => {
      const l = latest.current;
      if (kind === "close" && l.onRequestClose?.() === false) return shake();
      // shortcut: without a PaneFooter there is nowhere to ask, so the action runs; render one when you pass `dirty`.
      if (!l.open || !l.dirty || !refs.footer.current) return run();
      pending.current = run;
      if (!l.asking) back.current = document.activeElement;
      if (l.asking !== kind) ask(kind);
      if (l.asking) shake();
    };
    return {
      attempt,
      requestClose: () => attempt("close", () => latest.current.setOpen(false)),
      keep: () => {
        pending.current = null;
        restore.current = true;
        ask(null);
      },
      discard: () => {
        const run = pending.current;
        pending.current = null;
        // A move keeps the pane open, so focus (on the answer, which hides) goes back the way `keep` sends it; a close
        // hands it to the list.
        if (latest.current.asking === "switch") restore.current = true;
        ask(null);
        latest.current.onDiscard?.();
        run?.(); // directly: `dirty` stays true until the app re-renders
      },
      ask,
    };
  });
  // The changes went away (saved, reverted) or the pane closed: nothing left to ask about.
  if (asking && (!dirty || !open)) {
    setAsking(null);
    if (open) restore.current = true;
  }
  useLayoutEffect(() => {
    const pane = refs.pane.current;
    if (asking) refs.footer.current?.querySelector<HTMLElement>("[data-splitview-keep]")?.focus({ preventScroll: true });
    else if (restore.current) {
      restore.current = false;
      const b = back.current;
      (b instanceof HTMLElement && b.isConnected && pane?.contains(b) ? b : pane)?.focus({ preventScroll: true });
    }
  }, [asking]);

  const [hasTitle, setHasTitle] = useState(false);

  // Focus: into the pane on open; back to the list's current item (else the opener) on close.
  const opener = useRef<HTMLElement | null>(null);
  const currentItem = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (!open) return;
    const el = refs.list.current?.querySelector<HTMLElement>("[aria-current]:not([aria-current='false'])");
    if (el && el !== currentItem.current) reveal(el, refs.list.current);
    if (el) currentItem.current = el;
  });
  useLayoutEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    const a = document.activeElement;
    if (open) {
      active = refs.root.current;
      if (!refs.slot.current?.contains(a)) opener.current = a instanceof HTMLElement && a !== document.body ? a : null;
      refs.pane.current?.focus({ preventScroll: true });
    } else if (!a || a === document.body || refs.slot.current?.contains(a)) {
      [currentItem.current, opener.current].find((el) => el?.isConnected)?.focus({ preventScroll: true });
    }
  }, [open]);

  // The sheet is modal: focus that wanders outside comes back to it, unless it went to an overlay above the sheet
  // (an open popover outside it, e.g. the toast stack in the top layer).
  useEffect(() => {
    if (!open || !narrow) return;
    const onFocus = (e: FocusEvent) => {
      const slot = refs.slot.current;
      // Nor while the sheet itself is inert: something modal above it (an AppShell drawer) has the focus.
      if (slot && e.target instanceof Element && !slot.contains(e.target) && !e.target.closest(OVER) && !topModal() && !slot.closest("[inert]")) refs.pane.current?.focus({ preventScroll: true });
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, [open, narrow]);

  // Navigation moves go through the guard.
  useLayoutEffect(() => {
    if (!navigation) return;
    const g = navigation.guard;
    g.current = (run) => ctx.attempt("switch", run);
    return () => void (g.current = null);
  }, [navigation?.guard]);

  // Escape closes (or, while asking, keeps editing); J / K move. Only for this instance: focus inside it, or on <body>
  // after the user last pressed in it. A modal, an open popover or an IME composition gets the key first.
  useEffect(() => {
    const root = refs.root.current!;
    const mark = () => (active = root);
    const onKey = (e: globalThis.KeyboardEvent) => {
      const l = latest.current;
      if (!l.open || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || topModal()) return;
      const t = e.target instanceof Element ? e.target : null;
      // Focus in an overlay above the open sheet (the toast stack) still answers to the sheet.
      const above = !!t && l.narrow && !root.contains(t) && !!t.closest(OVER);
      const mine = t && t !== document.body ? root.contains(t) || above : active === root;
      // A Select keeps focus on its trigger while its listbox is open, so an open layer anywhere inside counts too.
      if (!mine || (!above && (inPopover(t) || hasLayer(root)))) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (l.asking) ctx.keep();
        else ctx.requestClose();
        return;
      }
      if (!l.shortcuts || e.shiftKey || t?.closest(EDITABLE)) return;
      const go = isKey(e, "j") ? l.navigation?.goNext : isKey(e, "k") ? l.navigation?.goPrev : undefined;
      if (go) {
        e.preventDefault();
        go();
      }
    };
    root.addEventListener("pointerdown", mark, true);
    document.addEventListener("keydown", onKey);
    return () => {
      root.removeEventListener("pointerdown", mark, true);
      document.removeEventListener("keydown", onKey);
      if (active === root) active = null;
    };
  }, []);

  const value: Ctx = {
    open, narrow, labels: { ...LABELS, ...labelsProp }, ids: { pane: `${id}-pane`, title: `${id}-title` },
    width, min, max, setWidth, setOpen, startResize, commitResize,
    resetWidth: () => { startResize(); setWidth(base); commitResize(); },
    attempt: ctx.attempt, requestClose: ctx.requestClose, asking, keep: ctx.keep, discard: ctx.discard,
    hasTitle, markTitle: setHasTitle, navigation, refs,
  };
  const rootRef = useMergedRefs(refs.root, ref);
  return (
    <div
      ref={rootRef}
      className={cx("splitview", className)}
      data-state={open ? "open" : "closed"}
      data-sheet={sheet === "never" ? "never" : undefined}
      style={{ ...style, "--splitview-w": `${width}px` } as CSSProperties}
      {...rest}
    >
      <SplitViewContext value={value}>{children}</SplitViewContext>
    </div>
  );
}

/** The list side. It narrows while the pane opens; style its rows with `aria-current` on the open one. */
function SplitViewList({ className, ref, ...rest }: ComponentProps<"div">) {
  const ctx = useCtx("List");
  const listRef = useMergedRefs(ctx.refs.list, ref);
  return (
    <div
      ref={listRef}
      className={cx("splitview-list", className)}
      inert={(ctx.open && ctx.narrow) || undefined}
      {...rest}
    />
  );
}

/** The detail side: the resize handle, the sliding surface and (≤900px) the sheet. Its content stays through the exit. */
function SplitViewPane({
  className, children, ref, id: idProp, role, "aria-label": ariaLabel, "aria-labelledby": labelledBy,
  onPointerDown, onPointerMove, onPointerUp, onPointerCancel, ...rest
}: ComponentProps<"section">) {
  const ctx = useCtx("Pane");
  const { open, narrow, refs, navigation: nav } = ctx;
  const paneId = idProp ?? ctx.ids.pane;
  const paneRef = useMergedRefs(refs.pane, ref);

  // Content stays mounted (as last rendered while open) through the exit, then unmounts.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const kept = useRef<ReactNode>(children);
  if (open) kept.current = children; // render-time write: the exit shows what was last on screen
  useEffect(() => {
    if (open || !mounted) return; // nothing to unmount (a pane that starts closed)
    const t = setTimeout(() => setMounted(false), Math.max(duration("--dur"), 100) + 50);
    return () => clearTimeout(t);
  }, [open, mounted]);

  // A fresh open: the content settles a beat after the surface. A reopen mid-exit keeps what is on screen.
  const first = useRef(true);
  useLayoutEffect(() => {
    const pane = refs.pane.current;
    if (first.current || !mounted || !pane) return void (first.current = false);
    pane.querySelectorAll(".splitview-header, .splitview-body, .splitview-footer").forEach((el) =>
      animateOnce(el, "enter", [{ opacity: 0 }, { opacity: 1 }], { duration: duration("--dur-slow"), delay: duration("--dur-fast") / 2, easing: easing("--ease-out"), fill: "backwards" }));
  }, [mounted]);

  // Another item: its content comes in from the side it lies on (from below for the next one).
  const shown = useRef({ current: nav?.current, index: nav?.index ?? -1, open });
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = { current: nav?.current, index: nav?.index ?? -1, open };
    const pane = refs.pane.current;
    if (!nav || !pane || !open || !was.open || Object.is(was.current, nav.current)) return;
    const dir = Math.sign(nav.index - was.index) || 1, dy = dir * px(pane, "--drop");
    const body = pane.querySelector<HTMLElement>(".splitview-body");
    if (body) body.scrollTop = 0;
    const parts = [pane.querySelector(".splitview-titles"), ...(body?.children ?? [])].filter(Boolean) as Element[];
    parts.forEach((el, i) =>
      animateOnce(el, "swap", [{ opacity: 0, translate: `0 ${dy * (i ? 1 : 0.6)}px` }, { opacity: 1, translate: "0 0" }],
        { duration: duration("--dur-slow"), delay: i ? duration("--stagger") : 0, easing: easing("--ease-out"), fill: "backwards" }));
  }, [nav?.current, open]);

  // Resize handle: drag keeps the grab offset, so the edge never jumps to the pointer. The pane is at the inline end:
  // its outer edge is the root's right in LTR, its left in RTL, and the handle is on its other side.
  const grab = useRef<number | null>(null);
  const rtl = useRef(false);
  const onHandleDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    rtl.current = isRtl(e.currentTarget);
    const slot = refs.slot.current!.getBoundingClientRect();
    grab.current = rtl.current ? slot.right - e.clientX : e.clientX - slot.left;
    refs.root.current?.setAttribute("data-resizing", "");
    ctx.startResize();
  };
  const onHandleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (grab.current === null) return;
    const r = refs.root.current!.getBoundingClientRect();
    ctx.setWidth(rtl.current ? e.clientX + grab.current - r.left : r.right - (e.clientX - grab.current));
  };
  const endDrag = () => {
    if (grab.current === null) return;
    grab.current = null;
    refs.root.current?.removeAttribute("data-resizing");
    ctx.commitResize();
  };
  const resizeKey = (key: string) => key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End";
  const onHandleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // An arrow moves the edge that way: away from the pane's outer edge grows it (← in LTR, → in RTL).
    const out = isRtl(e.currentTarget) ? "ArrowRight" : "ArrowLeft", into = out === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    const d = e.key === out ? STEP : e.key === into ? -STEP : 0;
    if (resizeKey(e.key)) ctx.startResize();
    if (d) ctx.setWidth(ctx.width + d * (e.shiftKey ? 4 : 1));
    else if (e.key === "Home") ctx.setWidth(ctx.min); // APG: Home → min, End → max
    else if (e.key === "End") { if (Number.isFinite(ctx.max)) ctx.setWidth(ctx.max); }
    else return;
    e.preventDefault();
  };

  // Phone sheet: swipe toward its edge to close (right; left in RTL). Short (or refused) swipes settle back. Reduced
  // motion keeps the gesture; the sheet just doesn't follow the finger. `s` is +1 or -1: distances are measured toward
  // the edge.
  const swipe = useRef<{ x: number; y: number; id: number; on: boolean; s: number; pts: [number, number][] } | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onSwipeDown = (e: PointerEvent<HTMLElement>) => {
    if (!narrow || !open || e.button !== 0 || (e.target as Element).closest(INTERACTIVE)) return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, s: isRtl(e.currentTarget) ? -1 : 1, pts: [[e.clientX, e.timeStamp]] };
  };
  const onSwipeMove = (e: PointerEvent<HTMLElement>) => {
    const s = swipe.current, slot = refs.slot.current, root = refs.root.current;
    if (!s || e.pointerId !== s.id || !slot || !root) return;
    const dx = (e.clientX - s.x) * s.s, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (swipe.current = null);
      if (dx < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      s.on = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      root.removeAttribute("data-settling");
      root.setAttribute("data-swiping", "");
    }
    s.pts.push([e.clientX, e.timeStamp]);
    if (s.pts.length > 6) s.pts.shift();
    if (reducedMotion()) return;
    const x = Math.max(0, dx - 10);
    slot.style.translate = `${x * s.s}px 0`;
    if (refs.scrim.current) refs.scrim.current.style.opacity = String(1 - x / innerWidth);
  };
  const onSwipeEnd = (e: PointerEvent<HTMLElement>) => {
    const s = swipe.current, root = refs.root.current;
    swipe.current = null;
    if (!s?.on || !root) return;
    const [x0, t0] = s.pts[0];
    const v = ((e.clientX - x0) * s.s) / Math.max(1, e.timeStamp - t0);
    // A cancelled gesture (the browser took it over) always settles back.
    const far = e.type === "pointerup" && ((e.clientX - s.x) * s.s > innerWidth * 0.35 || v > 0.5);
    // From the finger's place: on out if the close goes ahead, back in if it is short or refused.
    root.removeAttribute("data-swiping");
    root.setAttribute("data-settling", "");
    refs.slot.current?.style.removeProperty("translate");
    refs.scrim.current?.style.removeProperty("opacity");
    clearTimeout(settle.current);
    settle.current = setTimeout(() => root.removeAttribute("data-settling"), duration("--dur") + 50);
    if (far) ctx.requestClose();
  };

  const modal = open && narrow;
  const named = !!ariaLabel || !!labelledBy || ctx.hasTitle;
  return (
    <>
      <div className="splitview-scrim" ref={(n) => void (refs.scrim.current = n)} aria-hidden />
      <div className="splitview-slot" ref={(n) => void (refs.slot.current = n)} inert={!open || undefined}>
        <div
          className="splitview-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label={ctx.labels.resize}
          aria-controls={paneId}
          aria-valuenow={ctx.width}
          aria-valuetext={`${ctx.width}px`}
          aria-valuemin={ctx.min}
          aria-valuemax={Number.isFinite(ctx.max) ? ctx.max : undefined}
          tabIndex={0}
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onDoubleClick={ctx.resetWidth}
          onKeyDown={onHandleKey}
          // Held keys repeat: the run ends when the key comes up (or focus leaves mid-press).
          onKeyUp={(e) => { if (resizeKey(e.key)) ctx.commitResize(); }}
          onBlur={ctx.commitResize}
        >
          <span className="splitview-grip" />
        </div>
        <div className="splitview-clip">
          {/* The pane's own props come last: the sheet's role, focus target and swipe must not be replaced. */}
          <section
            {...rest}
            ref={paneRef}
            id={paneId}
            className={cx("splitview-pane", className)}
            tabIndex={-1}
            role={modal ? "dialog" : (role ?? (named ? "region" : undefined))}
            aria-modal={modal || undefined}
            aria-label={ariaLabel}
            aria-labelledby={labelledBy ?? (!ariaLabel && ctx.hasTitle ? ctx.ids.title : undefined)}
            onPointerDown={(e) => { onPointerDown?.(e); onSwipeDown(e); }}
            onPointerMove={(e) => { onPointerMove?.(e); onSwipeMove(e); }}
            onPointerUp={(e) => { onPointerUp?.(e); onSwipeEnd(e); }}
            onPointerCancel={(e) => { onPointerCancel?.(e); onSwipeEnd(e); }}
          >
            {mounted && (open ? children : kept.current)}
          </section>
        </div>
      </div>
    </>
  );
}

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const Back = () => icon(<><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>);
const Up = () => icon(<path d="m18 15-6-6-6 6" />);
const Down = () => icon(<path d="m6 9 6 6 6-6" />);
const Close = () => icon(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>);
const Alert = () => icon(<><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></>);

export interface SplitViewPaneHeaderProps extends Omit<ComponentProps<"header">, "title"> {
  /** The pane's accessible name. */
  title: ReactNode;
  /** A short id or detail beside the title (hidden on a phone). */
  subtitle?: ReactNode;
  /** Previous / next buttons; default to the SplitView's `navigation`. null disables one. */
  onPrev?: (() => void) | null;
  onNext?: (() => void) | null;
  /** Extra actions (a menu button…) go between ↑ / ↓ and close. */
  children?: ReactNode;
}

/** Title, subtitle, ↑ / ↓, extra actions and close; on a phone a back button instead of close. */
function SplitViewPaneHeader({ title, subtitle, onPrev, onNext, className, children, ...rest }: SplitViewPaneHeaderProps) {
  const ctx = useCtx("PaneHeader");
  const { labels, markTitle } = ctx;
  useLayoutEffect(() => {
    markTitle(true);
    return () => markTitle(false);
  }, [markTitle]);
  const own = onPrev !== undefined || onNext !== undefined;
  const prev = own ? onPrev && (() => ctx.attempt("switch", onPrev)) : ctx.navigation?.goPrev;
  const next = own ? onNext && (() => ctx.attempt("switch", onNext)) : ctx.navigation?.goNext;
  return (
    <header className={cx("splitview-header", className)} {...rest}>
      <IconButton className="splitview-back" label={labels.back} icon={<Back />} onClick={ctx.requestClose} />
      <div className="splitview-titles">
        <h2 id={ctx.ids.title} className="splitview-title">{title}</h2>
        {subtitle != null && <span className="splitview-subtitle">{subtitle}</span>}
      </div>
      {(own || ctx.navigation) && (
        <>
          <IconButton label={labels.prev} icon={<Up />} disabled={!prev} onClick={() => prev?.()} />
          <IconButton label={labels.next} icon={<Down />} disabled={!next} onClick={() => next?.()} />
        </>
      )}
      {children}
      <span className="splitview-sep" aria-hidden />
      <IconButton className="splitview-close" label={labels.close} icon={<Close />} aria-keyshortcuts="Escape" onClick={ctx.requestClose} />
    </header>
  );
}

/** The scrolling middle. It returns to the top and slides in when the item changes. */
function SplitViewPaneBody({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("splitview-body", className)} {...rest} />;
}

/** Actions pinned under the body. While `dirty` blocks a close or move, the confirmation takes its place. */
function SplitViewPaneFooter({ className, children, ref, ...rest }: ComponentProps<"footer">) {
  const ctx = useCtx("PaneFooter");
  const { asking, labels, refs } = ctx;
  const footerRef = useMergedRefs(refs.footer, ref);
  const askRef = useRef<HTMLDivElement>(null);
  const askId = useId();
  const first = useRef(true);
  const morph = useRef<Animation | null>(null);
  const publish = useRef(() => {});
  // The footer morphs between its two heights; the question rises in.
  useLayoutEffect(() => {
    const f = refs.footer.current;
    if (first.current || !f) return void (first.current = false);
    // A morph still under way would hold the height: cancel it first, so `to` is the new one and the next starts mid-way.
    morph.current?.cancel();
    morph.current = null;
    const from = refs.morphFrom.current, to = f.offsetHeight;
    refs.morphFrom.current = 0;
    if (from && Math.abs(from - to) > 1) {
      // The toasts head for where the footer lands, starting with it: chasing each frame's height would trail it by a
      // frame or more, and over a growing footer on a slow host that is an overlap.
      publish.current();
      const m = (morph.current = animateOnce(f, "morph", [{ height: `${from}px` }, { height: `${to}px` }], { duration: duration("--dur"), easing: easing("--ease-out") }));
      // Updates held back while it ran (a resize, a reopen) are published where it ends.
      const done = () => {
        if (morph.current !== m) return;
        morph.current = null;
        publish.current();
      };
      m?.finished.then(done, done);
    }
    const g = asking ? askRef.current : f.firstElementChild;
    if (g) animateOnce(g, "enter", [{ opacity: 0, translate: `0 ${asking ? px(f, "--drop") * 0.67 : 0}px` }, { opacity: 1, translate: "0 0" }], { duration: duration("--dur"), easing: easing("--ease-out"), fill: "backwards" });
  }, [asking]);
  // Toasts rise above an open footer that sits on the viewport bottom (the phone sheet, a full-height pane): toast.css
  // reads its top edge, measured from the viewport bottom, as --splitview-footer-space on :root. It is cleared once the
  // pane has closed. shortcut: one open SplitView at a time; a second would overwrite (and clear) the first's value.
  useLayoutEffect(() => {
    const f = refs.footer.current;
    if (!ctx.open || !f) return;
    const root = document.documentElement.style;
    clearTimeout(clearSpace);
    const set = () => {
      if (morph.current) return; // already published where it lands (also while a test holds it paused)
      // The pane, not the footer, reaches the bottom: on a phone the sheet keeps the safe-area inset under the footer.
      const down = (refs.pane.current ?? f).getBoundingClientRect().bottom >= innerHeight - 1;
      root.setProperty("--splitview-footer-space", `${down ? Math.max(0, innerHeight - f.getBoundingClientRect().top) : 0}px`);
    };
    set();
    publish.current = set;
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null;
    ro?.observe(f);
    addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      removeEventListener("resize", set);
      publish.current = () => {};
      clearSpace = window.setTimeout(() => root.removeProperty("--splitview-footer-space"), reducedMotion() ? 0 : duration("--dur"));
    };
  }, [ctx.open]);
  return (
    <footer
      ref={footerRef}
      className={cx("splitview-footer", className)}
      data-asking={asking ? "" : undefined}
      {...rest}
    >
      <div className="splitview-footer-main" hidden={!!asking}>{children}</div>
      {/* The question names its two answers. */}
      <div className="splitview-ask" ref={askRef} hidden={!asking} role="group" aria-labelledby={askId}>
        <span className="splitview-ask-text" id={askId} role="alert">
          {asking && <><Alert />{asking === "switch" ? labels.askSwitch : labels.askClose}</>}
        </span>
        <Button variant="secondary" data-splitview-keep="" onClick={ctx.keep}>{labels.keepEditing}</Button>
        <Button variant="danger" onClick={ctx.discard}>{asking === "switch" ? labels.discardSwitch : labels.discardClose}</Button>
      </div>
    </footer>
  );
}

export interface SplitViewStatusProps extends ComponentProps<"span"> {
  /** dirty: warning dot (it pulses whenever the text changes); saved: success. */
  state?: "idle" | "dirty" | "saved";
}

/** Save state on the footer's start side ("저장하지 않은 변경 2건"). Announced politely. */
function SplitViewStatus({ state = "idle", className, children, ...rest }: SplitViewStatusProps) {
  return (
    <span role="status" className={cx("splitview-status", className)} data-state={state} {...rest}>
      {/* Keyed by the text so the pulse replays on each change. */}
      <span className="splitview-status-dot" key={typeof children === "string" || typeof children === "number" ? children : undefined} aria-hidden />
      {children}
    </span>
  );
}

export const SplitView = Object.assign(SplitViewRoot, {
  List: SplitViewList,
  Pane: SplitViewPane,
  PaneHeader: SplitViewPaneHeader,
  PaneBody: SplitViewPaneBody,
  PaneFooter: SplitViewPaneFooter,
  Status: SplitViewStatus,
});
export { SplitViewList, SplitViewPane, SplitViewPaneHeader, SplitViewPaneBody, SplitViewPaneFooter, SplitViewStatus };
