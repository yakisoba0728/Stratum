import { useCallback, useEffect, useRef, useState } from "react";

export interface UseLogBufferOptions<T> {
  /** Lines kept; the oldest go first past it. Default 100,000. */
  limit?: number;
  /** Lines to start with. */
  initial?: readonly T[];
}

export interface LogBuffer<T> {
  /** The lines, oldest first (a new array after each flush). */
  lines: readonly T[];
  /** Adds lines; they show at the next animation frame, all that came in meanwhile at once. */
  append: (...lines: T[]) => void;
  /** Empties the buffer (and drops lines waiting for the next frame). */
  clear: () => void;
  /** How many lines were dropped from the start to stay under `limit`, in all. */
  dropped: number;
}

/**
 * Lines that stream in (a socket, a build, `tail -f`), batched: `append` may be called thousands of times a second;
 * the lines are kept until the next animation frame and added in one render, and only the last `limit` are kept. Hand
 * `lines` to LogViewer.
 */
export function useLogBuffer<T = string>({ limit = 100_000, initial }: UseLogBufferOptions<T> = {}): LogBuffer<T> {
  const [state, setState] = useState<{ lines: readonly T[]; dropped: number }>(() => ({ lines: (initial ?? []).slice(-limit), dropped: 0 }));
  const queue = useRef<T[]>([]);
  const frame = useRef<number | null>(null);
  const lim = useRef(limit);
  lim.current = limit;

  const flush = useCallback(() => {
    frame.current = null;
    const add = queue.current;
    if (!add.length) return;
    queue.current = [];
    setState(({ lines, dropped }) => {
      const all = lines.length + add.length, over = Math.max(0, all - lim.current);
      const next = over >= lines.length ? add.slice(over - lines.length) : [...lines.slice(over), ...add];
      return { lines: next, dropped: dropped + over };
    });
  }, []);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  const append = useCallback((...lines: T[]) => {
    if (!lines.length) return;
    for (const l of lines) queue.current.push(l);
    frame.current ??= requestAnimationFrame(flush);
  }, [flush]);
  const clear = useCallback(() => {
    queue.current = [];
    setState({ lines: [], dropped: 0 });
  }, []);
  return { lines: state.lines, dropped: state.dropped, append, clear };
}
