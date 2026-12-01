// Nav motion, ported from design/prototypes/shell.html: one current-item highlight, one hover shade, and group
// heights that ease while the highlight travels with them.
import { animateOnce, duration, easing, reducedMotion, staggerDelay } from "../internal/motion.js";

/** No motion: reduced-motion users, and environments without WAAPI (jsdom). */
export const still = () => typeof Element.prototype.animate !== "function" || reducedMotion();

const k = () => duration("--dur-slow") / 320; // the prototype's timings at the default --dur-slow; they scale with it
const isBox = (a: Animation) => !!((a.effect as KeyframeEffect | null)?.target as Element | null)?.classList.contains("nav-box");
const running = (el: Element) => (el.getAnimations?.({ subtree: true }) ?? []).filter((a) => a.playState === "running" && isBox(a));

/** Measures the list as it will be once running height animations end (a click mid-collapse aims at the final spot). */
function finalLayout<T>(list: HTMLElement, fn: () => T): T {
  const runs = running(list);
  const saved = runs.map((a) => a.currentTime);
  runs.forEach((a) => { a.pause(); a.currentTime = a.effect!.getComputedTiming().endTime as number; });
  // A pending animation (not started yet) reports no current time: it resumes from its start.
  try { return fn(); } finally { runs.forEach((a, i) => { a.currentTime = saved[i] ?? 0; a.play(); }); }
}

/** What the highlight sits on: the current item, its parent while its group is closed, nothing while its section is. */
function target(list: HTMLElement): HTMLElement | null {
  const cur = list.querySelector<HTMLElement>('.nav-item[aria-current="page"]');
  let el: HTMLElement | null = cur;
  for (let box = cur?.closest(".nav-box"); box && el; box = box.parentElement?.closest(".nav-box")) {
    if (box.hasAttribute("data-closed")) el = box.classList.contains("nav-sub") ? (box.previousElementSibling as HTMLElement | null) : null;
  }
  return el;
}
const yOf = (list: HTMLElement, el: HTMLElement) => finalLayout(list, () => el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop);

/** Applies a style change with transitions off, flushed before they come back. */
function jump(el: HTMLElement, change: () => void) {
  el.setAttribute("data-jump", "");
  change();
  void getComputedStyle(el).getPropertyValue("--nav-t");
  void getComputedStyle(el).translate;
  el.removeAttribute("data-jump");
}

/**
 * Moves the highlight onto the current item. "move": the edge on the side it travels toward leads, the other follows
 * a beat later. "sync": both edges together, with the group heights' duration and curve, so it stays glued to its item.
 */
export function place(list: HTMLElement, mode: "move" | "sync" | "jump") {
  const ind = list.querySelector<HTMLElement>(":scope > .nav-ind");
  if (!ind) return;
  const el = target(list), wasOn = ind.hasAttribute("data-on");
  if (!el) return ind.removeAttribute("data-on");
  const top = yOf(list, el), bottom = top + el.offsetHeight;
  const prev = parseFloat(ind.style.getPropertyValue("--nav-t"));
  if (wasOn && top === prev && bottom === parseFloat(ind.style.getPropertyValue("--nav-b"))) return;
  const lag = mode === "move" ? 40 * k() : 0;
  const set = () => {
    ind.style.setProperty("--nav-dt", `${top > prev ? lag : 0}ms`);
    ind.style.setProperty("--nav-db", `${top > prev ? 0 : lag}ms`);
    ind.style.setProperty("--nav-t", `${top}px`);
    ind.style.setProperty("--nav-b", `${bottom}px`);
    ind.setAttribute("data-on", "");
  };
  if (mode === "jump" || !wasOn || still()) jump(ind, set);
  else set();
}

// Each box's closed state at the last sync: only boxes that flipped (or are mid-flight) animate, so a group whose
// items changed meanwhile doesn't replay a stale height.
const wasClosed = new WeakMap<Element, boolean>();
const flying = (b: Element) => (b.getAnimations?.() ?? []).some((a) => isBox(a) && a.playState === "running");

/** Eases the group boxes that opened or closed from where they are to their new height; the highlight travels along. */
export function sync(list: HTMLElement, animate = true) {
  const boxes = [...list.querySelectorAll<HTMLElement>(".nav-box")];
  // Read before anything is cancelled: a closing box's content is still at its current height.
  const from = boxes.map((b) => {
    if (flying(b)) return b.getBoundingClientRect().height;
    const was = wasClosed.get(b), now = b.hasAttribute("data-closed");
    return was === undefined || was === now ? null : was ? 0 : b.scrollHeight;
  });
  boxes.forEach((b) => { b.getAnimations?.().forEach((a) => isBox(a) && a.cancel()); wasClosed.set(b, b.hasAttribute("data-closed")); });
  const to = boxes.map((b) => (b.hasAttribute("data-closed") ? 0 : b.scrollHeight));
  place(list, animate ? "sync" : "jump");
  hoverOff(list);
  if (!animate || still()) return;
  const d = 320 * k(), e = easing("--ease-out");
  boxes.forEach((b, i) => {
    const f = from[i];
    if (f !== null && Math.abs(f - to[i]) > 0.5) b.animate([{ height: `${f}px`, visibility: "visible" }, { height: `${to[i]}px`, visibility: "visible" }], { duration: d, easing: e });
  });
}

/** Puts the hover shade over an item: it fades in where the pointer enters, then glides. */
export function hoverOn(list: HTMLElement, it: HTMLElement) {
  const hov = list.querySelector<HTMLElement>(":scope > .nav-hov");
  if (!hov) return;
  const set = () => {
    hov.style.setProperty("--nav-hy", `${yOf(list, it)}px`);
    hov.style.setProperty("--nav-hh", `${it.offsetHeight}px`);
    hov.setAttribute("data-on", "");
  };
  if (parseFloat(getComputedStyle(hov).opacity) <= 0.05 || still()) jump(hov, set);
  else set();
}
export const hoverOff = (list: HTMLElement) => list.querySelector(":scope > .nav-hov")?.removeAttribute("data-on");

/**
 * Fades a freshly shown block in; `rows` follow one after another with a small rise. The block itself only fades: a
 * translate on it would make it the containing block of `position: fixed` content (a floating bar), which would ride along.
 * shortcut: a fixed element inside a staggered row still rides that row's 6px rise; move it out of the row if that matters.
 */
export function enter(el: HTMLElement, rows: Element[], key: string) {
  const s = k(), e = easing("--ease-out");
  animateOnce(el, key, [{ opacity: 0 }, { opacity: 1 }], { duration: 280 * s, delay: 40 * s, easing: e, fill: "backwards" });
  // Every row, on a curve that speeds up (a long page settles within ~8 steps; no row pops in ahead of the others).
  rows.forEach((r, i) =>
    animateOnce(r, key, [{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 240 * s, delay: (70 + staggerDelay(i, 22)) * s, easing: e, fill: "backwards" }));
}
