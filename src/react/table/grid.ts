// DOM helpers for DataTable's cell navigation (keyboardNavigation="cell"): which widgets a cell holds, where its Tab
// stop is, and how to bring a cell into view clear of the pinned columns, the sticky header and a SelectionBar.
import { reducedMotion } from "../internal/motion.js";

export const CELL = ".data-table-cell";
const FOCUSABLE = "a[href], button, input:not([type=hidden]), select, textarea, [contenteditable]:not([contenteditable=false]), [tabindex], summary, audio[controls], video[controls], iframe";
/** Focusable things inside cells: cell navigation takes them out of the Tab order (the grid is one Tab stop). */
export const WIDGETS = `${CELL} :is(${FOCUSABLE})`;
const SIMPLE_INPUT = /^(checkbox|radio|button|submit|reset|image)$/;
const SIMPLE_ROLE = /^(button|link|checkbox|radio|switch|menuitemcheckbox|menuitemradio|menuitem)$/;

/**
 * The cell's own widgets, in order. The table's built-in controls (the sort button, the selection checkbox) don't count:
 * those cells are operated from the cell itself (Enter/Space sorts, Space selects).
 */
export function widgetsOf(cell: Element): HTMLElement[] {
  return [...cell.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.closest(".data-table-sort, .data-table-check, [inert]") && !(el as HTMLButtonElement).disabled && !aside(el, cell),
  );
}

/**
 * Inside the cell but not one of its widgets: a popup a widget opens beside itself (a Menu's or a Select's list on a
 * popover, open or not), or something hidden (a Select's aria-hidden form input). Its keys are its own, and it doesn't
 * make a cell with one button hold "more than one widget".
 */
export function aside(el: Element, cell: Element) {
  const out = el.closest("[popover], [hidden], [aria-hidden=true]");
  return !!out && out !== cell && cell.contains(out);
}

/** A widget that doesn't use arrow keys or typing (a button, a link, a checkbox): arrow keys can still move between cells from it. */
function simple(el: Element) {
  const role = el.getAttribute("role");
  if (role) return SIMPLE_ROLE.test(role);
  return el.tagName === "A" || el.tagName === "BUTTON" || (el.tagName === "INPUT" && SIMPLE_INPUT.test((el as HTMLInputElement).type));
}

/** A cell holding exactly one simple widget lends its focus to it (APG: focus goes straight to the widget). */
export function proxyOf(cell: Element): HTMLElement | null {
  const w = widgetsOf(cell);
  return w.length === 1 && simple(w[0]) ? w[0] : null;
}

export const stopOf = (cell: HTMLElement) => proxyOf(cell) ?? cell;

export const isRtl = (el: Element | null | undefined) => !!el && getComputedStyle(el).direction === "rtl";

/**
 * Scrolls `cell` into view: sideways at once, clear of the pinned cells of its row (on the leading side, either
 * direction), then its row up or down (CSS scroll padding keeps it clear of the sticky header and an open SelectionBar;
 * the page scrolls too when the table doesn't). Pinned cells and header cells only ever need the other axis.
 */
export function reveal(scroller: HTMLElement | null, cell: HTMLElement, inBody: boolean) {
  if (!scroller) return;
  const row = cell.parentElement!;
  if (!cell.classList.contains("data-table-sticky") && scroller.scrollWidth > scroller.clientWidth + 1) {
    const rtl = isRtl(scroller), b = scroller.getBoundingClientRect(), r = cell.getBoundingClientRect();
    let lo = b.left + scroller.clientLeft, hi = lo + scroller.clientWidth;
    for (const pin of row.querySelectorAll<HTMLElement>(":scope > .data-table-sticky")) {
      const p = pin.getBoundingClientRect();
      if (rtl) hi = Math.min(hi, p.left);
      else lo = Math.max(lo, p.right);
    }
    // Too wide to fit: line its leading edge up.
    const dx = rtl
      ? r.right > hi ? r.right - hi : r.left < lo ? Math.max(r.left - lo, r.right - hi) : 0
      : r.left < lo ? r.left - lo : r.right > hi ? Math.min(r.right - hi, r.left - lo) : 0;
    if (Math.abs(dx) >= 1) scroller.scrollBy({ left: dx });
  }
  // The row spans the whole grid, so "nearest" leaves the sideways scroll alone.
  if (inBody) row.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
}

/** Rows that fit in the part of the scroller the window shows, under the header and above an open SelectionBar. */
export function pageSize(scroller: HTMLElement | null, head: HTMLElement | null, row: HTMLElement | null | undefined) {
  const h = row?.getBoundingClientRect().height ?? 0;
  if (!scroller || !(h > 0)) return 1;
  const top0 = scroller.getBoundingClientRect().top + scroller.clientTop;
  const pad = parseFloat(getComputedStyle(scroller).scrollPaddingBottom) || 0;
  const top = Math.max(top0 + (head?.getBoundingClientRect().height ?? 0), 0);
  const bottom = Math.min(top0 + scroller.clientHeight - pad, window.innerHeight);
  return Math.max(1, Math.floor((bottom - top) / h));
}
