import { inlineStep, isRtl } from "../internal/direction.js";
import { duration, easing, reducedMotion } from "../internal/motion.js";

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

/**
 * Moves a row's indicator (underline or thumb) over `target`. data-moving tells CSS which edge leads. Without a target
 * it hides (data-empty), and comes back in place rather than gliding from the stale spot.
 */
export function place(row: HTMLElement, target: HTMLElement | null, instant: boolean) {
  const empty = row.hasAttribute("data-empty");
  row.toggleAttribute("data-empty", !target);
  if (!target) return;
  if (empty) instant = true;
  const l = target.offsetLeft, r = l + target.offsetWidth;
  const set = () => {
    row.style.setProperty("--tabs-l", `${l}px`);
    row.style.setProperty("--tabs-r", `${r}px`);
  };
  if (instant) {
    delete row.dataset.moving; // a leftover edge delay would hold one edge back even at 0s
    return jump(row, set);
  }
  const prev = parseFloat(row.style.getPropertyValue("--tabs-l"));
  if (l !== prev) row.dataset.moving = l > prev ? "forward" : "back";
  set();
}

/** Puts the hover shade over `tab`; it fades in where the pointer enters, then glides. */
export function hover(row: HTMLElement, tab: HTMLElement | null) {
  if (!tab) return void delete row.dataset.hover;
  const set = () => {
    row.style.setProperty("--tabs-hx", `${tab.offsetLeft}px`);
    row.style.setProperty("--tabs-hw", `${tab.offsetWidth}px`);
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
  const over = row.scrollWidth - row.clientWidth, x = row.scrollLeft;
  const [left, right] = isRtl(row) ? [over + x, -x] : [x, over - x];
  row.toggleAttribute("data-fade-left", left > 2);
  row.toggleAttribute("data-fade-right", right > 2);
}

/** Scrolls the row so `tab` is fully visible with a little of its neighbour peeking. */
export function reveal(row: HTMLElement, tab: HTMLElement, instant: boolean) {
  const pad = 40, left = tab.offsetLeft - pad, right = tab.offsetLeft + tab.offsetWidth + pad;
  const behavior = instant ? "auto" : "smooth";
  if (left < row.scrollLeft) row.scrollTo?.({ left, behavior });
  else if (right > row.scrollLeft + row.clientWidth) row.scrollTo?.({ left: right - row.clientWidth, behavior });
}

/** ←/→/Home/End over the enabled tabs of a tablist (automatic activation: selection follows focus). → moves toward the
 * row's end: right in LTR, left in RTL. */
export function arrowKey(row: HTMLElement, key: string, select: (tab: HTMLElement) => void): boolean {
  const live = [...row.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];
  if (!live.length) return false;
  let at = live.findIndex((t) => t.getAttribute("aria-selected") === "true");
  if (at < 0) at = Math.max(0, live.indexOf(document.activeElement as HTMLButtonElement));
  const step = inlineStep(key, row);
  const to = step ? at + step : ({ Home: 0, End: live.length - 1 } as Record<string, number>)[key];
  if (to === undefined) return false;
  const tab = live[(to + live.length) % live.length];
  tab.focus({ preventScroll: true });
  select(tab);
  return true;
}

/** Ends a leaving panel now: hidden unless it was chosen again meanwhile. */
function settle(p: HTMLElement) {
  p.hidden = p.dataset.state !== "active";
  p.inert = false;
  delete p.dataset.leaving;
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
 * LTR, the left in RTL).
 */
export function swapPanels(from: HTMLElement, to: HTMLElement, dir: 1 | -1) {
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
  // The leaving panel may itself be mid-entrance: start its exit from what is on screen now.
  const cs = getComputedStyle(from), opacity = cs.opacity, translate = cs.translate === "none" ? "0 0" : cs.translate;
  cancelOwn(from);
  cancelOwn(to);

  const h1 = frame.getBoundingClientRect().height;
  const h0 = wasFlying ? h0Flying : h1 - to.offsetHeight + from.offsetHeight;
  const IN = easing("--ease-in"), OUT = easing("--ease-out");
  const x = isRtl(frame) ? -dir : dir;
  // Timings are the prototype's at the default --dur-slow (320ms), and scale with it.
  const k = duration("--dur-slow") / 320;
  const id = String(++swaps);
  frame.dataset.swapping = id;

  const out = from.animate([{ opacity, translate }, { opacity: 0, translate: `${-x * 12}px 0` }], { id: ID, duration: 140 * k, easing: IN, fill: "forwards" });
  out.finished.then(() => from.dataset.leaving !== undefined && settle(from), () => {});
  const anims = [out, to.animate([{ opacity: 0, translate: `${x * 16}px 0` }, { opacity: 1, translate: "0 0" }], { id: ID, duration: 300 * k, delay: 60 * k, easing: OUT, fill: "backwards" })];
  [...to.children].forEach((row, i) =>
    anims.push(row.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { id: ID, duration: 240 * k, delay: (90 + Math.min(i, 8) * 28) * k, easing: OUT, fill: "backwards" })),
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
