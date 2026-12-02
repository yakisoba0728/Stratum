import { useLayoutEffect, useMemo, useRef, type ComponentProps, type CSSProperties } from "react";
import { cx } from "../internal/cx.js";
import { useIntlLocale } from "../locale/LocaleProvider.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { cubicBezier } from "./bezier.js";

export interface AnimatedNumberProps extends Omit<ComponentProps<"span">, "children"> {
  value: number;
  /** Locale for `Intl.NumberFormat`. Default: LocaleProvider's, else "ko-KR" (never the browser's, so the server and the
   * browser write the same text). */
  locale?: string;
  /** `Intl.NumberFormat` options: currency, percent, units, compact, fraction digits… */
  format?: Intl.NumberFormatOptions;
  /**
   * roll (default): each digit rolls on its own wheel to the new one (a CSS transition per digit).
   * count: the whole number counts from the old value to the new one, formatted at every step.
   */
  animation?: "roll" | "count";
}

/** `Intl.NumberFormat`, falling back to Korean for a malformed locale tag (and to plain digits for options it rejects). */
function numberFormat(locale: string, options?: Intl.NumberFormatOptions) {
  for (const [l, o] of [[locale, options], ["ko-KR", options], ["ko-KR", undefined]] as const) {
    try {
      return new Intl.NumberFormat(l, o);
    } catch {
      // the next try
    }
  }
  return new Intl.NumberFormat("ko-KR");
}

type Char = { kind: "digit"; digit: number; text: string } | { kind: "static"; text: string };

/** The formatted text cut into characters: digits (in the format's own numbering system) and everything else. */
function chars(fmt: Intl.NumberFormat, digits: string[], value: number): Char[] {
  const out: Char[] = [];
  for (const part of fmt.formatToParts(value))
    for (const ch of part.value) {
      const d = part.type === "integer" || part.type === "fraction" ? digits.indexOf(ch) : -1;
      out.push(d >= 0 ? { kind: "digit", digit: d, text: ch } : { kind: "static", text: ch });
    }
  return out;
}

/**
 * A number that animates to each new value. The text is `Intl.NumberFormat` output (locale and options as props). The
 * moving digits are hidden from assistive technology and from copying; a visually hidden copy holds the final value, so
 * a screen reader (and a text selection) only ever gets the number it lands on. The server renders the final value
 * (no animation on the first render), so hydration matches. Reduced motion changes it at once.
 */
export function AnimatedNumber({ value, locale: localeProp, format, animation = "roll", className, ...rest }: AnimatedNumberProps) {
  const locale = useIntlLocale(localeProp);
  const key = JSON.stringify(format ?? {});
  const fmt = useMemo(() => numberFormat(locale, format), [locale, key]);
  // The ten digits as this format writes them (Arabic-Indic, Devanagari… as well as 0–9).
  const digits = useMemo(() => {
    const { locale: l, numberingSystem } = fmt.resolvedOptions();
    const plain = new Intl.NumberFormat(l, { numberingSystem, useGrouping: false });
    return Array.from({ length: 10 }, (_, i) => plain.format(i));
  }, [fmt]);
  const text = fmt.format(value);
  // A digit that appears in a later render rolls in from 0 (@starting-style on [data-enter]); the first render's don't.
  // Marked per digit from the keys the last commit showed, not by a "ready" flag set in a mount effect: React may run
  // that effect before the browser first styles the digits, and then every digit would roll in on page load.
  const shownKeys = useRef<Set<string> | null>(null);
  const before = shownKeys.current;

  // Count: the shown text runs from the old value to the new one. The clock is a WAAPI animation with no keyframes (tests
  // can pause and seek it like any other); a frame loop reads its time, applies the token's curve and writes the number.
  // (Animating a registered property instead loses the end: an unfilled animation past its end reads the initial 0.)
  const counter = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useLayoutEffect(() => {
    const el = counter.current;
    const from = shown.current;
    if (animation !== "count" || !el || from === value || !Number.isFinite(from) || !Number.isFinite(value) || reducedMotion() || typeof el.animate !== "function") {
      shown.current = value;
      if (el) el.textContent = text;
      return;
    }
    const a = animateOnce(el, "count", [], { duration: duration("--dur-slow") * 3 });
    const curve = cubicBezier(easing("--ease-out"));
    let frame = 0;
    const tick = () => {
      if (!a || a.playState === "finished" || a.playState === "idle") {
        shown.current = value;
        el.textContent = text;
        return;
      }
      const length = Number(a.effect?.getComputedTiming().duration) || 1;
      const t = curve(Math.min(1, Math.max(0, Number(a.currentTime ?? 0) / length)));
      shown.current = from + (value - from) * t;
      el.textContent = t >= 1 ? text : fmt.format(shown.current);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [value, text, animation, fmt]);

  const list = animation === "roll" ? chars(fmt, digits, value) : [];
  const keys = list.map((c, i) => `${c.kind === "digit" ? "d" : "s"}${list.length - i}`);
  useLayoutEffect(() => void (shownKeys.current = new Set(keys)));
  return (
    <span className={cx("animated-number", className)} data-animation={animation} {...rest}>
      <span className="animated-number-text">{text}</span>
      {animation === "count" ? (
        <span ref={counter} className="animated-number-visual" aria-hidden="true">{text}</span>
      ) : (
        <span className="animated-number-visual" aria-hidden="true">
          {list.map((c, i) => {
            // Keyed from the end, so the ones stay the ones when the number grows a digit.
            const at = list.length - i;
            return c.kind === "digit" ? (
              <span key={`d${at}`} className="animated-number-digit" data-enter={(before && !before.has(`d${at}`)) || undefined} style={{ "--digit": c.digit, "--place": at } as CSSProperties}>
                <span className="animated-number-sizer">{c.text}</span>
                <span className="animated-number-wheel">{digits.map((d, j) => <span key={j}>{d}</span>)}</span>
              </span>
            ) : (
              <span key={`s${at}`} className="animated-number-static">{c.text}</span>
            );
          })}
        </span>
      )}
    </span>
  );
}
