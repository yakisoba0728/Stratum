import {
  createContext, useContext, useEffect, useLayoutEffect, useRef, useState,
  type ComponentProps, type HTMLAttributes, type MouseEvent, type ReactElement, type ReactNode,
} from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useShell, type RenderLink } from "../shell/AppShell.js";
import { bottomNavMessages } from "./messages.js";

interface BottomNavContextValue {
  value: string | undefined;
  select: (value: string) => void;
  renderLink?: RenderLink;
}
const BottomNavContext = createContext<BottomNavContextValue | null>(null);

export interface BottomNavProps extends Omit<ComponentProps<"nav">, "onChange" | "defaultValue"> {
  /** The current item's `value` (for items without `current`). Uncontrolled: `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called with an item's `value` when it is pressed. */
  onValueChange?: (value: string) => void;
  /** Shown only at widths up to this many px (default 900, where AppShell turns into its phone layout); false: always. */
  hideAbove?: number | false;
  /** Slides away while the page scrolls down and comes back as it scrolls up (at once with reduced motion). */
  hideOnScroll?: boolean;
  /** How links are rendered (a router's Link): `(props) => <Link {...props} to={props.href} />`. Default: the
   * AppShell's renderLink, else an `<a>`. */
  renderLink?: RenderLink;
}

/** Every shown bar files its height; --bottomnav-space on :root is the tallest (SaveBar and the toasts sit above it). */
const spaces = new Map<object, number>();
function fileSpace(key: object, px: number | null) {
  if (px === null || px === 0) spaces.delete(key);
  else spaces.set(key, px);
  const root = document.documentElement.style;
  if (spaces.size) root.setProperty("--bottomnav-space", `${Math.max(...spaces.values())}px`);
  else root.removeProperty("--bottomnav-space");
}

/** How far the page must scroll one way before the bar hides or comes back (a jittery thumb shouldn't flicker it). */
const SCROLL_SLACK = 8;

/**
 * A phone's bottom tab bar: three to five destinations (icon over label) in a `<nav>` landmark, the current one marked
 * `aria-current="page"` with a pill behind its icon that glides from item to item. Router-agnostic like Nav.Item: an
 * item is a link (`href`, rendered through `renderLink` or the AppShell's) or a button (`value`/`onSelect`). Fixed to
 * the viewport bottom above the home indicator (safe area), shown only at phone widths by default (`hideAbove`), and
 * optionally hidden while scrolling down. `--bottomnav-space` on :root is its height, to pad the page above it.
 */
function BottomNavRoot(props: BottomNavProps) {
  const m = useMessages(bottomNavMessages);
  const {
    value: valueProp, defaultValue, onValueChange, hideAbove = 900, hideOnScroll = false, renderLink, className, children,
    "aria-label": ariaLabel, ref, ...rest
  } = props;
  const shell = useShell();
  const [value, setValue] = useControllable<string | undefined>(valueProp, defaultValue, (v) => v !== undefined && onValueChange?.(v));
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const setNav = useMergedRefs(nav, ref);
  const [away, setAway] = useState(false);
  // A width other than the default 900 is watched here; 900 is in the CSS, so the server's HTML is right already.
  const [above, setAbove] = useState(false);

  useEffect(() => {
    if (hideAbove === false || hideAbove === 900 || typeof matchMedia !== "function") return setAbove(false);
    const mq = matchMedia(`(min-width: ${hideAbove + 0.02}px)`);
    const on = () => setAbove(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [hideAbove]);

  // The page pads itself with --bottomnav-space; 0 (not shown at this width) files nothing.
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const key = {};
    const set = () => fileSpace(key, el.offsetHeight);
    set();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null;
    ro?.observe(el);
    addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      removeEventListener("resize", set);
      fileSpace(key, null);
    };
  }, []);

  useEffect(() => {
    if (!hideOnScroll) return setAway(false);
    let last = scrollY, turn = scrollY, down = false;
    const on = () => {
      const y = scrollY;
      const nowDown = y > last;
      if (nowDown !== down) {
        down = nowDown;
        turn = last;
      }
      last = y;
      // At the top, or at the bottom (where a rubber band scrolls back up), it shows. So it does while focus is on it:
      // focusing a hidden bar can scroll the page down by itself (WebKit), which must not send it away again.
      if (y <= 0 || nav.current?.matches(":focus-within")) return setAway(false);
      if (Math.abs(y - turn) < SCROLL_SLACK) return;
      setAway(down);
    };
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, [hideOnScroll]);

  // The pill glides to the current item (placed at once the first time, and when the bar's width changes).
  const place = (instant: boolean) => {
    const ul = list.current;
    if (!ul) return;
    const item = ul.querySelector<HTMLElement>('.bottomnav-item[aria-current="page"]');
    if (!item) return void ul.setAttribute("data-empty", "");
    const jump = instant || ul.hasAttribute("data-empty");
    ul.toggleAttribute("data-jump", jump);
    ul.style.setProperty("--bottomnav-x", `${item.offsetLeft + item.offsetWidth / 2}px`);
    ul.removeAttribute("data-empty");
    if (jump) {
      void getComputedStyle(ul).getPropertyValue("--bottomnav-x");
      ul.removeAttribute("data-jump");
    }
  };
  const placeRef = useRef(place);
  placeRef.current = place;
  useLayoutEffect(() => place(false));
  useEffect(() => {
    const ul = list.current;
    if (!ul || typeof ResizeObserver !== "function") return;
    let width = ul.offsetWidth;
    const ro = new ResizeObserver(() => {
      if (ul.offsetWidth === width) return;
      width = ul.offsetWidth;
      placeRef.current(true);
    });
    ro.observe(ul);
    return () => ro.disconnect();
  }, []);

  return (
    <BottomNavContext.Provider value={{ value, select: setValue, renderLink: renderLink ?? shell?.renderLink }}>
      <nav
        {...rest}
        ref={setNav}
        aria-label={rest["aria-labelledby"] ? ariaLabel : (ariaLabel ?? m.label)}
        className={cx("bottomnav", className)}
        data-hide-above={hideAbove === false ? undefined : hideAbove === 900 ? "900" : ""}
        // Present-or-absent flags, written "" (as the other components' data attributes).
        data-above={above ? "" : undefined}
        data-away={away ? "" : undefined}
        onFocus={(e) => {
          rest.onFocus?.(e);
          // A keyboard user reaching a hidden bar brings it back.
          setAway(false);
        }}
      >
        <ul ref={list} className="bottomnav-list" data-empty="">
          {children}
        </ul>
      </nav>
    </BottomNavContext.Provider>
  );
}

export interface BottomNavItemProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> {
  label: ReactNode;
  /** An <svg>, shown above the label. */
  icon: ReactNode;
  /** A link to this destination (rendered through renderLink when given). */
  href?: string;
  /** This item's value: pressing it calls the bar's onValueChange, and the bar's `value` makes it current. */
  value?: string;
  /** Called when it is pressed (with or without `href`). */
  onSelect?: (event: MouseEvent<HTMLElement>) => void;
  /** The page you are on (aria-current="page"). Wins over the bar's `value`. */
  current?: boolean;
  /** A count on the icon ("99+" above 99); 0 or undefined shows nothing. `true`: a dot without a number. */
  badge?: number | boolean;
  disabled?: boolean;
}

function BottomNavItem(props: BottomNavItemProps) {
  const m = useMessages(bottomNavMessages);
  const ctx = useContext(BottomNavContext);
  const { label, icon, href, value, onSelect, current: currentProp, badge, disabled, className, onClick, ...rest } = props;
  const current = currentProp ?? (value !== undefined && ctx?.value === value);
  const count = typeof badge === "number" && badge > 0 ? (badge > 99 ? "99+" : String(badge)) : null;
  const said = count ? m.badge(badge as number) : null;
  const inner = (
    <>
      <span className="bottomnav-icon">
        {icon}
        {(count || badge === true) && <span className="bottomnav-badge" data-dot={count ? undefined : ""} aria-hidden>{count}</span>}
      </span>
      <span className="bottomnav-label">{label}</span>
      {/* The count is read after the label: "알림 새 항목 3개" (the badge itself is aria-hidden). The name comes from the
          content, so it holds the visible label; no comma: a name joins a block-level (here a flex item, or the absolute
          sr-only span) with a space on each side, which would read "알림 , …". The space is explicit for the same
          result wherever display isn't known (jsdom). */}
      {said && <>{" "}<span className="sr-only">{said}</span></>}
    </>
  );
  const common = {
    ...rest,
    className: cx("bottomnav-item", className),
    "aria-current": current ? ("page" as const) : undefined,
    onClick: (e: MouseEvent<HTMLElement>) => {
      onClick?.(e);
      if (disabled) return e.preventDefault();
      onSelect?.(e);
      if (value !== undefined && !e.defaultPrevented) ctx?.select(value);
    },
    children: inner,
  };
  let el: ReactElement;
  if (disabled) el = <a role="link" aria-disabled="true" {...common} />;
  else if (href) el = ctx?.renderLink ? ctx.renderLink({ ...common, href }) : <a href={href} {...common} />;
  else el = <button type="button" {...common} />;
  return <li className="bottomnav-li">{el}</li>;
}

export const BottomNav = Object.assign(BottomNavRoot, { Item: BottomNavItem });
export { BottomNavItem };
