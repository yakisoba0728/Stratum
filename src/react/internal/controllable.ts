import { useRef, useState } from "react";

/**
 * Controlled when `value` is defined, otherwise keeps its own state; `onChange` fires either way. While controlled the
 * own state follows `value`, so a component that turns uncontrolled keeps the last value instead of jumping back to
 * `initial`.
 */
export function useControllable<T>(value: T | undefined, initial: T, onChange?: (v: T) => void): [T, (v: T) => void] {
  const [inner, setInner] = useState(initial);
  const controlled = value !== undefined;
  // Adjusted during render (React re-runs this component before committing): no effect, no extra paint.
  if (controlled && !Object.is(inner, value)) setInner(() => value);
  return [controlled ? value : inner, (v: T) => { if (!controlled) setInner(() => v); onChange?.(v); }];
}

/**
 * `useControllable` for an open state that reports only real changes, once each. A request equal to the current state is
 * dropped, and the state it asks for counts at once: a key and the blur it causes can both ask before React renders
 * (Firefox's Tab), and that is one change. A request a controlled parent refused counts again from the next task, so the
 * user's next try is reported anew even when the parent never re-renders.
 */
export function useOpenState(value: boolean | undefined, initial: boolean, onChange?: (v: boolean) => void): [boolean, (v: boolean) => void] {
  const [open, set] = useControllable(value, initial, onChange);
  const rendered = useRef(open);
  const now = useRef(open);
  rendered.current = now.current = open;
  return [open, (v: boolean) => {
    if (v === now.current) return;
    now.current = v;
    setTimeout(() => void (now.current = rendered.current));
    set(v);
  }];
}
