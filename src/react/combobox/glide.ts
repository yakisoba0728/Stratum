/**
 * Moves a list's one highlight onto `item` (or hides it): it appears in place the first time, then glides between rows
 * (the CSS transitions translate and height). `root` is the positioned element the highlight lives in; the offset is
 * summed up the offsetParent chain, so groups and an entrance scale don't throw it off.
 */
export function glide(hl: HTMLElement | null, item: HTMLElement | null, root: HTMLElement | null) {
  if (!hl || !root) return;
  if (!item) return hl.removeAttribute("data-on");
  let y = 0;
  for (let el: HTMLElement | null = item; el && el !== root; el = el.offsetParent as HTMLElement | null) y += el.offsetTop;
  const first = !hl.hasAttribute("data-on");
  hl.toggleAttribute("data-jump", first);
  hl.style.translate = `0 ${y}px`;
  hl.style.height = `${item.offsetHeight}px`;
  hl.setAttribute("data-on", "");
  if (first) requestAnimationFrame(() => hl.removeAttribute("data-jump"));
}
