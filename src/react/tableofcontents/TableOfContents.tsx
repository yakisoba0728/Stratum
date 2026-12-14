import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { cx } from "../internal/cx.js";
import { reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { tableOfContentsMessages } from "./messages.js";

/** One entry of the contents: the heading's element id, its text and its level (2 for an h2). */
export interface TocItem {
  id: string;
  label: ReactNode;
  /** Heading level (2 for an h2): deeper levels indent under the shallowest one listed. Default 2. */
  level?: number;
}

/** An element, a ref to one, or a function that finds one (called in the browser only). */
export type TocTarget = Element | null | RefObject<Element | null> | (() => Element | null);

export interface TableOfContentsProps extends Omit<ComponentProps<"nav">, "children" | "title"> {
  /** The headings to list. Without them, the component collects them from the page with `selector`. */
  items?: TocItem[];
  /** Which elements to collect when `items` isn't given (default "h2, h3"). A heading without an id gets one from its
   * text. */
  selector?: string;
  /** Where to collect them from (default the whole document, this list's own title excepted). */
  root?: TocTarget;
  /** The element that scrolls the headings: the current entry follows its scrolling and a click scrolls it. Default:
   * the nearest scrolling ancestor of the first heading, else the window. */
  scrollContainer?: TocTarget;
  /** Room in px above a heading once it is scrolled to, and where the scrolling area's top is read from (a sticky
   * header's height). Default 0. */
  offset?: number;
  /** A visible title above the list, which also names the navigation. */
  title?: ReactNode;
  /** Called when the current entry changes (null: none, before the first heading). */
  onActiveChange?: (id: string | null) => void;
  /** A click also puts `#id` in the address (replacing the current entry, so Back doesn't walk the headings). Off by
   * default: a hash router owns the hash. */
  updateHash?: boolean;
}

const resolve = (t: TocTarget | undefined): Element | null =>
  t == null ? null : typeof t === "function" ? t() : t instanceof Element ? t : t.current;

/** An id from a heading's text: letters and digits of any script, joined by hyphens ("Get started" → "get-started"). */
function slug(text: string) {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "section";
}

/** The closest ancestor that scrolls vertically, or null for the window. */
function scrollerOf(el: Element | null): HTMLElement | null {
  for (let p = el?.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll" || o === "overlay") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/** How far down a heading counts as reached, past the scrolling area's top and `offset`. */
const SLACK = 8;
/** How long scrolling must pause before a scroll started by a click counts as finished (where `scrollend` is missing). */
const SETTLE = 150;

/**
 * A page's table of contents (as Mantine's TableOfContents and Ant Design's Anchor): a `<nav>` of in-page links to the
 * headings it is given or collects. The entry being read is marked (`aria-current="location"`) as the page scrolls —
 * the last heading that has reached the top of the scrolling area (any scrolling element, or the window) — and a line
 * glides beside the list to it. A click scrolls smoothly to the heading (at once with reduced motion), focuses it, and
 * keeps that entry current until the reader scrolls again.
 */
export function TableOfContents(props: TableOfContentsProps) {
  const m = useMessages(tableOfContentsMessages);
  const {
    items: given, selector = "h2, h3", root, scrollContainer, offset = 0, title, onActiveChange, updateHash = false,
    className, style, "aria-label": ariaLabel, ref, ...rest
  } = props;
  const [found, setFound] = useState<TocItem[]>([]);
  const items = given ?? found;
  const [active, setActive] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const setNav = useMergedRefs(nav, ref);
  const titleId = useId();
  /** A click's target, kept current while its scroll runs ("moving") and after, until the reader scrolls ("held"). */
  const lock = useRef<{ id: string; phase: "moving" | "held"; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const latest = useRef({ items, offset, onActiveChange, scrollContainer, active });
  latest.current = { items, offset, onActiveChange, scrollContainer, active };

  // Collect the headings (when not given) on mount and whenever the content under the root changes.
  useEffect(() => {
    if (given) return;
    const base = resolve(root) ?? document.body;
    const read = () => {
      const taken = new Set<string>();
      const next: TocItem[] = [];
      for (const h of base.querySelectorAll<HTMLElement>(selector)) {
        if (nav.current?.contains(h)) continue;
        const text = h.textContent?.trim() ?? "";
        if (!h.id) {
          let id = slug(text), n = 1;
          while (taken.has(id) || (document.getElementById(id) && document.getElementById(id) !== h)) id = `${slug(text)}-${++n}`;
          h.id = id;
        }
        taken.add(h.id);
        const level = /^H[1-6]$/.test(h.tagName) ? Number(h.tagName[1]) : Number(h.getAttribute("aria-level")) || 2;
        next.push({ id: h.id, label: text, level });
      }
      setFound((prev) => (prev.length === next.length && prev.every((p, i) => p.id === next[i]!.id && p.label === next[i]!.label && p.level === next[i]!.level) ? prev : next));
    };
    read();
    let frame = 0;
    const mo = new MutationObserver(() => void (frame ||= requestAnimationFrame(() => { frame = 0; read(); })));
    mo.observe(base, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [given, root, selector]);

  const ids = items.map((i) => i.id).join("\u0000");
  // Scrollspy: the current entry is the last heading whose top has reached the top of the scrolling area (plus
  // `offset`); at the very bottom of the area, the last heading. Before the first heading: none.
  useEffect(() => {
    if (!items.length) return;
    const headings = () => latest.current.items.map((i) => document.getElementById(i.id));
    const scroller = () => {
      const own = resolve(latest.current.scrollContainer);
      return own instanceof HTMLElement ? own : scrollerOf(headings().find(Boolean) ?? null);
    };
    let box = scroller();
    const set = (id: string | null) => {
      if (id === latest.current.active) return;
      latest.current.active = id;
      setActive(id);
      latest.current.onActiveChange?.(id);
    };
    const update = () => {
      frame = 0;
      if (lock.current) return;
      const top = (box ? box.getBoundingClientRect().top : 0) + latest.current.offset + SLACK;
      const els = headings();
      let current: string | null = null;
      els.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= top) current = latest.current.items[i]!.id;
      });
      const [y, view, full] = box ? [box.scrollTop, box.clientHeight, box.scrollHeight] : [scrollY, innerHeight, document.documentElement.scrollHeight];
      if (y > 0 && y + view >= full - 2) {
        const last = [...els].reverse().findIndex(Boolean);
        if (last >= 0) current = latest.current.items[els.length - 1 - last]!.id;
      }
      set(current);
    };
    let frame = 0;
    const onScroll = () => {
      const l = lock.current;
      if (l?.phase === "moving") {
        clearTimeout(l.timer);
        l.timer = setTimeout(() => void (l.phase = "held"), SETTLE);
        return;
      }
      // The reader scrolls again after a click: the spy takes over.
      if (l) lock.current = null;
      frame ||= requestAnimationFrame(update);
    };
    const onEnd = () => {
      const l = lock.current;
      if (l?.phase === "moving") {
        clearTimeout(l.timer);
        l.phase = "held";
      }
    };
    const onResize = () => {
      box = scroller();
      frame ||= requestAnimationFrame(update);
    };
    const target: HTMLElement | Window = box ?? window;
    update();
    target.addEventListener("scroll", onScroll, { passive: true });
    target.addEventListener("scrollend", onEnd);
    addEventListener("resize", onResize);
    return () => {
      target.removeEventListener("scroll", onScroll);
      target.removeEventListener("scrollend", onEnd);
      removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
    };
  }, [ids, scrollContainer]);
  useEffect(() => () => clearTimeout(lock.current?.timer), []);

  // The line glides to the current entry (it appears in place the first time, and after being hidden); a long list
  // scrolls itself to keep the entry in view.
  useLayoutEffect(() => {
    const n = nav.current, ul = list.current;
    if (!n || !ul) return;
    const link = active === null ? null : [...ul.querySelectorAll<HTMLElement>(".toc-link")].find((a) => a.dataset.id === active);
    if (!link) return void ul.setAttribute("data-empty", "");
    const jump = ul.hasAttribute("data-empty");
    ul.toggleAttribute("data-jump", jump);
    ul.style.setProperty("--toc-y", `${link.offsetTop}px`);
    ul.style.setProperty("--toc-h", `${link.offsetHeight}px`);
    ul.removeAttribute("data-empty");
    if (jump) {
      void getComputedStyle(ul).translate;
      requestAnimationFrame(() => ul.removeAttribute("data-jump"));
    }
    // A list taller than its box (a sticky sidebar) scrolls itself to keep the entry in view.
    if (n.scrollHeight > n.clientHeight) {
      const box = n.getBoundingClientRect(), r = link.getBoundingClientRect();
      if (r.top < box.top) n.scrollTop -= box.top - r.top + 8;
      else if (r.bottom > box.bottom) n.scrollTop += r.bottom - box.bottom + 8;
    }
  }, [active, items]);

  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    // A new tab, a new window, a download: the browser's.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const own = resolve(scrollContainer);
    const box = own instanceof HTMLElement ? own : scrollerOf(el);
    const behavior: ScrollBehavior = reducedMotion() ? "auto" : "smooth";
    const delta = el.getBoundingClientRect().top - (box ? box.getBoundingClientRect().top : 0) - offset;
    clearTimeout(lock.current?.timer);
    const l: NonNullable<typeof lock.current> = { id, phase: "moving" };
    l.timer = setTimeout(() => void (l.phase = "held"), SETTLE);
    lock.current = l;
    if (box) box.scrollTo({ top: box.scrollTop + delta, behavior });
    else window.scrollTo({ top: scrollY + delta, behavior });
    if (latest.current.active !== id) {
      latest.current.active = id;
      setActive(id);
      onActiveChange?.(id);
    }
    // The reader's place moves there too: the next Tab goes on from the heading.
    if (!el.matches("a[href], button, input, select, textarea, [tabindex]")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
    if (updateHash) history.replaceState(history.state, "", `#${id}`);
  };

  const base = Math.min(...items.map((i) => i.level ?? 2));
  return (
    <nav
      {...rest}
      ref={setNav}
      aria-label={title != null ? undefined : (ariaLabel ?? m.label)}
      aria-labelledby={title != null ? (rest["aria-labelledby"] ?? titleId) : rest["aria-labelledby"]}
      className={cx("toc", className)}
      style={style}
      hidden={!items.length || undefined}
    >
      {title != null && <p id={titleId} className="toc-title">{title}</p>}
      <ul ref={list} className="toc-list" data-empty="">
        {items.map((it) => (
          <li key={it.id} className="toc-item">
            <a
              href={`#${it.id}`}
              data-id={it.id}
              className="toc-link"
              aria-current={it.id === active ? "location" : undefined}
              style={{ "--toc-depth": Math.max(0, (it.level ?? 2) - base) } as CSSProperties}
              onClick={(e) => go(e, it.id)}
            >
              {it.label}
            </a>
          </li>
        ))}
        <li aria-hidden className="toc-indicator" />
      </ul>
    </nav>
  );
}
