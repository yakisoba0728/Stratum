import { Children, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep, isRtl } from "../internal/direction.js";
import { reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { carouselMessages } from "./messages.js";

interface SlideContextValue { index: number; total: number; label: (index: number, total: number) => string; roleDescription: string }
const SlideContext = createContext<SlideContextValue | null>(null);

export interface CarouselProps extends Omit<ComponentProps<"section">, "children"> {
  /** The slides: `Carousel.Slide` elements. */
  children?: ReactNode;
  /** Controlled: the first slide in view. */
  index?: number;
  defaultIndex?: number;
  /** Called when another slide comes into view: by a button, a key, a dot, a swipe or the automatic slide show. */
  onIndexChange?: (index: number) => void;
  /**
   * Slides in view at once (default 1), or by the carousel's own width: `{ 0: 1, 560: 2, 900: 3 }` shows one slide,
   * two from 560px wide and three from 900px. The server renders the smallest.
   */
  slidesPerView?: number | Record<number, number>;
  orientation?: "horizontal" | "vertical";
  /** The previous button on the first slide goes to the last, and the next button on the last to the first. */
  loop?: boolean;
  /**
   * Moves to the next slide on its own every 5 seconds (or every `autoplay` ms), back to the first after the last. Off
   * by default. It pauses while the pointer is over the carousel or focus is in it, stops for good with its button, and
   * doesn't start under reduced motion (the button can still start it).
   */
  autoplay?: boolean | number;
  /** The previous and next buttons (default true). */
  controls?: boolean;
  /** A dot per position, to jump to one (default true). */
  indicators?: boolean;
  prevLabel?: string;
  nextLabel?: string;
  /** Each slide's name: its position ("3 / 8"). */
  slideLabel?: (index: number, total: number) => string;
  /** Each dot's name ("3번 슬라이드"). */
  indicatorLabel?: (index: number) => string;
  playLabel?: string;
  pauseLabel?: string;
}

const Chevron = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
);
const PLAY = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>;
const PAUSE = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>;

/** The slides in view for a width: the entry with the largest key not above it. */
function perViewFor(spec: CarouselProps["slidesPerView"], width: number | null) {
  if (typeof spec !== "object" || spec === null) return Math.max(1, Math.round(spec ?? 1));
  const keys = Object.keys(spec).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  let n = spec[keys[0] ?? 0] ?? 1;
  if (width !== null) for (const k of keys) if (width >= k) n = spec[k]!;
  return Math.max(1, Math.round(n));
}

/**
 * A row of slides that scrolls and snaps (CSS scroll-snap: a swipe or a trackpad is the browser's own scrolling),
 * following the WAI-ARIA APG carousel: a region with `aria-roledescription`, each slide a group named by its position
 * ("3 / 8"), previous and next buttons, a dot per position, and ←/→ (mirrored right to left; ↑/↓ when vertical) when
 * focus is in it. Several slides can show at once, by the carousel's width. The automatic slide show is off by default;
 * when on, it has a pause button first in the tab order, pauses under the pointer and while focus is inside, and the
 * slides are announced only while it isn't running.
 */
function CarouselRoot(props: CarouselProps) {
  const m = useMessages(carouselMessages);
  const {
    children, index: indexProp, defaultIndex = 0, onIndexChange, slidesPerView = 1, orientation = "horizontal", loop = false,
    autoplay = false, controls = true, indicators = true, prevLabel = m.prev, nextLabel = m.next, slideLabel = m.slide,
    indicatorLabel = m.goTo, playLabel = m.play, pauseLabel = m.pause, className, style, ref, onKeyDown, onPointerEnter,
    onPointerLeave, onFocus, onBlur, ...rest
  } = props;
  const slides = Children.toArray(children).filter(isValidElement);
  const total = slides.length;
  const vertical = orientation === "vertical";
  const [width, setWidth] = useState<number | null>(null);
  const perView = Math.min(Math.max(1, total), perViewFor(slidesPerView, width));
  const last = Math.max(0, total - perView);
  const [rawIndex, setIndex] = useControllable(indexProp, defaultIndex, onIndexChange);
  const index = Math.min(Math.max(0, Math.round(rawIndex) || 0), last);
  const root = useRef<HTMLElement | null>(null);
  const setRoot = useMergedRefs(root, ref);
  const viewport = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const latest = useRef({ index, last, setIndex });
  latest.current = { index, last, setIndex };

  // Slides in view follow the carousel's own width.
  useEffect(() => {
    const el = root.current;
    if (typeof slidesPerView !== "object" || !el || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [slidesPerView]);

  /** The slide nearest the start of the scrolled view (the last position once the end is reached). */
  const inView = () => {
    const vp = viewport.current;
    if (!vp) return latest.current.index;
    const items = vp.querySelectorAll<HTMLElement>(":scope > .carousel-slide");
    const max = vertical ? vp.scrollHeight - vp.clientHeight : vp.scrollWidth - vp.clientWidth;
    const pos = Math.abs(vertical ? vp.scrollTop : vp.scrollLeft);
    if (max > 0 && pos >= max - 1) return latest.current.last;
    let best = 0, distance = Infinity;
    items.forEach((s, i) => {
      const d = Math.abs(offsetOf(vp, s));
      if (d < distance) [best, distance] = [i, d];
    });
    return Math.min(best, latest.current.last);
  };
  /** How far a slide's start edge is from the viewport's (scroll padding included), along the scroll axis. */
  const offsetOf = (vp: HTMLElement, s: HTMLElement) => {
    const v = vp.getBoundingClientRect(), r = s.getBoundingClientRect(), cs = getComputedStyle(vp);
    if (vertical) return r.top - v.top - (parseFloat(cs.scrollPaddingTop) || 0);
    return isRtl(vp) ? v.right - (parseFloat(cs.scrollPaddingRight) || 0) - r.right : r.left - v.left - (parseFloat(cs.scrollPaddingLeft) || 0);
  };

  // A scroll we started: the slides it passes on the way don't count as the user's choice.
  const target = useRef<number | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scrollTo = (i: number, smooth: boolean) => {
    const vp = viewport.current;
    const s = vp?.querySelectorAll<HTMLElement>(":scope > .carousel-slide")[i];
    if (!vp || !s) return;
    const d = offsetOf(vp, s);
    const pos = vertical ? vp.scrollTop : vp.scrollLeft;
    const set = (to: number, behavior: ScrollBehavior) => {
      if (typeof vp.scrollTo === "function") vp.scrollTo(vertical ? { top: to, behavior } : { left: to, behavior });
      else if (vertical) vp.scrollTop = to;
      else vp.scrollLeft = to;
    };
    if (Math.abs(d) < 1) {
      // Already there, but a smooth scroll of ours may have just set off for another slide without having moved yet
      // (End, then Home at once). A scroll to where the view already is is a no-op that leaves that one running, so
      // step a pixel away and back, at once: an instant scroll that moves cancels it.
      if (target.current !== null && target.current !== i) {
        set(pos !== 0 ? pos - Math.sign(pos) : !vertical && isRtl(vp) ? -1 : 1, "instant");
        set(pos, "instant");
        clearTimeout(settle.current);
        target.current = null;
      }
      return;
    }
    target.current = i;
    const behavior: ScrollBehavior = smooth && !reducedMotion() ? "smooth" : "auto";
    // An absolute position (where the view is now plus d), not scrollBy: what a scrollBy is added to while a smooth
    // scroll is under way differs by engine (the view's position, or that scroll's destination).
    set(pos + (vertical ? d : isRtl(vp) ? -d : d), behavior);
    clearTimeout(settle.current);
    settle.current = setTimeout(() => (target.current = null), 1000);
  };

  // The shown index follows the scroll position, once a scroll we started has arrived.
  useEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const at = inView();
      if (target.current !== null) {
        if (at !== target.current) return;
        target.current = null;
      }
      if (at !== latest.current.index) latest.current.setIndex(at);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
      // Engines without scrollend: a quiet moment ends our scroll.
      clearTimeout(settle.current);
      settle.current = setTimeout(() => { target.current = null; read(); }, 150);
    };
    const onEnd = () => { target.current = null; read(); };
    // The user takes over: whatever we were scrolling to no longer holds.
    const takeOver = () => (target.current = null);
    vp.addEventListener("scroll", onScroll, { passive: true });
    vp.addEventListener("scrollend", onEnd);
    vp.addEventListener("pointerdown", takeOver);
    vp.addEventListener("wheel", takeOver, { passive: true });
    vp.addEventListener("touchstart", takeOver, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle.current);
      vp.removeEventListener("scroll", onScroll);
      vp.removeEventListener("scrollend", onEnd);
      vp.removeEventListener("pointerdown", takeOver);
      vp.removeEventListener("wheel", takeOver);
      vp.removeEventListener("touchstart", takeOver);
    };
  }, [vertical]);

  // A new index from a button, a key, a dot, the slide show or the parent: scroll there (at once on the first render).
  const first = useRef(true);
  useLayoutEffect(() => {
    const smooth = !first.current;
    first.current = false;
    if (target.current === index) return;
    if (inView() !== index || target.current !== null) scrollTo(index, smooth);
  }, [index, perView]);

  const go = (to: number, wrap = loop) => {
    const next = to > last ? (wrap ? 0 : last) : to < 0 ? (wrap ? last : 0) : to;
    if (next !== index) setIndex(next);
  };

  // The automatic slide show.
  const interval = autoplay === true ? 5000 : typeof autoplay === "number" && autoplay > 0 ? autoplay : 0;
  const [stopped, setStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    // Reduced motion: it waits for the user to start it.
    if (interval && reducedMotion()) setStopped(true);
  }, [interval]);
  const running = !!interval && !stopped && !hovered && !focused && total > perView;
  // A turn that came while the page was hidden is skipped: the timer starts over instead.
  const [skipped, skip] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => {
      if (document.hidden) return skip((n) => n + 1);
      const { index: i, last: l } = latest.current;
      latest.current.setIndex(i >= l ? 0 : i + 1);
    }, interval);
    return () => clearTimeout(t);
  }, [running, index, interval, skipped]);

  const keyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(e);
    const t = e.target as HTMLElement;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || t.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return;
    const step = vertical ? (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0) : inlineStep(e.key, e.currentTarget);
    if (step) {
      e.preventDefault();
      go(index + step);
    } else if (e.key === "Home" || e.key === "End") {
      if (t !== viewport.current && !t.closest(".carousel-dots")) return;
      e.preventDefault();
      go(e.key === "Home" ? 0 : last, false);
    }
  };

  const atStart = !loop && index === 0, atEnd = !loop && index >= last;
  const ctx = (i: number): SlideContextValue => ({ index: i, total, label: slideLabel, roleDescription: m.slideRoleDescription });
  const vpId = `${id}-slides`;

  return (
    <section
      ref={setRoot}
      aria-roledescription={m.roleDescription}
      className={cx("carousel", className)}
      data-orientation={orientation}
      data-autoplay={interval ? (running ? "running" : "paused") : undefined}
      style={{ "--carousel-per-view": perView, ...style } as CSSProperties}
      onKeyDown={keyDown}
      onPointerEnter={(e: PointerEvent<HTMLElement>) => { onPointerEnter?.(e); if (e.pointerType !== "touch") setHovered(true); }}
      onPointerLeave={(e: PointerEvent<HTMLElement>) => { onPointerLeave?.(e); setHovered(false); }}
      onFocus={(e: FocusEvent<HTMLElement>) => { onFocus?.(e); setFocused(true); }}
      onBlur={(e: FocusEvent<HTMLElement>) => { onBlur?.(e); if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
      {...rest}
    >
      {interval > 0 && (
        <button
          type="button"
          className="carousel-play"
          aria-label={stopped ? playLabel : pauseLabel}
          title={stopped ? playLabel : pauseLabel}
          aria-controls={vpId}
          onClick={() => setStopped((s) => !s)}
        >
          {stopped ? PLAY : PAUSE}
        </button>
      )}
      <div
        ref={viewport}
        id={vpId}
        className="carousel-viewport"
        // Scrolls, so it must take focus (the slides may hold nothing focusable); the arrows work from here.
        tabIndex={0}
        aria-live={running ? "off" : "polite"}
      >
        {slides.map((slide, i) => <SlideContext key={slide.key ?? i} value={ctx(i)}>{slide}</SlideContext>)}
      </div>
      {controls && total > perView && (
        <>
          <button type="button" className="carousel-nav" data-dir="prev" aria-label={prevLabel} title={prevLabel} aria-controls={vpId} aria-disabled={atStart || undefined} onClick={() => !atStart && go(index - 1)}>
            <Chevron />
          </button>
          <button type="button" className="carousel-nav" data-dir="next" aria-label={nextLabel} title={nextLabel} aria-controls={vpId} aria-disabled={atEnd || undefined} onClick={() => !atEnd && go(index + 1)}>
            <Chevron />
          </button>
        </>
      )}
      {indicators && last > 0 && (
        <div className="carousel-dots" role="group" aria-label={m.pickers}>
          {Array.from({ length: last + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              className="carousel-dot"
              aria-label={indicatorLabel(i + 1)}
              aria-controls={vpId}
              aria-current={i === index || undefined}
              onClick={() => go(i, false)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export type CarouselSlideProps = ComponentProps<"div">;

/** One slide: a group named by its position ("3 / 8", or your own `aria-label`). Native props go to it. */
function CarouselSlide({ className, "aria-label": ariaLabel, ...rest }: CarouselSlideProps) {
  const ctx = useContext(SlideContext);
  return (
    <div
      role="group"
      aria-roledescription={ctx?.roleDescription}
      aria-label={ariaLabel ?? (ctx ? ctx.label(ctx.index + 1, ctx.total) : undefined)}
      className={cx("carousel-slide", className)}
      {...rest}
    />
  );
}

export const Carousel = Object.assign(CarouselRoot, { Slide: CarouselSlide });
export { CarouselSlide };
