import {
  Children, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type HTMLAttributes, type MouseEvent, type ReactElement, type ReactNode, type Ref, type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { IconButton } from "../button/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useIsMac } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { isKey } from "../internal/keys.js";
import { topModal } from "../internal/layers.js";
import { Tooltip } from "../tooltip/index.js";
import { useChange, useShell } from "./AppShell.js";
import { hoverOff, hoverOn, place, sync } from "./motion.js";
import { navMessages } from "./messages.js";

interface NavContextValue {
  query: string;
  setQuery: (q: string) => void;
  list: RefObject<HTMLDivElement | null>;
}
const NavContext = createContext<NavContextValue | null>(null);
const useNav = (part: string) => {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error(`<${part}> must be inside <Nav>`);
  return ctx;
};

const matches = (label: ReactNode, q: string) => typeof label === "string" && label.toLowerCase().includes(q);
const present = (n: ReactNode) => n !== undefined && n !== null && n !== false;
const svg = (d: ReactNode, className?: string) => <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const Chevron = () => svg(<path d="m6 9 6 6 6-6" />, "nav-chev");
const Close = () => svg(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>);
const Magnifier = () => svg(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>);
const Panel = () => svg(<><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M9 3v18" /><path className="nav-flip" d="m16 15-3-3 3-3" /></>);

// Items and section heads the arrow keys walk through: what is on screen and can be used.
const walkable = (list: HTMLElement, rail: boolean) =>
  [...list.querySelectorAll<HTMLElement>(".nav-item, .nav-section-head")].filter((el) =>
    !el.closest(".nav-box[data-closed]") && el.getAttribute("aria-disabled") !== "true" && !(el as HTMLButtonElement).disabled
    && !el.hasAttribute("data-dim") && !(rail && el.classList.contains("nav-section-head")));
/** One tab stop in the list (roving tabindex). */
const rove = (list: HTMLElement, keep: HTMLElement | null | undefined) =>
  list.querySelectorAll<HTMLElement>(".nav-item, .nav-section-head").forEach((el) => (el.tabIndex = el === keep ? 0 : -1));

export interface NavProps extends ComponentProps<"nav"> {
  "aria-label"?: string;
}

/**
 * The sidebar navigation. Put a Nav.Brand, a Nav.Search, a Nav.List (sections and items) and a Nav.Footer inside, in
 * that order or any other. Works on its own or as an AppShell's `sidebar` (rail, drawer, router links).
 */
function NavRoot(props: NavProps) {
  const m = useMessages(navMessages);
  const { className, children, ref, "aria-label": label = m.label, ...rest } = props;
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  return (
    <NavContext value={{ query, setQuery, list }}>
      <nav ref={ref} aria-label={label} className={cx("nav", className)} {...rest}>
        {children}
      </nav>
    </NavContext>
  );
}

export interface NavBrandProps extends HTMLAttributes<HTMLElement> {
  /** The brand's <a> (with `href`) or <span>. */
  ref?: Ref<HTMLElement>;
  /** The brand links here (e.g. home). */
  href?: string;
  /** A small mark before the name: a letter, an <svg> or an <img>. */
  mark?: ReactNode;
  /** Name of the drawer's close button (shown at ≤900px). */
  closeLabel?: string;
}

/** The top row: the brand, and (in an AppShell drawer) the close button. */
function NavBrand(brandProps: NavBrandProps) {
  const m = useMessages(navMessages);
  const { href, mark, closeLabel = m.close, className, children, onClick, ...rest } = brandProps;
  const shell = useShell();
  const props = {
    ...rest,
    className: cx("nav-brand", className),
    onClick: (e: MouseEvent<HTMLElement>) => { onClick?.(e); if (href && shell?.phone) shell.setOpen(false); },
    children: <>{present(mark) && <span className="nav-mark" aria-hidden>{mark}</span>}<span className="nav-label">{children}</span></>,
  };
  return (
    <div className="nav-top">
      {href ? (shell?.renderLink ? shell.renderLink({ ...props, ref: props.ref as Ref<HTMLAnchorElement>, href }) : <a href={href} {...props} ref={props.ref as Ref<HTMLAnchorElement>} />) : <span {...props} />}
      {shell && <IconButton className="nav-close" label={closeLabel} icon={<Close />} onClick={() => shell.setOpen(false)} />}
    </div>
  );
}

export interface NavSearchProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> {
  /** The filter text (controlled); otherwise it starts at `defaultValue`. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Accessible name of the field. */
  label?: string;
  /**
   * ⌘K / Ctrl+K focuses the field (opening the drawer or the rail first); this is the hint shown in it. Default "⌘K" on
   * Apple platforms, else "Ctrl K". `false` turns the key and the hint off, e.g. when a CommandPalette owns ⌘K.
   * The key also stands back when an earlier listener already handled it (`defaultPrevented`).
   */
  shortcut?: string | false;
  /** The rail tooltip. */
  tooltip?: string;
}

/** Filters the items as you type (non-matches dim); Enter opens the first match, ↓ moves into the list. ⌘K focuses it (`shortcut={false}` turns that off). */
function NavSearch(props: NavSearchProps) {
  const m = useMessages(navMessages);
  const {
    value, defaultValue = "", onValueChange, label = m.search, placeholder = m.searchPlaceholder, shortcut: shortcutProp, tooltip = m.searchTooltip, className, onKeyDown, onFocus, ref, ...rest
  } = props;
  const nav = useNav("Nav.Search");
  const shell = useShell();
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const mac = useIsMac();
  const shortcut = shortcutProp === false ? null : (shortcutProp ?? (mac ? "⌘K" : "Ctrl K"));
  const keyOn = shortcutProp !== false;
  // The items read the query from the Nav, so the field's value (controlled or not) is mirrored there.
  const [query, setQuery] = useControllable(value, defaultValue, onValueChange);
  const { setQuery: share } = nav;
  useLayoutEffect(() => share(query), [query, share]);
  const reveal = useRef(() => {});
  // From the drawer or the rail, the field has to be on screen before it can take focus.
  reveal.current = () => {
    if (shell?.phone) shell.setOpen(true);
    else if (shell?.rail) flushSync(() => shell.setRail(false));
    input.current?.focus();
    input.current?.select();
  };
  useEffect(() => {
    if (!keyOn) return;
    const onKey = (e: KeyboardEvent) => {
      // Already handled (a palette that registered first) is left alone.
      const k = isKey(e, "k");
      if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || !k) return;
      // A dialog over the page owns the keys: the field behind it can't take focus, and opening the drawer (or the rail)
      // there would leave the dialog's return target inert once it closes.
      const modal = topModal();
      if (modal && !modal.contains(input.current)) return;
      e.preventDefault();
      reveal.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [keyOn]);
  const first = () => [...(nav.list.current?.querySelectorAll<HTMLElement>('.nav-item:not([data-parent], [data-dim], [aria-disabled="true"], :disabled)') ?? [])]
    .find((el) => !el.closest(".nav-box[data-closed]"));
  return (
    <div className="nav-search">
      {/* Rail tooltips only speak in the rail; elsewhere the label is on screen. */}
      <Tooltip content={tooltip} shortcut={shortcut ?? undefined} placement="end" disabled={!shell?.rail}>
        <label className={cx("nav-search-box", className)} onPointerDown={(e) => { if (shell?.rail) { e.preventDefault(); reveal.current(); } }}>
          <Magnifier />
          <input
            aria-label={label}
            placeholder={placeholder}
            autoComplete="off"
            aria-keyshortcuts={keyOn ? "Meta+K Control+K" : undefined}
            {...rest}
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Tabbing into the field in the rail opens the sidebar too (as a press does), so what you type shows.
            onFocus={(e) => { onFocus?.(e); if (shell?.rail) shell.setRail(false); }}
            onKeyDown={(e) => {
              onKeyDown?.(e);
              if (e.defaultPrevented) return;
              const hit = first();
              if (e.key === "Enter" && hit && query.trim()) { e.preventDefault(); hit.click(); }
              else if (e.key === "ArrowDown" && hit) { e.preventDefault(); rove(nav.list.current!, hit); hit.focus(); }
              else if (e.key === "Escape" && query) { e.preventDefault(); e.stopPropagation(); setQuery(""); }
            }}
          />
          {shortcut && <kbd aria-hidden>{shortcut}</kbd>}
        </label>
      </Tooltip>
    </div>
  );
}

/** The scrolling list of sections and items, with the gliding highlight and hover shade. ↑/↓/Home/End move focus. */
function NavList({ className, children, onKeyDown, onFocus, onPointerOver, onPointerLeave, onScroll, ref, ...rest }: ComponentProps<"div">) {
  const nav = useNav("Nav.List");
  const shell = useShell();
  const rail = !!shell?.rail, phone = !!shell?.phone;
  const roving = useRef<HTMLElement | null>(null);
  // Stable, so the list ref never reads null while the items' layout effects run (a new callback is re-attached after them).
  const listRef = useMergedRefs(nav.list, ref);
  const lastCurrent = useRef<HTMLElement | null>(null);

  // The tab stop follows the current item when it changes, else stays where focus last was.
  useLayoutEffect(() => {
    const l = nav.list.current!;
    const cur = l.querySelector<HTMLElement>('[aria-current="page"]');
    if (cur !== lastCurrent.current) roving.current = lastCurrent.current = cur;
    const all = walkable(l, rail);
    rove(l, roving.current && all.includes(roving.current) ? roving.current : (cur && all.includes(cur) ? cur : all[0]));
  });
  useLayoutEffect(() => {
    const l = nav.list.current!;
    sync(l, false);
    let alive = true;
    document.fonts?.ready.then(() => alive && place(l, "jump"));
    // The highlight holds pixel offsets: entries added or removed above the current one (a menu that arrives later, a
    // section filled in async) and a list first laid out in a hidden container move it, so those re-place it too.
    // place() leaves it alone when it already sits on its target, as it does mid-fold (it aims at the final layout).
    const again = () => place(l, "jump");
    const mo = typeof MutationObserver === "function" ? new MutationObserver(again) : null;
    mo?.observe(l, { childList: true, subtree: true });
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(again) : null;
    ro?.observe(l);
    return () => { alive = false; mo?.disconnect(); ro?.disconnect(); };
  }, []);
  // Item heights change with the drawer layout.
  useChange(phone, () => sync(nav.list.current!, false));

  return (
    <div
      {...rest}
      ref={listRef}
      className={cx("nav-list", className)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        const list = walkable(e.currentTarget, rail), at = list.indexOf(document.activeElement as HTMLElement);
        const to = ({ ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 } as Record<string, number>)[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const el = list[Math.max(0, Math.min(list.length - 1, to))];
        if (!el) return;
        roving.current = el;
        rove(e.currentTarget, el);
        el.focus();
        el.scrollIntoView?.({ block: "nearest" });
      }}
      onFocus={(e) => {
        onFocus?.(e);
        const el = (e.target as Element).closest<HTMLElement>(".nav-item, .nav-section-head");
        if (el) { roving.current = el; rove(e.currentTarget, el); }
      }}
      onPointerOver={(e) => {
        onPointerOver?.(e);
        if (e.pointerType === "touch") return;
        const it = (e.target as Element).closest<HTMLElement>(".nav-item");
        if (it && it.getAttribute("aria-disabled") !== "true" && !(it as HTMLButtonElement).disabled && !it.closest(".nav-box[data-closed]")) hoverOn(e.currentTarget, it);
        else hoverOff(e.currentTarget);
      }}
      onPointerLeave={(e) => { onPointerLeave?.(e); hoverOff(e.currentTarget); }}
      onScroll={(e) => { onScroll?.(e); hoverOff(e.currentTarget); }}
    >
      <i className="nav-hov" aria-hidden />
      <i className="nav-ind" aria-hidden />
      {children}
    </div>
  );
}

/** Open state, controlled or not. */
function useOpen(open: boolean | undefined, defaultOpen: boolean, onOpenChange?: (open: boolean) => void) {
  const [inner, setInner] = useState(defaultOpen);
  const value = open ?? inner;
  return [value, (v: boolean) => { if (open === undefined) setInner(v); onOpenChange?.(v); }] as const;
}
/** Eases the group boxes once a box has committed its new state (not on first paint). */
function useSyncOn(shown: boolean) {
  const list = useContext(NavContext)?.list;
  useChange(shown, () => { if (list?.current) sync(list.current); });
}

export interface NavSectionProps extends Omit<ComponentProps<"section">, "title"> {
  /** The section heading; it folds the section. */
  label: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** A labelled group of items; the label folds it. In the rail sections stay open and the label becomes a hairline. */
function NavSection({ label, open, defaultOpen = true, onOpenChange, className, children, ...rest }: NavSectionProps) {
  const rail = !!useShell()?.rail;
  const [value, set] = useOpen(open, defaultOpen, onOpenChange);
  const shown = value || rail;
  useSyncOn(shown);
  const id = useId();
  return (
    <section className={cx("nav-section", className)} {...rest}>
      {/* In the rail every section is shown whatever its state, so the head reports none and doesn't fold. */}
      <button type="button" className="nav-section-head" aria-expanded={rail ? undefined : value} aria-controls={id} onClick={() => { if (!rail) set(!value); }}>
        <span className="nav-label">{label}</span>
        <Chevron />
      </button>
      <div id={id} className="nav-box" data-closed={shown ? undefined : ""}>{children}</div>
    </section>
  );
}

export interface NavItemProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> {
  label: ReactNode;
  /** Leading icon (an <svg>, 16px); takes the accent while current. In the rail it is all that shows. */
  icon?: ReactNode;
  /** A count or short tag after the label. */
  badge?: ReactNode;
  /** A link (rendered with the AppShell's renderLink when there is one)… */
  href?: string;
  target?: string;
  rel?: string;
  /** …or a button. Also called for links, before navigation. */
  onSelect?: (event: MouseEvent<HTMLElement>) => void;
  /** The page you are on (aria-current="page"); the highlight sits on it. */
  current?: boolean;
  disabled?: boolean;
  /** The rail tooltip; defaults to the label when it is a string. */
  tooltip?: string;
  /** Nested items: this item becomes a group header that folds them. */
  children?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  ref?: Ref<HTMLElement>;
}

/** A nav entry: a link, a button, or (with nested items) a collapsible group. */
function NavItem({ label, icon, badge, href, onSelect, current, disabled, tooltip, children, open, defaultOpen = true, onOpenChange, className, onClick, ref, ...rest }: NavItemProps) {
  const shell = useShell();
  const nav = useContext(NavContext);
  const q = nav?.query.trim().toLowerCase() ?? "";
  const rail = !!shell?.rail;
  const group = Children.count(children) > 0;
  const [value, set] = useOpen(open, defaultOpen, onOpenChange);
  const shown = value && !rail;
  useSyncOn(group && shown);
  const tip = tooltip ?? (typeof label === "string" ? label : undefined);
  const id = useId();

  // The highlight moves when this item becomes (or stops being) the current one.
  useChange(current, () => { if (nav?.list.current) place(nav.list.current, "move"); });

  const childMatch = group && Children.toArray(children).some((c) => isValidElement<NavItemProps>(c) && matches(c.props.label, q));
  const dim = !!q && !matches(label, q) && !childMatch;
  const inner = <>{icon}<span className="nav-label">{label}</span>{group ? <Chevron /> : present(badge) && <span className="nav-badge">{badge}</span>}</>;
  const common = {
    ...rest,
    // One ref type for whichever element renders (a, button or the router's link).
    ref: ref as Ref<HTMLAnchorElement & HTMLButtonElement>,
    className: cx("nav-item", className),
    "data-dim": dim ? "" : undefined,
  };

  let el: ReactElement;
  if (group) {
    el = (
      <button
        type="button"
        {...common}
        data-parent=""
        // In the rail the list is folded away whatever the state (and Tooltip stays quiet on expanded anchors).
        aria-expanded={rail ? undefined : value}
        aria-controls={id + "-box"}
        disabled={disabled}
        onClick={(e) => {
          onClick?.(e);
          // In the rail the nested list is folded away: the header opens the entry you were in, or the first one.
          if (rail) {
            const box = document.getElementById(id + "-box");
            return (box?.querySelector<HTMLElement>('[aria-current="page"]') ?? box?.querySelector<HTMLElement>('.nav-item:not([aria-disabled="true"], :disabled)'))?.click();
          }
          set(!value);
        }}
      >
        {inner}
      </button>
    );
  } else {
    const props = {
      ...common,
      "aria-current": current ? ("page" as const) : undefined,
      onClick: (e: MouseEvent<HTMLElement>) => {
        onClick?.(e);
        if (disabled) return e.preventDefault();
        onSelect?.(e);
        if (shell?.phone) shell.setOpen(false);
      },
      children: inner,
    };
    if (disabled) el = <a role="link" aria-disabled="true" {...props} />;
    else if (href) el = shell?.renderLink ? shell.renderLink({ ...props, href }) : <a href={href} {...props} />;
    else el = <button type="button" {...props} />;
  }
  const item = tip ? <Tooltip content={tip} placement="end" disabled={!rail}>{el}</Tooltip> : el;
  if (!group) return item;
  return (
    <>
      {item}
      <div id={id + "-box"} className="nav-box nav-sub" data-closed={shown ? undefined : ""}>{children}</div>
    </>
  );
}

/** The bottom of the sidebar: an account entry, the rail toggle. */
function NavFooter({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("nav-foot", className)} {...rest} />;
}

export interface NavRailToggleProps extends Omit<ComponentProps<"button">, "children"> {
  collapseLabel?: string;
  expandLabel?: string;
  shortcut?: string;
}

/** Collapses the AppShell's sidebar to the rail and back (⌘\). Hidden in the drawer layout. */
function NavRailToggle(props: NavRailToggleProps) {
  const m = useMessages(navMessages);
  const { collapseLabel = m.collapse, expandLabel = m.expand, shortcut: shortcutProp, className, onClick, ...rest } = props;
  const shell = useShell();
  const mac = useIsMac();
  const shortcut = shortcutProp ?? (mac ? "⌘\\" : "Ctrl \\");
  if (!shell) return null;
  const label = shell.rail ? expandLabel : collapseLabel;
  return (
    <Tooltip content={label} shortcut={shell.shortcut ? shortcut : undefined} placement="end" disabled={!shell.rail}>
      <button type="button" className={cx("nav-item nav-rail-toggle", className)} aria-expanded={!shell.rail} onClick={(e) => { onClick?.(e); shell.setRail(!shell.rail); }} {...rest}>
        <Panel />
        <span className="nav-label">{label}</span>
      </button>
    </Tooltip>
  );
}

export const Nav = Object.assign(NavRoot, { Brand: NavBrand, Search: NavSearch, List: NavList, Section: NavSection, Item: NavItem, Footer: NavFooter, RailToggle: NavRailToggle });
export { NavBrand, NavSearch, NavList, NavSection, NavItem, NavFooter, NavRailToggle };
