// Pointer dragging shared by Sortable and Scheduler: a press becomes a drag past a few pixels (a mouse, a pen, or a
// finger on a grip that has touch-action: none), or after a still long press (a finger on anything else, so a swipe
// still scrolls the page). Once dragging, the page doesn't scroll under the finger, no text gets selected, and the click
// that ends the press is swallowed. Plus the edge auto-scroll a drag needs to reach rows outside the view.

export interface DragCallbacks {
  /** The press became a drag (past the threshold, or after the long press). Return false to drop it. */
  onStart: (e: PointerEvent) => boolean | void;
  onMove: (e: PointerEvent) => void;
  onEnd: (e: PointerEvent) => void;
  /** pointercancel, Escape, or the drag was stopped by its owner. */
  onCancel: () => void;
}

export interface DragOptions {
  /** Pixels the pointer must travel before the press is a drag (default 4). */
  threshold?: number;
  /** Long press for a finger (ms) when the drag can't start right away; 0 starts on movement like a mouse. Default 250. */
  touchDelay?: number;
}

/** Interactive content a press inside an item shouldn't turn into a drag (unless it is the grip itself). */
export const INTERACTIVE = "button, a[href], input, select, textarea, label, summary, [contenteditable]:not([contenteditable=false]), [role=button], [role=checkbox], [role=switch], [role=slider], [role=textbox], [role=combobox], [role=menuitem], [role=option], [role=tab]";

/** Swallows the click that follows a drag's pointerup (a row's own onClick would otherwise open it). */
export function swallowClick(doc: Document) {
  const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  doc.addEventListener("click", stop, { capture: true, once: true });
  // No click comes when the pointer ended outside the pressed element: don't keep eating the next real one.
  setTimeout(() => doc.removeEventListener("click", stop, { capture: true }), 0);
}

/**
 * Follows one press from its pointerdown. Returns a function that stops following (calling onCancel if it was dragging).
 */
export function trackPointer(down: PointerEvent, cb: DragCallbacks, options: DragOptions = {}): () => void {
  const doc = (down.target as Node).ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const threshold = options.threshold ?? 4;
  const touch = down.pointerType === "touch";
  const delay = touch ? options.touchDelay ?? 250 : 0;
  const x0 = down.clientX, y0 = down.clientY;
  let dragging = false, ended = false, timer = 0, last = down;

  const begin = (e: PointerEvent) => {
    if (cb.onStart(e) === false) return stop(false);
    dragging = true;
    doc.getSelection?.()?.removeAllRanges();
    doc.documentElement.setAttribute("data-dragging", "");
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    last = e;
    if (dragging) return cb.onMove(e);
    const far = Math.hypot(e.clientX - x0, e.clientY - y0) > threshold;
    if (!far) return;
    // A finger that moves before the long press ends is scrolling, not dragging.
    if (delay) return stop(false);
    begin(e);
    if (dragging) cb.onMove(e);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    const was = dragging;
    stop(false);
    if (was) {
      swallowClick(doc);
      cb.onEnd(e);
    }
  };
  const cancel = (e: Event) => {
    if ((e as PointerEvent).pointerId !== undefined && (e as PointerEvent).pointerId !== down.pointerId) return;
    stop(true);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !dragging) return;
    e.preventDefault();
    e.stopPropagation();
    stop(true);
  };
  // Once dragging, a finger must not scroll the page (non-passive, so preventDefault holds) nor select or call up a menu.
  const touchmove = (e: TouchEvent) => dragging && e.cancelable && e.preventDefault();
  const block = (e: Event) => dragging && e.preventDefault();

  function stop(cancelled: boolean) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    win.removeEventListener("pointermove", move);
    win.removeEventListener("pointerup", up);
    win.removeEventListener("pointercancel", cancel);
    win.removeEventListener("blur", cancel);
    win.removeEventListener("keydown", key, true);
    doc.removeEventListener("touchmove", touchmove);
    doc.removeEventListener("selectstart", block);
    doc.removeEventListener("contextmenu", block);
    doc.removeEventListener("dragstart", block);
    if (dragging) doc.documentElement.removeAttribute("data-dragging");
    if (dragging && cancelled) cb.onCancel();
    dragging = false;
  }

  win.addEventListener("pointermove", move);
  win.addEventListener("pointerup", up);
  win.addEventListener("pointercancel", cancel);
  win.addEventListener("blur", cancel);
  win.addEventListener("keydown", key, true);
  doc.addEventListener("touchmove", touchmove, { passive: false });
  doc.addEventListener("selectstart", block);
  doc.addEventListener("contextmenu", block);
  doc.addEventListener("dragstart", block);
  if (delay) timer = win.setTimeout(() => begin(last), delay);
  return () => stop(true);
}

const scrolls = (el: Element, axis: "x" | "y") => {
  const s = getComputedStyle(el), o = axis === "y" ? s.overflowY : s.overflowX;
  return (o === "auto" || o === "scroll" || o === "overlay") && (axis === "y" ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth);
};

/** The element and its ancestors that scroll (nearest first), ending with the page's scrolling element. */
export function scrollParents(el: Element | null): Element[] {
  const out: Element[] = [];
  const doc = el?.ownerDocument ?? document;
  for (let n = el; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) {
    if (scrolls(n, "y") || scrolls(n, "x")) out.push(n);
  }
  if (doc.scrollingElement) out.push(doc.scrollingElement);
  return out;
}

const EDGE = 48, SPEED = 18;

/**
 * Scrolls the scrollers around `el` while the pointer is within 48px of one of their visible edges, faster the closer it
 * is, each animation frame. `pointer()` gives the latest pointer; `onScroll` runs after a frame that scrolled. Returns
 * a stop function.
 */
export function autoScroll(el: Element, pointer: () => { x: number; y: number } | null, onScroll: () => void): () => void {
  const win = el.ownerDocument.defaultView ?? window;
  let raf = 0, live = true;
  const speed = (d: number) => (d < EDGE ? Math.ceil(SPEED * (1 - Math.max(0, d) / EDGE) ** 2) : 0);
  const tick = () => {
    if (!live) return;
    const p = pointer();
    let moved = false;
    if (p) {
      for (const s of scrollParents(el)) {
        const page = s === s.ownerDocument.scrollingElement;
        const r = page ? { top: 0, left: 0, bottom: win.innerHeight, right: win.innerWidth } : s.getBoundingClientRect();
        const top = Math.max(r.top, 0), bottom = Math.min(r.bottom, win.innerHeight);
        const left = Math.max(r.left, 0), right = Math.min(r.right, win.innerWidth);
        if (p.x < left || p.x > right || p.y < top || p.y > bottom) continue;
        const dy = speed(bottom - p.y) - speed(p.y - top);
        const dx = speed(right - p.x) - speed(p.x - left);
        const y0 = s.scrollTop, x0 = s.scrollLeft;
        if (dy) s.scrollTop += dy;
        if (dx) s.scrollLeft += dx;
        if (s.scrollTop !== y0 || s.scrollLeft !== x0) {
          moved = true;
          break; // the nearest scroller that can go that way takes it
        }
      }
    }
    if (moved) onScroll();
    raf = win.requestAnimationFrame(tick);
  };
  raf = win.requestAnimationFrame(tick);
  return () => {
    live = false;
    win.cancelAnimationFrame(raf);
  };
}
