import { useState } from "react";

/** Controlled when `value` is defined, otherwise keeps its own state; `onChange` fires either way. */
export function useControllable<T>(value: T | undefined, initial: T, onChange?: (v: T) => void): [T, (v: T) => void] {
  const [inner, setInner] = useState(initial);
  const controlled = value !== undefined;
  return [controlled ? value : inner, (v: T) => { if (!controlled) setInner(v); onChange?.(v); }];
}
