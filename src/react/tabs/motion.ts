import { inlineStep, isRtl } from "../internal/direction.js";
import { duration, easing, reducedMotion, staggerDelay } from "../internal/motion.js";

/** No motion: reduced-motion users, and environments without WAAPI (jsdom, where matchMedia is missing too). */
export const still = () => typeof Element.prototype.animate !== "function" || reducedMotion();

/** Applies a style change with transitions off (data-jump / data-hover-jump), flushed before they come back. */
function jump(row: HTMLElement, change: () => void, flag: "jump" | "hoverJump" = "jump") {
  row.dataset[flag] = "";
  change();
  void getComputedStyle(row).getPropertyValue("--tabs-l");
  void getComputedStyle(row, "::before").translate;
  delete row.dataset[flag];
}

/** A vertical row (Tabs orientation="vertical"): its indicator runs along the block axis. */
export const vertical = (row: HTMLElement) => row.dataset.orientation === "vertical";

/** The indicator's two edge properties and `target`'s extent along the row's axis. */
function span(row: HTMLElement, target: HTMLElement) {
  const v = vertical(row);
  const a = v ? target.offsetTop : target.offsetLeft;
  return { a, b: a + (v ? target.offsetHeight : target.offsetWidth), A: v ? "--tabs-t" : "--tabs-l", B: v ? "--tabs-b" : "--tabs-r" };
}

/** Whether the indicator already sits over `target` (or, without one, is hidden). */
export function placedOn(row: HTMLElement, target: HTMLElement | null) {
  if (!target) return row.hasAttribute("data-empty");
  const { a, b, A, B } = span(row, target);
  return row.style.getPropertyValue(A) === `${a}px` && row.style.getPropertyValue(B) === `${b}px`;
}

/**
 * Moves a row's indicator (underline or thumb) over `target`. data-moving tells CSS which edge leads. Without a target
 * it hides (data-empty), and comes back in place rather than gliding from the stale spot. A vertical row moves its top
 * and bottom edges (--tabs-t/--tabs-b) the same way.
 */
export function place(row: HTMLElement, target: HTMLElement | null, instant: boolean) {
  const empty = row.hasAttribute("data-empty");
  row.toggleAttribute("data-empty", !target);
  if (!target) return;
  if (empty) instant = true;
  const { a, b, A, B } = span(row, target);
  const set = () => {
    row.style.setProperty(A, `${a}px`);
    row.style.setProperty(B, `${b}px`);
  };
  if (instant) {
    delete row.dataset.moving; // a leftover edge delay would hold one edge back even at 0s
    return jump(row, set);
  }
  const prev = parseFloat(row.style.getPropertyValue(A));
  if (a !== prev) row.dataset.moving = a > prev ? "forward" : "back";
  set();
}

/** Puts the hover shade over `tab`; it fades in where the pointer enters, then glides. */
export function hover(row: HTMLElement, tab: HTMLElement | null) {
  if (!tab) return void delete row.dataset.hover;
  const v = vertical(row);
  const set = () => {
    row.style.setProperty(v ? "--tabs-hy" : "--tabs-hx", `${v ? tab.offsetTop : tab.offsetLeft}px`);
    row.style.setProperty(v ? "--tabs-hh" : "--tabs-hw", `${v ? tab.offsetHeight : tab.offsetWidth}px`);
    row.dataset.hover = "";
  };
  if (row.dataset.hover === undefined) jump(row, set, "hoverJump");
  else set();
}

/**
 * Fades only the side of a scrolling row that hides tabs. The attributes name the physical side (the mask is drawn left
 * to right); in RTL the row starts scrolled to its right end and scrollLeft runs from 0 down to minus the overflow.
 */
export function edges(row: HTMLElement) {
  if (vertical(row)) {
    const over = row.scrollHeight - row.clientHeight, y = row.scrollTop;
    row.toggleAttribute("data-fade-top", y > 2);
    row.toggleAttribute("data-fade-bottom", over - y > 2);
    return;
  }
  const over = row.scrollWidth - row.clientWidth, x = row.scrollLeft;
  const [left, right] = isRtl(row) ? [over + x, -x] : [x, over - x];
  row.toggleAttribute("data-fade-left", left > 2);
  row.toggleAttribute("data-fade-right", right > 2);
}

/** Scrolls the row so `tab` is fully visible with a little of its neighbour peeking. */
export function reveal(row: HTMLElement, tab: HTMLElement, instant: boolean) {
  if (vertical(row)) {
    const pad = 24, top = tab.offsetTop - pad, bottom = tab.offsetTop + tab.offsetHeight + pad;
    const behavior = instant ? "auto" : "smooth";
    if (top < row.scrollTop) row.scrollTo?.({ top, behavior });
    else if (bottom > row.scrollTop + row.clientHeight) row.scrollTo?.({ top: bottom - row.clientHeight, behavior });
    return;
  }
  const pad = 40, left = tab.offsetLeft - pad, right = tab.offsetLeft + tab.offsetWidth + pad;
  const behavior = instant ? "auto" : "smooth";
  if (left < row.scrollLeft) row.scrollTo?.({ left, behavior });
  else if (right > row.scrollLeft + row.clientWidth) row.scrollTo?.({ left: right - row.clientWidth, behavior });
}

/**
 * ←/→/Home/End over the enabled tabs of a tablist (↑/↓ in a vertical one), from the focused tab. → moves toward the
 * row's end: right in LTR, left in RTL. Automatic activation selects the tab focus lands on; manual only moves focus
 * (Enter or Space, the tab's own click, selects) and scrolls it into view.
 */
export function arrowKey(row: HTMLElement, key: string, select: (tab: HTMLElement) => void, manual = false): boolean {
  const live = [...row.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];
  if (!live.length) return false;
  let at = live.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) at = Math.max(0, live.findIndex((t) => t.getAttribute("aria-selected") === "true"));
  const step = vertical(row) ? (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0) : inlineStep(key, row);
  const to = step ? at + step : ({ Home: 0, End: live.length - 1 } as Record<string, number>)[key];
  if (to === undefined) return false;
  const tab = live[(to + live.length) % live.length];
  tab.focus({ preventScroll: true });
  if (manual) reveal(row, tab, still());
  else select(tab);
  return true;
}

/** Scrolls a sideways row by most of its width toward the physical `side` (the scroll buttons). */
export function scrollRow(row: HTMLElement, side: "left" | "right") {
  const by = Math.max(row.clientWidth * 0.7, 40) * (side === "left" ? -1 : 1);
  row.scrollBy?.({ left: by, behavior: still() ? "auto" : "smooth" });
}

/** Ends a leaving panel now: hidden unless it was chosen again meanwhile. */
function settle(p: HTMLElement) {
  p.hidden = p.dataset.state !== "active";
  p.inert = false;
  delete p.dataset.leaving;
  p.style.top = p.style.left = p.style.right = "";
  cancelOwn(p);
}

// Only the switch's own animations are cancelled; a spinner or transition inside a panel keeps running.
const ID = "tabs-panel";
const cancelOwn = (el: Element) => el.getAnimations({ subtree: true }).forEach((a) => a.id === ID && a.cancel());

let swaps = 0;
const frameHeight = new WeakMap<Element, Animation>();

/**
 * Panel switch (React has already hidden `from` and shown `to`). Anything still moving from an earlier switch is
 * settled first, from where it is, so fast switching never stacks. The old panel steps out toward the side it came
 * from; the new one follows a beat later from the travel direction, its rows filling in top to bottom, while the
 * frame (.tab-panels) eases to the new height. `dir` is in tab order: forward slides from the inline end (the right in
 * LTR, the left in RTL), or with `block` (a vertical tab list) from below.
 */
export function swapPanels(from: HTMLElement, to: HTMLElement, dir: 1 | -1, block = false) {
  const frame = to.parentElement;
  if (!frame || from.parentElement !== frame) return;
  if (typeof frame.getAnimations === "function") frame.querySelectorAll<HTMLElement>(":scope > [data-leaving]").forEach(settle);
  if (!frame.classList.contains("tab-panels") || still()) return;

  const flying = frameHeight.get(frame);
  const h0Flying = frame.getBoundingClientRect().height;
  const wasFlying = flying?.playState === "running";
  flying?.cancel();

  from.hidden = false;
  from.inert = true;
  from.dataset.leaving = "";
  // Out of the flow while it leaves (absolute, see tabs.css), but exactly where it was: at the frame's padding edge, not
  // its border (a padded Tabs.Panels made the old content jump out to the frame's edges before fading).
  const pad = getComputedStyle(frame);
  Object.assign(from.style, { top: pad.paddingTop, left: pad.paddingLeft, right: pad.paddingRight });
  // The leaving panel may itself be mid-entrance: start its exit from what is on screen now.
  const cs = getComputedStyle(from), opacity = cs.opacity, translate = cs.translate === "none" ? "0 0" : cs.translate;
  cancelOwn(from);
  cancelOwn(to);

  const h1 = frame.getBoundingClientRect().height;
  const h0 = wasFlying ? h0Flying : h1 - to.offsetHeight + from.offsetHeight;
  const IN = easing("--ease-in"), OUT = easing("--ease-out");
  const x = block || !isRtl(frame) ? dir : -dir;
  // Along the tab row: sideways under a horizontal list, up and down beside a vertical one.
  const at = (px: number) => (block ? `0 ${px}px` : `${px}px 0`);
  // Timings are the prototype's at the default --dur-slow (320ms), and scale with it.
  const k = duration("--dur-slow") / 320;
  const id = String(++swaps);
  frame.dataset.swapping = id;

  const out = from.animate([{ opacity, translate }, { opacity: 0, translate: at(-x * 12) }], { id: ID, duration: 140 * k, easing: IN, fill: "forwards" });
  out.finished.then(() => from.dataset.leaving !== undefined && settle(from), () => {});
  const anims = [out, to.animate([{ opacity: 0, translate: at(x * 16) }, { opacity: 1, translate: "0 0" }], { id: ID, duration: 300 * k, delay: 60 * k, easing: OUT, fill: "backwards" })];
  [...to.children].forEach((row, i) =>
    anims.push(row.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { id: ID, duration: 240 * k, delay: (90 + staggerDelay(i, 28)) * k, easing: OUT, fill: "backwards" })),
  );
  if (Math.abs(h1 - h0) > 1) {
    const h = frame.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { id: ID, duration: 300 * k, easing: OUT });
    frameHeight.set(frame, h);
    anims.push(h);
  }
  Promise.allSettled(anims.map((a) => a.finished)).then(() => {
    if (frame.dataset.swapping === id) delete frame.dataset.swapping;
  });
}
