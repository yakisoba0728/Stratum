import {
  Children, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useRef,
  type ComponentProps, type MouseEvent, type ReactElement, type ReactNode, type Ref,
} from "react";
import { IconButton } from "../button/index.js";
import { Drawer } from "../drawer/index.js";
import { Menu, MenuChevron, MenuItem } from "../menu/index.js";
import type { Align } from "../popover/index.js";
import type { RenderLink } from "../shell/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";

/** Where a part is drawn: in the bar, or again in the narrow-screen drawer. */
interface TopNavContextValue {
  place: "bar" | "drawer";
  label: string;
  close: () => void;
  navigate: (href: string) => void;
  renderLink?: RenderLink;
}
const TopNavContext = createContext<TopNavContextValue | null>(null);
const useTopNav = (part: string) => {
  const ctx = useContext(TopNavContext);
  if (!ctx) throw new Error(`<${part}> must be inside <TopNav>`);
  return ctx;
};

const Hamburger = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" />
  </svg>
);

/** The widths below which the links fold into the menu button (the same as the utility breakpoints). */
const BELOW = { sm: 640, md: 768, lg: 1024 } as const;

export interface TopNavProps extends Omit<ComponentProps<"header">, "children"> {
  /** TopNav.Brand, TopNav.Links and TopNav.Actions, in that order. TopNav.Links must be a direct child: its links are
   * drawn again in the narrow-screen drawer. */
  children?: ReactNode;
  /** Name of the navigation landmark (the bar's links, and the drawer's). Default "주 메뉴". */
  label?: string;
  /** Sticks to the top of the page as it scrolls (default). `false`: scrolls away with the page. */
  sticky?: boolean;
  /** Once the page has scrolled under it, the bar turns translucent and blurs what is behind it (default). `false`: it
   * stays opaque. Either way it gains a hairline under it then. */
  blur?: boolean;
  /** Below this width the links fold into a menu button that opens a drawer: sm 640px, md 768px (default), lg 1024px. */
  collapse?: keyof typeof BELOW;
  /** Content width: the `.container` sizes. Default 1200px. */
  size?: "sm" | "md" | "default" | "lg" | "full";
  /** Name of the menu button. */
  menuLabel?: string;
  /** The drawer's title. */
  menuTitle?: ReactNode;
  /** Extra content at the bottom of the drawer (a sign-in or sign-up button). */
  menuFooter?: ReactNode;
  /** The drawer's open state, controlled or not. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Renders every link (bar, drawer and brand) with your router's link component. */
  renderLink?: RenderLink;
  /** Follows a link picked from a TopNav.Group menu (menu items are buttons). Default: `location.assign(href)`. */
  onNavigate?: (href: string) => void;
}

/**
 * A site's top bar: brand, links and actions in a centred container. It sticks to the top (z-index --z-sticky) and, once
 * the page scrolls under it, shows a hairline and (with `blur`) a translucent, blurred background (`data-scrolled`).
 * Below the `collapse` width the links fold into a menu button that opens a Drawer with the same links. Server-safe: the
 * fold is CSS (a media query), so the server and the first render agree whatever the width.
 */
function TopNavRoot({
  children, label = "주 메뉴", sticky = true, blur = true, collapse = "md", size = "default", menuLabel = "메뉴 열기", menuTitle = "메뉴",
  menuFooter, open: openProp, defaultOpen = false, onOpenChange, renderLink, onNavigate, className, ref, ...rest
}: TopNavProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const header = useRef<HTMLElement>(null);
  const headerRef = useMergedRefs(header, ref);
  const drawer = useRef<HTMLDialogElement>(null);
  const navigate = (href: string) => (onNavigate ? onNavigate(href) : window.location.assign(href));
  const ctx = (place: TopNavContextValue["place"]): TopNavContextValue => ({ place, label, close: () => setOpen(false), navigate, renderLink });

  // The links to repeat in the drawer: TopNav.Links' children.
  const links = Children.toArray(children).find((c): c is ReactElement<TopNavLinksProps> => isValidElement(c) && c.type === TopNavLinks);

  // data-scrolled: the page has scrolled and the bar is at the top of the viewport (stuck there, when sticky).
  useEffect(() => {
    const el = header.current!;
    let raf = 0;
    const check = () => {
      raf = 0;
      el.toggleAttribute("data-scrolled", window.scrollY > 0 && el.getBoundingClientRect().top <= 0.5);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Widened past the fold: the menu button is gone, so is its drawer.
  const state = useRef({ open, setOpen });
  state.current = { open, setOpen };
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const wide = window.matchMedia(`(min-width: ${BELOW[collapse]}px)`);
    const on = () => { if (wide.matches && state.current.open) state.current.setOpen(false); };
    on();
    wide.addEventListener?.("change", on);
    return () => wide.removeEventListener?.("change", on);
  }, [collapse]);

  // Opened: focus the current page's link (else the first link) rather than the close button. The Drawer has focused
  // its first control by now (its layout effect runs before this one).
  useLayoutEffect(() => {
    if (!open) return;
    const d = drawer.current;
    (d?.querySelector<HTMLElement>('.topnav-drawer-link[aria-current="page"]') ?? d?.querySelector<HTMLElement>(".topnav-drawer-link"))?.focus();
  }, [open]);

  return (
    <header
      ref={headerRef}
      className={cx("topnav", !sticky && "topnav-static", blur && "topnav-blur", className)}
      data-collapse={collapse}
      {...rest}
    >
      <div className={cx("topnav-inner container", size !== "default" && `container-${size}`)}>
        <TopNavContext value={ctx("bar")}>{children}</TopNavContext>
        {links && (
          <Drawer
            ref={drawer}
            side="end"
            size="sm"
            open={open}
            onOpenChange={setOpen}
            className="topnav-drawer"
            trigger={<IconButton className="topnav-menu-btn" size="md" label={menuLabel} icon={<Hamburger />} />}
          >
            <Drawer.Header><Drawer.Title>{menuTitle}</Drawer.Title></Drawer.Header>
            <Drawer.Body>
              <nav aria-label={label} className="topnav-drawer-nav">
                <ul className="topnav-drawer-list" role="list">
                  <TopNavContext value={ctx("drawer")}>{links.props.children}</TopNavContext>
                </ul>
              </nav>
            </Drawer.Body>
            {menuFooter !== undefined && menuFooter !== null && <Drawer.Footer className="topnav-drawer-footer">{menuFooter}</Drawer.Footer>}
          </Drawer>
        )}
      </div>
    </header>
  );
}

export interface TopNavBrandProps extends ComponentProps<"a"> {
  /** The brand links here (usually home); without it, it is plain text. */
  href?: string;
  /** A small mark before the name: an <svg>, an <img> or a letter. */
  mark?: ReactNode;
}

/** The logo and name at the start of the bar. */
function TopNavBrand({ href, mark, className, children, ref, ...rest }: TopNavBrandProps) {
  const ctx = useTopNav("TopNav.Brand");
  const inner = <>{mark !== undefined && mark !== null && <span className="topnav-mark" aria-hidden>{mark}</span>}<span className="topnav-name">{children}</span></>;
  if (!href) return <span className={cx("topnav-brand", className)} ref={ref as Ref<HTMLSpanElement>} {...(rest as ComponentProps<"span">)}>{inner}</span>;
  const props = { ...rest, ref, className: cx("topnav-brand", className), children: inner };
  return ctx.renderLink ? ctx.renderLink({ ...props, href }) : <a {...props} href={href} />;
}

export interface TopNavLinksProps extends ComponentProps<"ul"> {}

/** The links (TopNav.Link and TopNav.Group) in a labelled <nav>. Below the collapse width they move into the drawer. */
function TopNavLinks({ className, children, ...rest }: TopNavLinksProps) {
  const ctx = useTopNav("TopNav.Links");
  return (
    <nav aria-label={ctx.label} className="topnav-nav">
      <ul role="list" className={cx("topnav-links", className)} {...rest}>{children}</ul>
    </nav>
  );
}

export interface TopNavLinkProps extends ComponentProps<"a"> {
  href: string;
  /** The page you are on: `aria-current="page"`, drawn as current. */
  current?: boolean;
}

/** One link (a list item). In the drawer, following it closes the drawer. */
function TopNavLink({ href, current, className, onClick, ...rest }: TopNavLinkProps) {
  const ctx = useTopNav("TopNav.Link");
  const drawer = ctx.place === "drawer";
  const props = {
    ...rest,
    className: cx(drawer ? "topnav-drawer-link" : "topnav-link", className),
    "aria-current": current ? ("page" as const) : rest["aria-current"],
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (drawer) ctx.close();
    },
  };
  return <li className={drawer ? "topnav-drawer-item" : "topnav-item"}>{ctx.renderLink ? ctx.renderLink({ ...props, href }) : <a {...props} href={href} />}</li>;
}

export interface TopNavGroupProps {
  /** The group's name: the menu button's label in the bar, a heading over its links in the drawer. */
  label: ReactNode;
  /** TopNav.Link elements. */
  children: ReactNode;
  /** Which edge of the button the menu lines up with. */
  align?: Align;
  className?: string;
}

/**
 * Grouped links. In the bar, a button that opens a Menu of them (WAI-ARIA menu button: arrows, typeahead, Escape); a
 * picked one is followed with TopNav's `onNavigate`. In the drawer, a labelled list of the same links.
 */
function TopNavGroup({ label, children, align = "start", className }: TopNavGroupProps) {
  const ctx = useTopNav("TopNav.Group");
  const id = useId();
  if (ctx.place === "drawer") {
    return (
      <li className={cx("topnav-drawer-group", className)}>
        <span id={id} className="topnav-drawer-group-label">{label}</span>
        <ul role="list" aria-labelledby={id} className="topnav-drawer-sublist">{children}</ul>
      </li>
    );
  }
  const items = Children.toArray(children).filter((c): c is ReactElement<TopNavLinkProps> => isValidElement(c) && c.type === TopNavLink);
  const here = items.some((i) => i.props.current);
  return (
    <li className={cx("topnav-item", className)}>
      <Menu
        align={align}
        className="topnav-menu"
        trigger={<button type="button" className="topnav-link topnav-group-btn" data-current={here ? "" : undefined}>{label}<MenuChevron /></button>}
      >
        {items.map((i) => (
          <MenuItem key={i.key ?? i.props.href} aria-current={i.props.current ? "page" : undefined} onSelect={() => ctx.navigate(i.props.href)}>
            {i.props.children}
          </MenuItem>
        ))}
      </Menu>
    </li>
  );
}

/** Buttons at the end of the bar (sign in, start). They stay in the bar on narrow screens, before the menu button. */
function TopNavActions({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("topnav-actions", className)} {...rest} />;
}

export const TopNav = Object.assign(TopNavRoot, { Brand: TopNavBrand, Links: TopNavLinks, Link: TopNavLink, Group: TopNavGroup, Actions: TopNavActions });
export { TopNavBrand, TopNavLinks, TopNavLink, TopNavGroup, TopNavActions };
