import { useEffect, useLayoutEffect, useRef, type ComponentProps, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { useChange, useShell } from "./AppShell.js";
import { enter, still } from "./motion.js";

export interface PageHeaderProps extends Omit<ComponentProps<"header">, "title"> {
  title: ReactNode;
  description?: ReactNode;
  /** A <Breadcrumb> above the title. */
  breadcrumb?: ReactNode;
  /** Buttons at the end of the title row. */
  actions?: ReactNode;
  /** A tab row under the header (e.g. a Tabs.List). */
  tabs?: ReactNode;
}

/**
 * The top of a page: breadcrumb, title, description, actions and an optional tab row. When the title changes the old
 * heading fades up and out while the new one rises in. Inside an AppShell its title also feeds the phone top bar.
 */
export function PageHeader({ title, description, breadcrumb, actions, tabs, className, ref, ...rest }: PageHeaderProps) {
  const shell = useShell();
  const main = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const h1 = useRef<HTMLHeadingElement>(null);
  const tabRow = useRef<HTMLDivElement>(null);
  const shot = useRef<{ node: HTMLElement; title: string } | null>(null);

  // By now the DOM is already the new page, so the outgoing copy is the snapshot taken after the previous commit.
  useLayoutEffect(() => {
    const t = text.current!, now = h1.current!.textContent ?? "";
    const prev = shot.current;
    if (prev && prev.title !== now) {
      const op = getComputedStyle(t).opacity;
      main.current!.querySelectorAll(":scope > .page-header-ghost").forEach((g) => g.remove());
      if (!still()) {
        const ghost = prev.node;
        ghost.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
        ghost.classList.add("page-header-ghost");
        ghost.setAttribute("aria-hidden", "true");
        ghost.inert = true;
        Object.assign(ghost.style, { left: `${t.offsetLeft}px`, top: `${t.offsetTop}px`, width: `${t.offsetWidth}px` });
        main.current!.append(ghost);
        const k = duration("--dur-slow") / 320;
        ghost.animate([{ opacity: op, translate: "0 0" }, { opacity: 0, translate: "0 -4px" }], { duration: 120 * k, easing: easing("--ease-in"), fill: "forwards" })
          .finished.then(() => ghost.remove(), () => {});
        animateOnce(t, "page-head", [{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 240 * k, delay: 60 * k, easing: easing("--ease-out"), fill: "backwards" });
        if (tabRow.current) animateOnce(tabRow.current, "page-head", [{ opacity: 0 }, { opacity: 1 }], { duration: 240 * k, delay: 60 * k, easing: easing("--ease-out"), fill: "backwards" });
      }
    }
    shot.current = { node: t.cloneNode(true) as HTMLElement, title: now };
  });

  // The title goes to the shell only when it renders differently: a JSX title is a new object on every page render,
  // and each publish re-renders the shell.
  const setHeading = shell?.setHeading;
  const published = useRef<string | null>(null);
  useLayoutEffect(() => {
    const html = h1.current!.innerHTML;
    if (!setHeading || published.current === html) return;
    published.current = html;
    setHeading({ el: h1.current!, title });
  });
  useLayoutEffect(() => () => {
    published.current = null;
    setHeading?.(null);
  }, [setHeading]);

  // The sticky header covers the top of the scroller: the shell keeps focused and scrolled-to content below it
  // (scroll-padding-top in shell.css reads this height). An effect, not a layout effect: the shell attaches its main
  // element after the page inside it has run its layout effects.
  const header = useRef<HTMLElement>(null);
  const headerRef = useMergedRefs(header, ref);
  const scroller = shell?.main;
  useEffect(() => {
    const m = scroller?.current, h = header.current!;
    if (!m) return;
    const set = () => m.style.setProperty("--shell-head", `${h.offsetHeight}px`);
    set();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null;
    ro?.observe(h);
    return () => { ro?.disconnect(); m.style.removeProperty("--shell-head"); };
  }, [scroller]);

  return (
    <header ref={headerRef} className={cx("page-header", className)} {...rest}>
      <div ref={main} className="page-header-main">
        <div ref={text} className="page-header-text">
          {breadcrumb}
          <div className="page-title-row">
            <h1 ref={h1} className="page-title">{title}</h1>
            {actions && <div className="page-actions">{actions}</div>}
          </div>
          {description && <p className="page-desc">{description}</p>}
        </div>
      </div>
      {tabs && <div ref={tabRow} className="page-tabs">{tabs}</div>}
    </header>
  );
}

export interface BreadcrumbProps extends ComponentProps<"nav"> {
  "aria-label"?: string;
}

/** Where the page sits: a trail of links ending in the current page. */
function BreadcrumbRoot({ "aria-label": label = "위치", className, children, ...rest }: BreadcrumbProps) {
  return (
    <nav aria-label={label} className={cx("breadcrumb", className)} {...rest}>
      <ol>{children}</ol>
    </nav>
  );
}

export interface BreadcrumbItemProps extends HTMLAttributes<HTMLElement> {
  href?: string;
  /** The page you are on: plain text with aria-current="page". */
  current?: boolean;
  /** The link (<a>) or text (<span>) inside the list item. */
  ref?: Ref<HTMLElement>;
}

function BreadcrumbItem({ href, current, children, ref, ...rest }: BreadcrumbItemProps) {
  const renderLink = useShell()?.renderLink;
  const r = ref as Ref<HTMLAnchorElement & HTMLSpanElement>;
  let el: ReactNode;
  if (current) el = <span aria-current="page" {...rest} ref={r}>{children}</span>;
  else if (href) el = renderLink ? renderLink({ ...rest, ref: r, href, children }) : <a href={href} {...rest} ref={r}>{children}</a>;
  else el = <span {...rest} ref={r}>{children}</span>;
  return <li>{el}</li>;
}

export const Breadcrumb = Object.assign(BreadcrumbRoot, { Item: BreadcrumbItem });
export { BreadcrumbItem };

export interface PageTransitionProps extends ComponentProps<"div"> {
  /** The page's identity (route, id). Changing it plays the entrance and scrolls the AppShell back to the top. */
  page: string | number;
  /** Which elements fill in one after another (the first 12). Default: the children of any [data-stagger]. */
  stagger?: string;
}

/** Page content that enters with a short fade and rise when `page` changes, its rows staggered. */
export function PageTransition({ page, stagger = "[data-stagger] > *", className, ref, ...rest }: PageTransitionProps) {
  const el = useRef<HTMLDivElement>(null);
  const elRef = useMergedRefs(el, ref);
  const shell = useShell();
  useChange(page, () => {
    const m = shell?.main.current;
    if (m) m.scrollTop = 0;
    if (still()) return;
    enter(el.current!, [...el.current!.querySelectorAll(stagger)], "page");
  });
  return <div {...rest} ref={elRef} className={cx("page-content", className)} />;
}
