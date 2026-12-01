// Focus moves the library makes itself (a closing menu handing focus back, a dialog's close()) must not count as a
// keyboard visit: Tooltip reads `focusIsQuiet` so returned focus doesn't pop its bubble.
let quiet = false;

/** Runs `fn` (which may move focus, e.g. a native dialog's close()) without the Tooltip treating it as a keyboard visit. */
export function quietly(fn: () => void) {
  quiet = true;
  try {
    fn();
  } finally {
    quiet = false;
  }
}

type Target = HTMLElement | null | undefined;

/**
 * Focuses an element without the Tooltip treating it as a keyboard visit. A target that has left the document (its row
 * was deleted, its view re-rendered) can't take focus, and focus would quietly land on <body>: `fallback` gets it then.
 * True when one of them took focus.
 */
export function returnFocus(el: Target, fallback?: Target | (() => Target)): boolean {
  const take = (t: Target) => {
    if (!t?.isConnected) return false;
    quietly(() => t.focus({ preventScroll: true }));
    return t.ownerDocument.activeElement === t;
  };
  return take(el) || (fallback != null && take(typeof fallback === "function" ? fallback() : fallback));
}

export const focusIsQuiet = () => quiet;

/**
 * Focuses the first `[data-autofocus]` in `root` that can take focus, and tells whether one did. A marked control that
 * can't (inside a popover that is still closed, a hidden or collapsed section: a date picker's calendar marks its day
 * even while closed) is passed over rather than ending the search, so it never shadows one marked further on.
 */
export function focusMarked(root: HTMLElement, options?: FocusOptions): boolean {
  for (const el of root.querySelectorAll<HTMLElement>("[data-autofocus]")) {
    el.focus(options);
    if (el.ownerDocument.activeElement === el) return true;
  }
  return false;
}
