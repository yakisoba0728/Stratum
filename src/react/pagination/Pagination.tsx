import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useControllable } from "../internal/controllable.js";
import { pageItems } from "./items.js";
import { paginationMessages } from "./messages.js";

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

/**
 * What a link-mode item is rendered with: spread them all on an `<a>` or a router's Link. Every item has an `href`, a
 * disabled end too (the page it stands on, the first or the last) with `aria-disabled="true"` and a click that does
 * nothing, so a Link that requires `href`/`to` always gets one.
 */
export type PaginationLinkProps = ComponentProps<"a"> & { href: string };

export interface PaginationProps extends Omit<ComponentProps<"nav">, "onChange"> {
  /** Number of pages. */
  count: number;
  /** The current page, 1-based. */
  page?: number;
  defaultPage?: number;
  /**
   * Called with the page a click asks for. In link mode, giving it means you navigate yourself (hash or state routing):
   * an unmodified left click then doesn't follow the href. Ctrl/⌘/Shift/Alt and middle clicks still open the link the
   * browser's way (a new tab or window). Without it, a plain click follows the href (or a router Link's own handler).
   */
  onPageChange?: (page: number) => void;
  /** Pages shown on each side of the current one. */
  siblings?: number;
  /** Pages always shown at each end. */
  boundaries?: number;
  previousLabel?: string;
  nextLabel?: string;
  /** Accessible name of a page button; by default its number (the nav's label gives the context). */
  pageLabel?: (page: number) => string;
  /** Link mode: each page (and arrow) is a link to this URL instead of a button. */
  getHref?: (page: number) => string;
  /**
   * Link mode: renders an item yourself, e.g. `({ href, ...props }) => <Link to={href} {...props} />` for a router
   * (default: `<a {...props} />`). `href` is always there: a disabled end links to the current page with
   * `aria-disabled="true"`, and its click (and middle click) is prevented, so spread `onClick`/`onAuxClick`.
   */
  renderItem?: (props: PaginationLinkProps, page: number) => ReactNode;
}

/**
 * Page numbers between previous/next, with ellipses for long ranges. On a phone it narrows to "3 / 12" between the
 * arrows. The arrows stay focusable at the ends (aria-disabled), so holding a key never drops focus. With `getHref` the
 * items are links: a plain click calls `onPageChange` and, when there is one, stays on the page (the app navigates);
 * modified and middle clicks are left to the browser. A disabled end is a link too (to the page it stands on, with
 * `aria-disabled`) whose clicks go nowhere.
 */
export function Pagination(props: PaginationProps) {
  const m = useMessages(paginationMessages);
  const {
    count, page: pageProp, defaultPage = 1, onPageChange, siblings = 1, boundaries = 1,
    previousLabel = m.prev, nextLabel = m.next, pageLabel, getHref, renderItem = (props) => <a {...props} />,
    className, "aria-label": ariaLabel = m.label, ...rest
  } = props;
  const [raw, setPage] = useControllable(pageProp, defaultPage, onPageChange);
  const page = Math.min(Math.max(1, raw), Math.max(1, count));
  const go = (p: number) => (e: MouseEvent) => {
    const off = p < 1 || p > count;
    // A link opened in a new tab or window (the current page's too) is the browser's; a disabled end goes nowhere.
    if (getHref && !off && (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
    if (off || p === page) return e.preventDefault();
    // onPageChange given: the app moves to the page itself, so following the href too would navigate twice (a hash
    // router would see the href rewrite location.hash under it).
    if (getHref && onPageChange) e.preventDefault();
    setPage(p);
  };
  const item = (p: number, props: { className: string; children: ReactNode; "aria-label"?: string; "aria-current"?: "page"; "aria-disabled"?: true }) => {
    if (!getHref) return <button type="button" {...props} onClick={go(p)} />;
    // A disabled end still has an href (the page it stands on: a router Link needs one), aria-disabled, and clicks that
    // go nowhere: a plain or modified click is prevented in go(), a middle click here.
    const off = p < 1 || p > count;
    const here = Math.min(Math.max(1, p), Math.max(1, count));
    const aux = off ? { onAuxClick: (e: MouseEvent) => e.preventDefault() } : {};
    return renderItem({ ...props, href: getHref(here), ...aux, onClick: go(p) }, p);
  };
  const arrow = (to: number, label: string, d: string, kind: string) => (
    <li>{item(to, { className: cx("pagination-item", kind), "aria-label": label, "aria-disabled": to < 1 || to > count || undefined, children: <Arrow d={d} /> })}</li>
  );
  return (
    <nav className={cx("pagination", className)} aria-label={ariaLabel} {...rest}>
      <ul className="pagination-list">
        {arrow(page - 1, previousLabel, "m15 18-6-6 6-6", "pagination-prev")}
        {pageItems(page, count, siblings, boundaries).map((p) =>
          typeof p === "number" ? (
            // Keyed by page number: the focused item stays the same element when the window slides.
            <li key={p} className="pagination-page">
              {item(p, { className: "pagination-item", "aria-label": pageLabel?.(p), "aria-current": p === page ? "page" : undefined, children: p })}
            </li>
          ) : (
            <li key={p} className="pagination-ellipsis" aria-hidden>…</li>
          ),
        )}
        <li className="pagination-status">{count < 1 ? 0 : page} / {count}</li>
        {arrow(page + 1, nextLabel, "m9 18 6-6-6-6", "pagination-next")}
      </ul>
    </nav>
  );
}
