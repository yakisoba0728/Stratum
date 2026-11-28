import { useState } from "react";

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
