import { useEffect, useRef, useState, type ComponentProps } from "react";
import { cx } from "../internal/cx.js";
import { reducedMotion } from "../internal/motion.js";

export interface StreamingTextProps extends Omit<ComponentProps<"div">, "children"> {
  /** The text so far. It grows as tokens arrive; a text that isn't a continuation starts over. */
  text: string;
  /** More is coming: a caret shows, and the last unfinished sentence waits to be read out. */
  streaming?: boolean;
  /** Read the text out (finished sentences, as they complete) in a hidden log. Default true. */
  announce?: boolean;
  /** How long a finished sentence may wait to be read with the next ones, ms. Default 1500. */
  announceDelay?: number;
}

/** The end of each finished sentence: . ! ? … (and their full-width forms), or a line break. */
const SENTENCE = /[.!?。！？…](?=\s|$)|\n/g;
function lastBoundary(text: string, from: number) {
  let end = -1;
  SENTENCE.lastIndex = from;
  for (let m = SENTENCE.exec(text); m; m = SENTENCE.exec(text)) end = m.index + m[0].length;
  return end;
}

/**
 * Text that arrives in pieces (a model's answer), shown smoothly: the visible text catches up with what has arrived a
 * few characters a frame, faster when far behind, so bursts don't jump and a slow stream doesn't stall. Under reduced
 * motion it shows as it comes. Screen readers hear it through a hidden log, a sentence (or a few) at a time, never
 * character by character; whatever is left is read when the stream ends, and the log empties a while after (the
 * visible text stays readable as it is).
 */
export function StreamingText({ text, streaming = false, announce = true, announceDelay = 1500, className, ...rest }: StreamingTextProps) {
  // What was there at the first render shows at once (and the server renders it all): only what arrives after moves.
  const [shown, setShown] = useState(text.length);
  const target = useRef(text);
  const frame = useRef<number | null>(null);
  const prev = useRef(text);

  if (prev.current !== text) {
    // Not a continuation (edited, regenerated): start from what still matches.
    if (!text.startsWith(prev.current)) {
      let k = 0;
      while (k < text.length && k < prev.current.length && text[k] === prev.current[k]) k++;
      if (shown > k) setShown(k);
    }
    prev.current = text;
  }
  target.current = text;

  useEffect(() => {
    if (shown >= text.length) return;
    if (reducedMotion() || typeof requestAnimationFrame !== "function") {
      setShown(text.length);
      return;
    }
    const tick = () => {
      frame.current = null;
      setShown((s) => {
        const behind = target.current.length - s;
        if (behind <= 0) return s;
        // A few characters a frame; a big backlog is cleared within about a quarter second.
        return s + Math.max(2, Math.ceil(behind / 15));
      });
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [shown, text]);

  // ---- Reading it out: finished sentences, batched ----------------------------------------------------------------
  const [said, setSaid] = useState<string[]>([]);
  const spoken = useRef(text.length); // what was there at first is not read again (the page already has it)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!announce) return;
    if (spoken.current > text.length) spoken.current = 0; // started over
    const flush = (upTo: number) => {
      const part = text.slice(spoken.current, upTo).trim();
      spoken.current = upTo;
      if (part) setSaid((s) => [...s.slice(-20), part]);
    };
    if (!streaming) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (spoken.current < text.length) flush(text.length);
      // Read: cleared after a while, so reading the page later finds the text once (the visible one).
      const clear = setTimeout(() => setSaid([]), 5000);
      return () => clearTimeout(clear);
    }
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      const end = lastBoundary(target.current, spoken.current);
      if (end > spoken.current) {
        const part = target.current.slice(spoken.current, end).trim();
        spoken.current = end;
        if (part) setSaid((s) => [...s.slice(-20), part]);
      }
    }, announceDelay);
  }, [text, streaming, announce]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const visible = text.slice(0, Math.min(shown, text.length));
  return (
    <div {...rest} className={cx("streaming-text", className)} data-streaming={streaming ? "" : undefined}>
      <span>{visible}</span>
      {streaming && <span className="streaming-caret" aria-hidden />}
      {announce && (
        <div className="chat-sr" role="log" aria-live="polite">
          {said.map((s, i) => <p key={i}>{s}</p>)}
        </div>
      )}
    </div>
  );
}
