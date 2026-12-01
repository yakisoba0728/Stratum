// Shared motion helpers. Durations and curves come from the CSS tokens, so a theme or a test can change them in one place.

/** True when the user asked for less motion (OS setting, or `data-motion="reduce"` on <html> for tests and demos). */
export function reducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.motion === "reduce") return true;
  // Some test environments (jsdom) and embedded webviews have no matchMedia: assume full motion there.
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const cssVar = (name: string) => (typeof window === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(name).trim());

/** A CSS time in ms: "320ms" and ".32s" (what a CSS minifier writes) are both 320; a bare number counts as ms. */
export const toMs = (v: string) => (parseFloat(v) || 0) * (/\ds$/.test(v.trim()) ? 1000 : 1);

/** A duration token in ms ("--dur-slow" → 320). Reduced motion → 0. */
export function duration(token: "--dur-fast" | "--dur" | "--dur-slow" | (string & {})): number {
  return reducedMotion() ? 0 : toMs(cssVar(token));
}

/** A duration token in ms, read raw: not zeroed under reduced motion (for fades that still take their time there). */
export const ms = (token: string) => toMs(cssVar(token));

/**
 * The delay of the i-th item of a staggered entrance, in units of `step`: each gap is `ratio` of the one before, so the
 * first items follow one step apart and a long list speeds up smoothly toward a ceiling of step / (1 − ratio) — never
 * a steady pace that has to be cut off at some count (where everything after it would burst in at once).
 * 0.88: the first gap is one step, the eighth about half, and the whole list lands within ~8.3 steps.
 */
export const STAGGER_RATIO = 0.88;
export function staggerDelay(i: number, step: number, ratio = STAGGER_RATIO): number {
  return i <= 0 ? 0 : (step * (1 - ratio ** i)) / (1 - ratio);
}

/** A curve token ("--ease-out" → its cubic-bezier). */
export function easing(token: "--ease-out" | "--ease-in" | "--ease-emph" | "--ease-spring"): string {
  return cssVar(token) || "ease";
}

/**
 * Runs a WAAPI animation after cancelling any earlier one started under the same key on the same element, so rapid
 * input never stacks animations. Returns the Animation (already finished when motion is reduced).
 */
const running = new WeakMap<Element, Map<string, Animation>>();
export function animateOnce(el: Element, key: string, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
  if (typeof el.animate !== "function") return null;
  const map = running.get(el) ?? new Map<string, Animation>();
  running.set(el, map);
  map.get(key)?.cancel();
  const animation = el.animate(keyframes, reducedMotion() ? { ...options, duration: 0, delay: 0 } : options);
  map.set(key, animation);
  animation.finished.then(() => map.get(key) === animation && map.delete(key), () => {});
  return animation;
}

/** Re-triggers a CSS animation class on an element (removing and adding it in the same frame would not replay it). */
export function replayClass(el: HTMLElement, className: string) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  el.addEventListener("animationend", () => el.classList.remove(className), { once: true });
}

/**
 * WebKit and Firefox have no `overlay` transition: a closing popover or dialog leaves the top layer (and loses its
 * ::backdrop and `display`) at once, so its exit never plays. Real browsers only (jsdom has no WAAPI).
 */
export const dropsAtOnce = () => typeof CSS !== "undefined" && typeof Element.prototype.animate === "function" && !CSS.supports("overlay", "auto");
