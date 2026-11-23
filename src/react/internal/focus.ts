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

/** Focuses an element without the Tooltip treating it as a keyboard visit. */
export function returnFocus(el: HTMLElement | null | undefined) {
  if (el) quietly(() => el.focus({ preventScroll: true }));
}

export const focusIsQuiet = () => quiet;
