import { useCallback, type ComponentProps, type ElementType, type Ref } from "react";
import { cx } from "../internal/cx.js";
import { reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";

export interface RevealOptions {
  /** How much of the element must be in view before it plays, 0–1. Default 0.15. */
  threshold?: number;
  /** The IntersectionObserver root margin: by default it plays a little before the bottom edge ("0px 0px -8% 0px"). */
  rootMargin?: string;
}

/**
 * Arms one element: if it starts below the fold it is marked `data-reveal="hidden"` (the CSS hides it), and when it
 * scrolls into view it becomes `data-reveal="shown"` (the CSS plays the entrance), then, once the entrance has finished,
 * plain again. What is already on screen (or above it) when this runs is left alone, so nothing flashes on load; under
 * reduced motion, without IntersectionObserver, or on the server nothing is hidden. Returns the undo.
 */
export function armReveal(el: Element, { threshold = 0.15, rootMargin = "0px 0px -8% 0px" }: RevealOptions = {}): () => void {
  if (typeof IntersectionObserver !== "function" || reducedMotion() || el.getBoundingClientRect().top < window.innerHeight) return () => {};
  el.setAttribute("data-reveal", "hidden");
  let raf = 0;
  // The share of the element the observer calls back at. It only calls back when the ratio crosses one of its
  // thresholds, so an element taller than view / threshold, which never reaches `threshold`, is watched again at the
  // lower share that fills that much of the screen (else it would stay hidden for good).
  let at = threshold;
  const seen: IntersectionObserverCallback = (entries) => {
    const e = entries.at(-1);
    if (!e?.isIntersecting) return;
    // Enough of it is in view: the share asked for, or (for something taller than the screen) that much of the screen.
    const view = e.rootBounds?.height ?? window.innerHeight;
    const need = Math.min(threshold, (view * threshold) / Math.max(1, e.boundingClientRect.height));
    if (e.intersectionRatio < need * 0.999) {
      // Its height changed since the last watch (or this is the first look): watch at the share it needs now. A new
      // observer reports the current state at once, so nothing is missed in between.
      if (Math.abs(need - at) > at * 0.001) { io.disconnect(); watch((at = need)); }
      return;
    }
    io.disconnect();
    el.setAttribute("data-reveal", "shown");
    // The entrance overrides the element's (and a group's children's) own `animation`, and would play again if it were
    // hidden and shown (display: none and back): drop the mark once it has run.
    raf = requestAnimationFrame(() => {
      const running = el.getAnimations?.({ subtree: true }).filter((a) => (a as CSSAnimation).animationName === "st-reveal-up") ?? [];
      Promise.all(running.map((a) => a.finished)).then(
        () => { if (el.getAttribute("data-reveal") === "shown") el.removeAttribute("data-reveal"); },
        () => {},
      );
    });
  };
  let io: IntersectionObserver;
  const watch = (share: number) => {
    io = new IntersectionObserver(seen, { threshold: [0, share], rootMargin });
    io.observe(el);
  };
  watch(threshold);
  return () => {
    io.disconnect();
    cancelAnimationFrame(raf);
    if (el.getAttribute("data-reveal") === "hidden") el.removeAttribute("data-reveal");
  };
}

/**
 * Reveal-on-scroll for any element: put the returned ref on it, with the `reveal` class (one block) or `reveal-group`
 * (each direct child in turn, staggered by `--reveal-stagger`). Progressive: the content is visible until this runs, and
 * only what starts below the fold is hidden and then played in.
 */
export function useReveal<T extends Element = HTMLElement>({ threshold, rootMargin }: RevealOptions = {}) {
  return useCallback((el: T | null) => (el ? armReveal(el, { threshold, rootMargin }) : undefined), [threshold, rootMargin]);
}

/** The elements Reveal can render. */
export type RevealElement = "div" | "section" | "article" | "header" | "footer" | "ul" | "ol" | "li" | "figure";

/** The props of the element `as` names (its ref type too: `as="ul"` takes a Ref<HTMLUListElement>), plus Reveal's own. */
export type RevealProps<T extends RevealElement = "div"> = Omit<ComponentProps<T>, "as"> & RevealOptions & {
  /** Play each direct child in turn (`reveal-group`, staggered by `--reveal-stagger`) instead of the block as one. */
  stagger?: boolean;
  /** The element to render. Default "div". */
  as?: T;
};

/** A block that rises and fades in the first time it scrolls into view (see useReveal). */
export function Reveal<T extends RevealElement = "div">({ stagger, as, threshold, rootMargin, className, ref, ...rest }: RevealProps<T>) {
  const reveal = useReveal<Element>({ threshold, rootMargin });
  const merged = useMergedRefs<Element>(ref as Ref<Element> | undefined, reveal);
  const El = (as ?? "div") as ElementType;
  return <El ref={merged} className={cx(stagger ? "reveal-group" : "reveal", className)} {...rest} />;
}
