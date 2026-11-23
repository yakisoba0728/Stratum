// Pure helper (no React, no DOM): callable from a server component.

export type PageItem = number | "start-ellipsis" | "end-ellipsis";

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/**
 * The page numbers to show, with ellipses. Once there are more pages than fit, the list is always
 * 2·boundaries + 2·siblings + 3 long, so the controls around it never shift as the page changes.
 */
export function pageItems(page: number, count: number, siblings = 1, boundaries = 1): PageItem[] {
  if (count < 1) return [];
  const p = Math.min(Math.max(1, page), count);
  if (count <= 2 * boundaries + 2 * siblings + 3) return range(1, count);
  // The sibling window, slid away from the ends so it always holds 2·siblings + 1 pages.
  const lo = Math.max(Math.min(p - siblings, count - boundaries - 2 * siblings - 1), boundaries + 2);
  const hi = Math.min(Math.max(p + siblings, boundaries + 2 * siblings + 2), count - boundaries - 1);
  return [
    ...range(1, boundaries),
    // A gap of one page shows that page instead of an ellipsis.
    lo > boundaries + 2 ? "start-ellipsis" : boundaries + 1,
    ...range(lo, hi),
    hi < count - boundaries - 1 ? "end-ellipsis" : count - boundaries,
    ...range(count - boundaries + 1, count),
  ];
}
