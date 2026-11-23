// Table motion helpers. Unlike internal/motion's animateOnce these keep their duration under reduced motion, because
// the table still fades there (only travel and size changes are dropped, and callers skip those themselves).
import { easing } from "../internal/motion.js";

export { ms } from "../internal/motion.js";

export const canAnimate = () => typeof Element !== "undefined" && typeof Element.prototype.animate === "function";

/** Cancels the element's running animation with the same id, then starts this one. */
export function play(el: Element, id: string, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation {
  for (const a of el.getAnimations()) if (a.id === id) a.cancel();
  return el.animate(keyframes, { ...options, id });
}


export const OUT = () => easing("--ease-out");
export const IN = () => easing("--ease-in");
