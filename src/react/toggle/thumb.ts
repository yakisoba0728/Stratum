import { reducedMotion } from "../internal/motion.js";

/**
 * Puts a single-mode ToggleGroup's pressed background (its ::before) over `item`: SegmentedControl's way, the item's
 * box measured into custom properties that the pseudo-element's translate and size read, so CSS eases it there. Boxes
 * are offsets from the group (physical: offsetLeft is the left edge in RTL too), so it works in both directions and
 * both orientations.
 *
 * Without an item it fades out where it is (data-empty), and comes back in place (fading in) rather than gliding from
 * the stale spot. The first placement and `instant` ones (a resize) change nothing visibly over time.
 */
export function placeThumb(group: HTMLElement, item: HTMLElement | null, instant: boolean) {
  const first = !group.hasAttribute("data-thumb");
  const fromEmpty = group.hasAttribute("data-empty");
  group.toggleAttribute("data-empty", !item);
  // From now on the background is the group's to draw; until then (server HTML) the pressed item paints its own.
  group.setAttribute("data-thumb", "");
  if (!item) return;
  const set = () => {
    group.style.setProperty("--toggle-x", `${item.offsetLeft}px`);
    group.style.setProperty("--toggle-y", `${item.offsetTop}px`);
    group.style.setProperty("--toggle-w", `${item.offsetWidth}px`);
    group.style.setProperty("--toggle-h", `${item.offsetHeight}px`);
  };
  if (!first && !instant && !fromEmpty && !reducedMotion()) return set();
  // "all": no transition at all; "place": the box jumps, the fade still runs. transition-property, not duration: the
  // global reduced-motion rule forces durations with !important.
  group.setAttribute("data-jump", first || instant ? "all" : "place");
  set();
  void getComputedStyle(group, "::before").translate; // flush the jump before transitions come back
  group.removeAttribute("data-jump");
}

/** Re-places the background at once if `item` moved or changed size since it was placed (an item added or removed
 *  before it, a label that changed, a resize). A glide in flight already targets the right box and is left alone. */
export function syncThumb(group: HTMLElement, item: HTMLElement | null) {
  if (!group.hasAttribute("data-thumb")) return;
  if (!item) return void (group.hasAttribute("data-empty") || placeThumb(group, null, true));
  const s = group.style;
  const same = !group.hasAttribute("data-empty")
    && s.getPropertyValue("--toggle-x") === `${item.offsetLeft}px` && s.getPropertyValue("--toggle-y") === `${item.offsetTop}px`
    && s.getPropertyValue("--toggle-w") === `${item.offsetWidth}px` && s.getPropertyValue("--toggle-h") === `${item.offsetHeight}px`;
  if (!same) placeThumb(group, item, true);
}
