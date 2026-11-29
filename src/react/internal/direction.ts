// Writing direction, read where it matters (keys, pointer geometry, placement) from the element's computed `direction`,
// so a `dir` attribute anywhere above it, or CSS `direction`, both count. CSS mirrors itself with logical properties and
// `:dir(rtl)`; this is for the JS that works in screen coordinates.

/** Whether `el` is laid out right to left. False without an element (or outside a browser). */
export function isRtl(el: Element | null | undefined): boolean {
  return !!el && typeof getComputedStyle === "function" && getComputedStyle(el).direction === "rtl";
}

/**
 * ArrowLeft/ArrowRight as a step along the inline axis of `el`: +1 toward the end (right in LTR, left in RTL), -1
 * toward the start, 0 for any other key. Components that move "forward" with ArrowRight use this so it mirrors in RTL.
 */
export function inlineStep(key: string, el: Element | null | undefined): -1 | 0 | 1 {
  const s = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  return s === 0 ? 0 : isRtl(el) ? (-s as -1 | 1) : s;
}
