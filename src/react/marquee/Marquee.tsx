import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { reducedMotion } from "../internal/motion.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { marqueeMessages } from "./messages.js";

export interface MarqueeProps extends ComponentProps<"div"> {
  /** The band's content (a row of logos, a line of news). It repeats as often as the band needs. */
  children?: ReactNode;
  /** Pixels per second (default 40). The time a lap takes follows the content's length. */
  speed?: number;
  orientation?: "horizontal" | "vertical";
  /** Runs the other way (toward the end edge, or downward). Right to left already mirrors a horizontal band. */
  reverse?: boolean;
  /** Space between repeats, in px (default 32). */
  gap?: number;
  /** Fades the content out toward both edges. */
  fade?: boolean;
  /** Pauses while the pointer is over it or focus is inside (default true). */
  pauseOnHover?: boolean;
  /** Stopped (controlled), its starting state, and the change. The button and the user's choice set it. */
  paused?: boolean;
  defaultPaused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  /** Shows the pause button (default true): moving content that runs on needs a way to stop it (WCAG 2.2.2). */
  controls?: boolean;
  pauseLabel?: string;
  playLabel?: string;
}

const PAUSE = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>;
const PLAY = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>;

/**
 * A band whose content runs past on a loop (a row of customer logos). The content is repeated as often as the band
 * needs; the copies are hidden from assistive technology and inert, so the content is read and tabbed through once. It
 * pauses for the pointer and for focus, has a pause button (WCAG 2.2.2), mirrors right to left, and under reduced motion
 * it stands still and scrolls instead. Keep it for decoration-grade content: nothing that must be read in time.
 */
export function Marquee(props: MarqueeProps) {
  const m = useMessages(marqueeMessages);
  const {
    children, speed = 40, orientation = "horizontal", reverse, gap = 32, fade, pauseOnHover = true, paused: pausedProp, defaultPaused = false,
    onPausedChange, controls = true, pauseLabel = m.pause, playLabel = m.play, className, style, ...rest
  } = props;
  const [paused, setPaused] = useControllable(pausedProp, defaultPaused, onPausedChange);
  const vertical = orientation === "vertical";
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // How long one copy is along the band (with its gap), and how many copies fill the band after it.
  const [size, setSize] = useState(0);
  const [copies, setCopies] = useState(1);
  useLayoutEffect(() => {
    const vp = viewport.current, c = content.current;
    if (!vp || !c) return;
    const measure = () => {
      const one = vertical ? c.offsetHeight : c.offsetWidth;
      const room = vertical ? vp.clientHeight : vp.clientWidth;
      setSize(one);
      setCopies(one > 0 ? Math.max(1, Math.ceil(room / (one + gap))) : 1);
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    ro.observe(c);
    return () => ro.disconnect();
  }, [vertical, gap]);

  // Reduced motion: it stands still and scrolls, so the scroller takes focus for the keyboard.
  const [still, setStill] = useState(false);
  useEffect(() => {
    const check = () => setStill(reducedMotion());
    check();
    const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    mq?.addEventListener("change", check);
    const mo = new MutationObserver(check);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    return () => { mq?.removeEventListener("change", check); mo.disconnect(); };
  }, []);

  const distance = size + gap;
  return (
    <div
      className={cx("marquee", className)}
      data-orientation={orientation}
      data-reverse={reverse || undefined}
      data-fade={fade || undefined}
      data-paused={paused || undefined}
      data-hover-pause={pauseOnHover || undefined}
      data-ready={size > 0 || undefined}
      style={{ "--marquee-gap": `${gap}px`, "--marquee-distance": `${distance}px`, "--marquee-duration": `${Math.max(1, distance) / Math.max(1, speed)}s`, ...style } as CSSProperties}
      {...rest}
    >
      <div ref={viewport} className="marquee-viewport" tabIndex={still ? 0 : undefined}>
        <div className="marquee-track">
          <div ref={content} className="marquee-content">{children}</div>
          {Array.from({ length: copies }, (_, i) => (
            <div key={i} className="marquee-content marquee-clone" aria-hidden="true" inert>{children}</div>
          ))}
        </div>
      </div>
      {controls && (
        <button type="button" className="marquee-toggle" aria-label={paused ? playLabel : pauseLabel} title={paused ? playLabel : pauseLabel} onClick={() => setPaused(!paused)}>
          {paused ? PLAY : PAUSE}
        </button>
      )}
    </div>
  );
}
