// Text inputs whose text and value differ (a date typed as "2026.11.23", a time as "930" for "09:30", a colour without
// its "#"): three helpers shared by DatePicker, DateRangePicker, TimePicker, DateTimePicker and ColorField.
import { useLayoutEffect, useRef } from "react";

/** Keeps validity on the input and, after a pick, tells form listeners (Field, SaveBar) the value changed. */
export function useValidity(input: { current: HTMLInputElement | null }, message: string, announce: { current: boolean }) {
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.setCustomValidity(message);
    if (announce.current) {
      announce.current = false;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
}

/**
 * Typing, handled on the input itself rather than in React's onChange (which runs at the root, after the Field's own
 * listener): on real input the browser runs microtasks between listeners, so the Field may re-render before onChange,
 * and a controlled input re-rendered with the old text there loses the keystroke. Here the text and validity go first.
 */
export function useTyping(input: { current: HTMLInputElement | null }, onType: (text: string, el: HTMLInputElement) => void) {
  const latest = useRef(onType);
  latest.current = onType;
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    const on = () => latest.current(el.value, el);
    el.addEventListener("input", on);
    return () => el.removeEventListener("input", on);
  }, [input]);
}

/**
 * A controlled parent may refuse a typed or picked value (its `value` stays). The text then goes back to the value, so
 * the input never shows (or submits) one the parent didn't take. The returned `offer` notes each one.
 */
export function useRefusal<T>(value: T, same: (a: T, b: T) => boolean, revert: () => void, announce: { current: boolean }) {
  const offered = useRef<{ value: T } | null>(null);
  useLayoutEffect(() => {
    const o = offered.current;
    offered.current = null;
    if (!o || same(o.value, value)) return;
    announce.current = false;
    revert();
  });
  return (v: T) => void (offered.current = { value: v });
}
