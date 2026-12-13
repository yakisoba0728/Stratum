import { useEffect, useRef, type ReactNode } from "react";

/** A message waits this long before it is written into the region (so the same message twice is read twice), and is
 *  cleared after a while so a screen reader's review of the page doesn't find a stale one (as CopyButton). */
const SPEAK_MS = 100, KEEP_MS = 5000;

/**
 * A polite live region of the component's own (in the page from the first render, so its first message is read) and a
 * function that says something in it. `every` (ms) holds messages back so at most one is read per that long: the last
 * one asked for in the meantime is said when the time is up (a stream of new rows becomes one "37 new lines").
 * Internal: MessageList, LogViewer, ActivityFeed and StreamingText announce through it.
 */
export function useAnnouncer(className: string, every = 0): [ReactNode, (text: string) => void] {
  const region = useRef<HTMLSpanElement>(null);
  const timers = useRef<{ speak?: number; clear?: number; hold?: number; last: number; queued: string | null }>({ last: -Infinity, queued: null });
  useEffect(() => () => {
    const t = timers.current;
    clearTimeout(t.speak);
    clearTimeout(t.clear);
    clearTimeout(t.hold);
  }, []);
  const speak = (text: string) => {
    const t = timers.current, el = region.current;
    if (!el) return;
    t.last = Date.now();
    clearTimeout(t.speak);
    clearTimeout(t.clear);
    el.textContent = "";
    t.speak = window.setTimeout(() => {
      el.textContent = text;
      t.clear = window.setTimeout(() => void (el.textContent = ""), KEEP_MS);
    }, SPEAK_MS);
  };
  const announce = (text: string) => {
    if (!text) return;
    const t = timers.current;
    const wait = t.last + every - Date.now();
    if (every <= 0 || wait <= 0) return speak(text);
    t.queued = text;
    if (t.hold !== undefined) return;
    t.hold = window.setTimeout(() => {
      t.hold = undefined;
      const q = t.queued;
      t.queued = null;
      if (q) speak(q);
    }, wait);
  };
  return [<span ref={region} className={className} role="status" aria-live="polite" aria-atomic="true" />, announce];
}
