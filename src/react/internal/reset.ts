import { useEffect, useRef, type RefObject } from "react";

/** The form an element belongs to: its own `form` (so a `form="…"` attribute counts) or the nearest <form> around it. */
const formOf = (el: Element | null): HTMLFormElement | null => {
  if (!el) return null;
  const own = (el as Element & { form?: unknown }).form;
  return own instanceof HTMLFormElement ? own : el.closest("form");
};

/**
 * Runs `onReset` after a native reset of the form that owns `ref`'s element, for the state the browser can't put back
 * itself: a value kept in React, a list, a counter. The `reset` event fires before the browser restores the controls'
 * defaults, so `onReset` runs a task later, once they are restored; a reset a listener prevented doesn't call it.
 *
 * What the browser restores: an uncontrolled input goes back to its `defaultValue`; a controlled one goes back to its
 * current value (React keeps the value attribute equal to it), so it looks unchanged; a controlled checkbox or radio goes
 * back to its checked state at mount, out of step with React. `onReset` typically sets the component's value back to the
 * one it mounted with (calling `onValueChange` when it is controlled), or re-reads what the browser restored.
 *
 * `ref` may point at a form-associated element (an <input>, a <fieldset>) or at any element inside the form. The latest
 * `onReset` is always the one called; the listener follows the element into another form.
 */
export function useFormReset(ref: RefObject<Element | null>, onReset: () => void) {
  const latest = useRef(onReset);
  latest.current = onReset;
  useEffect(() => {
    const form = formOf(ref.current);
    if (!form) return;
    const reset = (e: Event) => setTimeout(() => !e.defaultPrevented && latest.current());
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  });
}
