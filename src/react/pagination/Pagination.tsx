import type { ComponentProps, MouseEvent } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";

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

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export interface PaginationProps extends Omit<ComponentProps<"nav">, "onChange"> {
  /** Number of pages. */
  count: number;
  /** The current page, 1-based. */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Pages shown on each side of the current one. */
  siblings?: number;
  /** Pages always shown at each end. */
  boundaries?: number;
  previousLabel?: string;
  nextLabel?: string;
  /** Accessible name of a page button; by default its number (the nav's label gives the context). */
  pageLabel?: (page: number) => string;
}

/**
 * Page numbers between previous/next, with ellipses for long ranges. On a phone it narrows to "3 / 12" between the
 * arrows. The arrows stay focusable at the ends (aria-disabled), so holding a key never drops focus.
 */
export function Pagination({
  count, page: pageProp, defaultPage = 1, onPageChange, siblings = 1, boundaries = 1,
  previousLabel = "이전 페이지", nextLabel = "다음 페이지", pageLabel,
  className, "aria-label": ariaLabel = "페이지 이동", ...rest
}: PaginationProps) {
  const [raw, setPage] = useControllable(pageProp, defaultPage, onPageChange);
  const page = Math.min(Math.max(1, raw), Math.max(1, count));
  const go = (p: number) => (e: MouseEvent) => {
    if (p < 1 || p > count || p === page) return e.preventDefault();
    setPage(p);
  };
  const arrow = (to: number, label: string, d: string, kind: string) => (
    <li>
      <button type="button" className={cx("pagination-item", kind)} aria-label={label} aria-disabled={to < 1 || to > count || undefined} onClick={go(to)}>
        <Arrow d={d} />
      </button>
    </li>
  );
  return (
    <nav className={cx("pagination", className)} aria-label={ariaLabel} {...rest}>
      <ul className="pagination-list">
        {arrow(page - 1, previousLabel, "m15 18-6-6 6-6", "pagination-prev")}
        {pageItems(page, count, siblings, boundaries).map((item) =>
          typeof item === "number" ? (
            // Keyed by page number: the focused button stays the same element when the window slides.
            <li key={item} className="pagination-page">
              <button type="button" className="pagination-item" aria-label={pageLabel?.(item)} aria-current={item === page ? "page" : undefined} onClick={go(item)}>
                {item}
              </button>
            </li>
          ) : (
            <li key={item} className="pagination-ellipsis" aria-hidden>…</li>
          ),
        )}
        <li className="pagination-status">{count < 1 ? 0 : page} / {count}</li>
        {arrow(page + 1, nextLabel, "m9 18 6-6-6-6", "pagination-next")}
      </ul>
    </nav>
  );
}
