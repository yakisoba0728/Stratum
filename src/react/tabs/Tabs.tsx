import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type MouseEvent, type PointerEvent, type ReactNode, type Ref, type RefObject, type UIEvent,
} from "react";
import { cx } from "../internal/cx.js";
import { useIntlLocale } from "../locale/LocaleProvider.js";
import { useMergedRefs } from "../internal/refs.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { useShell, type RenderLink } from "../shell/AppShell.js";
import { arrowKey, edges, hover, place, placedOn, reveal, scrollRow, still, swapPanels } from "./motion.js";

type Kind = "tab" | "panel";
interface TabsContextValue {
  value: string | undefined;
  orientation: "horizontal" | "vertical";
  activation: "automatic" | "manual";
  select: (value: string) => void;
  /** Uncontrolled with no defaultValue: the first enabled tab becomes the selection without a change callback. */
  init: (value: string) => void;
  /** Until then, the first enabled tab claims the selection while rendering (tabs render before panels), so the
   * server and the first render already show it and its panel. */
  first: { current: string | undefined };
  id: (kind: Kind, value: string) => string;
  /** A Tab or Panel with its own `id` registers it, so the other side's aria-controls/-labelledby point at it. */
  own: (kind: Kind, value: string, id: string) => () => void;
  /** While no tab is selected (a controlled value naming a missing tab): the tab that keeps the list's tab stop. */
  stop: string | undefined;
  setStop: (value: string | undefined) => void;
}
const TabsContext = createContext<TabsContextValue | null>(null);
const useTabs = (part: string) => {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<${part}> must be inside <Tabs>`);
  return ctx;
};

// Any string is a valid value; ids get a safe spelling of it.
const safe = (v: string) => v.replace(/[^\w-]/g, (c) => `_${c.codePointAt(0)!.toString(16)}`);

export interface TabsProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * vertical: the tab list is a column (↑/↓ move, `aria-orientation="vertical"`), its indicator slides up and down
   * along the start edge, and the root lays the list and the panels out side by side. Default horizontal.
   */
  orientation?: "horizontal" | "vertical";
  /**
   * automatic (default): the arrow keys select the tab they move to. manual: they only move focus, and Enter or Space
   * selects (for panels that are slow to show, e.g. ones that fetch).
   */
  activation?: "automatic" | "manual";
}

/** Tabs root. Holds the selection; put a Tabs.List (or a SegmentedControl) and Tabs.Panels inside, in any layout. */
function TabsRoot({ value: controlled, defaultValue, onValueChange, orientation = "horizontal", activation = "automatic", className, children, ...rest }: TabsProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const first = useRef<string | undefined>(undefined);
  const base = useId();
  const [ownIds, setOwnIds] = useState<Record<string, string>>({});
  const [stop, setStop] = useState<string | undefined>(undefined);
  const id = useCallback((kind: Kind, v: string) => ownIds[`${kind} ${v}`] ?? `${base}${kind}-${safe(v)}`, [base, ownIds]);
  const own = useCallback((kind: Kind, v: string, given: string) => {
    const k = `${kind} ${v}`;
    setOwnIds((o) => (o[k] === given ? o : { ...o, [k]: given }));
    return () => setOwnIds((o) => {
      if (o[k] !== given) return o;
      const { [k]: _, ...next } = o;
      return next;
    });
  }, []);
  const select = (v: string) => {
    if (v === value) return;
    if (controlled === undefined) setInner(v);
    onValueChange?.(v);
  };
  const init = (v: string) => controlled === undefined && inner === undefined && setInner(v);
  // Make the claimed first tab the real selection before paint, so the first switch animates from it.
  useLayoutEffect(() => {
    if (value === undefined && first.current !== undefined) init(first.current);
  });

  const prev = useRef(value);
  useLayoutEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === undefined || value === undefined || from === value) return;
    const a = document.getElementById(id("panel", from)), b = document.getElementById(id("panel", value));
    const ta = document.getElementById(id("tab", from)), tb = document.getElementById(id("tab", value));
    const dir = ta && tb && ta.compareDocumentPosition(tb) & Node.DOCUMENT_POSITION_PRECEDING ? -1 : 1;
    if (a && b) swapPanels(a, b, dir, orientation === "vertical");
  }, [value, id]);

  return (
    <TabsContext value={{ value, orientation, activation, select, init, first, id, own, stop, setStop }}>
      <div className={cx("tabs", className)} data-orientation={orientation === "vertical" ? "vertical" : undefined} {...rest}>{children}</div>
    </TabsContext>
  );
}

/** Shared by the underline row and the segmented control: indicator placement, measuring and the fallback selection. */
function useIndicator(row: RefObject<HTMLElement | null>, value: string | undefined, ctx: TabsContextValue | null, opts: { scroll?: boolean }) {
  const selected = () => row.current?.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"], [aria-current="page"]') ?? null;
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = row.current!;
    const tab = selected();
    const instant = first.current || still();
    if (tab) first.current = false;
    place(el, tab, instant);
    if (opts.scroll && tab) reveal(el, tab, instant);
    if (opts.scroll) edges(el);
  }, [value]);

  // Tabs come and go without the value changing. With no selected tab the first enabled one takes over (reported
  // once per missing value: a controlled owner that keeps it still gets a tab stop there) and the indicator hides; a
  // selected tab that moved (one before it added or removed) takes the indicator along at once.
  const lost = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const el = row.current!;
    const tab = selected();
    if (ctx) {
      const live = tab ? undefined : el.querySelector<HTMLElement>('[role="tab"]:not(:disabled)')?.dataset.value;
      if (tab) lost.current = undefined;
      else if (live !== undefined && value === undefined) ctx.init(live);
      else if (live !== undefined && lost.current !== value) {
        lost.current = value;
        ctx.select(live);
      }
      if (ctx.stop !== live) ctx.setStop(live);
    }
    if (!placedOn(el, tab)) place(el, tab, true);
  });

  // Re-measure when the row or any tab changes size (font load, resize, a label or count change).
  const ro = useRef<ResizeObserver | null>(null);
  const seen = useRef(new Set<Element>());
  useLayoutEffect(() => {
    const el = row.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    ro.current ??= new ResizeObserver(() => {
      place(el, selected(), true);
      if (opts.scroll) edges(el);
    });
    const now = new Set<Element>([el, ...el.children]);
    // A removed tab is let go, so the observer doesn't keep it (and its subtree) alive.
    for (const t of seen.current) if (!now.has(t)) { seen.current.delete(t); ro.current.unobserve(t); }
    for (const t of now) if (!seen.current.has(t)) { seen.current.add(t); ro.current.observe(t); }
  });
  useEffect(() => () => { ro.current?.disconnect(); ro.current = null; seen.current = new Set(); }, []);
}

export interface TabsListProps extends ComponentProps<"div"> {
  "aria-label"?: string;
  /**
   * Link tabs, for pages that are each their own route: the row is a `<nav>` of links instead of a tablist (each Tab
   * needs `href`), the one whose value is the Tabs value is `aria-current="page"` and carries the indicator. There are
   * no panels and no arrow keys: Tab moves between the links, as on any navigation (WAI-ARIA APG: tabs that load a new
   * page are links, not a tab widget).
   */
  links?: boolean;
  /** Link tabs: renders each link (your router's), as AppShell's `renderLink`. Default: the AppShell's, else a plain <a>. */
  renderLink?: RenderLink;
  /**
   * A horizontal row that overflows gets a button over each faded edge that scrolls it by most of its width. For the
   * pointer only (hidden from assistive technology and the Tab order: the arrow keys already reach every tab). The row
   * is then wrapped in a `.tabs-scroller`, which takes its place in the layout.
   */
  scrollButtons?: boolean;
}

interface ListContextValue { links: boolean; renderLink?: RenderLink }
const ListContext = createContext<ListContextValue>({ links: false });

const ARROW = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

/** The underlined tab row. Scrolls sideways when it does not fit (a vertical one up and down); only the hidden side fades. */
function TabsList({ links: linksProp, renderLink, scrollButtons, className, children, ref, onKeyDown, onPointerOver, onPointerLeave, onScroll, ...rest }: TabsListProps) {
  const ctx = useTabs("Tabs.List");
  const links = linksProp ?? !!renderLink;
  const vertical = ctx.orientation === "vertical";
  const row = useRef<HTMLDivElement>(null);
  const rowRef = useMergedRefs(row, ref);
  // A row of links never picks a tab on its own: the value is the current page, and a page that isn't one of them
  // leaves the indicator hidden.
  useIndicator(row, ctx.value, links ? null : ctx, { scroll: true });
  const props = {
    ref: rowRef,
    className: cx("tabs-list", className),
    "data-orientation": vertical ? "vertical" : undefined,
    onPointerOver: (e: PointerEvent<HTMLDivElement>) => {
      onPointerOver?.(e);
      const t = (e.target as Element).closest<HTMLElement>(".tab");
      if (t && e.currentTarget.contains(t) && !(t as HTMLButtonElement).disabled && t.getAttribute("aria-disabled") !== "true") hover(e.currentTarget, t);
    },
    onPointerLeave: (e: PointerEvent<HTMLDivElement>) => { onPointerLeave?.(e); hover(e.currentTarget, null); },
    onScroll: (e: UIEvent<HTMLDivElement>) => { onScroll?.(e); edges(e.currentTarget); },
  };
  const list = links ? (
    <nav {...(rest as ComponentProps<"nav">)} {...props} ref={rowRef as Ref<HTMLElement>} onKeyDown={onKeyDown}>
      <ListContext value={{ links, renderLink }}>{children}</ListContext>
    </nav>
  ) : (
    <div
      role="tablist"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented && arrowKey(e.currentTarget, e.key, (t) => ctx.select(t.dataset.value!), ctx.activation === "manual")) e.preventDefault();
      }}
      {...rest}
      {...props}
    >
      {children}
    </div>
  );
  if (!scrollButtons || vertical) return list;
  const button = (side: "left" | "right") => (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      className="tabs-scroll"
      data-side={side}
      // The pointer's: focus stays where it was.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => row.current && scrollRow(row.current, side)}
    >
      {ARROW(side === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6")}
    </button>
  );
  return <div className="tabs-scroller">{button("left")}{list}{button("right")}</div>;
}

export interface TabProps extends Omit<ComponentProps<"button">, "value"> {
  value: string;
  /** Leading icon (an <svg>); takes the accent colour while selected. */
  icon?: ReactNode;
  /** A count or short label after the text. A number is formatted and ticks in when it changes. */
  badge?: ReactNode;
  /** In a link row (`Tabs.List links`): where it goes. It renders an `<a>` (or the list's `renderLink`). */
  href?: string;
  /** This link only: overrides the list's `renderLink`. */
  renderLink?: RenderLink;
}

const count = (n: number, lang: string) => {
  try {
    return n.toLocaleString(lang || "ko-KR");
  } catch {
    return n.toLocaleString("ko-KR"); // a malformed tag
  }
};

function Badge({ children }: { children: ReactNode }) {
  const span = useRef<HTMLSpanElement>(null);
  const prev = useRef(children);
  // LocaleProvider's, else `<html lang>`, not the runtime's default locale: the server's would differ from the browser's.
  const lang = useIntlLocale(undefined, true);
  useEffect(() => {
    const was = prev.current;
    prev.current = children;
    // Only a count or text that changed ticks: an element badge is a new object on every render of its parent.
    const text = (v: ReactNode) => typeof v === "string" || typeof v === "number";
    if (was === children || !text(was) || !text(children)) return;
    if (span.current && !still()) animateOnce(span.current, "tick", [{ opacity: 0, translate: "0 -6px" }, { opacity: 1, translate: "0 0" }], { duration: duration("--dur"), easing: easing("--ease-out") });
  }, [children]);
  return <span className="tab-badge"><span ref={span}>{typeof children === "number" ? count(children, lang) : children}</span></span>;
}

/** The selected value, claiming `candidate` for the first enabled tab while nothing is selected yet. */
const current = (ctx: TabsContextValue, candidate?: string) => {
  if (ctx.value === undefined && candidate !== undefined) ctx.first.current ??= candidate;
  return ctx.value ?? ctx.first.current;
};

/** The id a Tab or Panel renders with: its own (registered with the root), else the generated one. */
function usePartId(ctx: TabsContextValue, kind: Kind, value: string, given: string | undefined) {
  const { own } = ctx;
  useLayoutEffect(() => (given ? own(kind, value, given) : undefined), [own, kind, value, given]);
  return given ?? ctx.id(kind, value);
}

/** A plain click, the kind a link follows in this tab: not one that opens a new tab or window, or a download. */
const plain = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function TabsTab({ value, icon, badge, href, renderLink, id, disabled, className, children, onClick, ...rest }: TabProps) {
  const ctx = useTabs("Tabs.Tab");
  const list = useContext(ListContext);
  const shell = useShell();
  const link = list.links || href !== undefined;
  // Link tabs: the current page is whichever matches the value; nothing is claimed while the value matches none.
  const selected = (link ? ctx.value : current(ctx, disabled ? undefined : value)) === value;
  const partId = usePartId(ctx, "tab", value, id);
  const content = (
    <>
      {icon}
      {children}
      {/* The space keeps the name "팀원 12", not "팀원12"; flex layout drops it. */}
      {badge !== undefined && badge !== null && badge !== false && <>{" "}<Badge>{badge}</Badge></>}
    </>
  );
  if (link) {
    const props = {
      ...(rest as Omit<ComponentProps<"a">, "href">),
      ref: rest.ref as unknown as Ref<HTMLAnchorElement>,
      id,
      "aria-current": selected ? ("page" as const) : undefined,
      "data-value": value,
      className: cx("tab", className),
      onClick: (e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e as unknown as MouseEvent<HTMLButtonElement>);
        if (disabled) return e.preventDefault();
        // The router (or the browser) goes there; the value follows at once, so the indicator moves with the click.
        if (!e.defaultPrevented && plain(e)) ctx.select(value);
      },
      children: content,
    };
    // A link that can't be followed: no href (no navigation, no "open in new tab"), announced as a disabled link.
    if (disabled || href === undefined) return <a {...props} role="link" aria-disabled={disabled || undefined} />;
    const render = renderLink ?? list.renderLink ?? shell?.renderLink;
    return render ? render({ ...props, href }) : <a {...props} href={href} />;
  }
  return (
    <button
      type="button"
      role="tab"
      id={partId}
      disabled={disabled}
      aria-controls={ctx.id("panel", value)}
      aria-selected={selected}
      tabIndex={selected || ctx.stop === value ? 0 : -1}
      data-value={value}
      className={cx("tab", className)}
      onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) ctx.select(value); }}
      {...rest}
    >
      {content}
    </button>
  );
}

/** The frame that holds the panels and eases between their heights. Panels only animate when they sit directly in it. */
function TabsPanels({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("tab-panels", className)} {...rest} />;
}

export interface TabPanelProps extends ComponentProps<"div"> {
  value: string;
}

/** A panel; its direct children fill in one after another when it is shown. Stays mounted while hidden. */
function TabsPanel({ value, id, className, children, ...rest }: TabPanelProps) {
  const ctx = useTabs("Tabs.Panel");
  const active = current(ctx) === value;
  return (
    <div
      role="tabpanel"
      id={usePartId(ctx, "panel", value, id)}
      aria-labelledby={ctx.id("tab", value)}
      tabIndex={0}
      hidden={!active}
      data-state={active ? "active" : "inactive"}
      className={cx("tab-panel", className)}
      {...rest}
    >
      {/* A SegmentedControl inside a panel is its own toggle group, not a tab list of these tabs. */}
      <TabsContext value={null}>{children}</TabsContext>
    </div>
  );
}

export const Tabs = Object.assign(TabsRoot, { List: TabsList, Tab: TabsTab, Panels: TabsPanels, Panel: TabsPanel });
// Named too: a server component can't dot into a client component (Tabs.List), but it can import TabsList.
export { TabsList, TabsTab, TabsPanels, TabsPanel };

export interface SegmentedOption {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** md: 34px tall (default), sm: 28px. */
  size?: "md" | "sm";
}

/**
 * A grey track with one raised thumb that slides to the chosen segment. Inside <Tabs> it is the tab list (role
 * tablist, arrow keys, panels); on its own it is a toggle group of pressed buttons, e.g. a filter or a range.
 */
export function SegmentedControl({ options, value: controlled, defaultValue, onValueChange, size = "md", className, ref, onKeyDown, onPointerDown, ...rest }: SegmentedControlProps) {
  const tabs = useContext(TabsContext);
  const [inner, setInner] = useState(defaultValue ?? options.find((o) => !o.disabled)?.value);
  const value = tabs ? current(tabs, options.find((o) => !o.disabled)?.value) : (controlled ?? inner);
  const select = (v: string) => {
    if (tabs) return tabs.select(v);
    if (v === value) return;
    if (controlled === undefined) setInner(v);
    onValueChange?.(v);
  };
  const row = useRef<HTMLDivElement>(null);
  const rowRef = useMergedRefs(row, ref);
  useIndicator(row, value, tabs, {});

  // The thumb gives a little while a segment is held down.
  const release = useCallback(() => delete row.current?.dataset.pressing, []);
  useEffect(() => {
    addEventListener("pointerup", release);
    addEventListener("pointercancel", release);
    return () => { removeEventListener("pointerup", release); removeEventListener("pointercancel", release); };
  }, [release]);

  return (
    <div
      ref={rowRef}
      role={tabs ? "tablist" : "group"}
      className={cx("segmented", size === "sm" && "segmented-sm", className)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (tabs && !e.defaultPrevented && arrowKey(e.currentTarget, e.key, (t) => select(t.dataset.value!), tabs.activation === "manual")) e.preventDefault();
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if ((e.target as Element).closest(".segmented-item:not(:disabled)")) e.currentTarget.dataset.pressing = "";
      }}
      {...rest}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            className="segmented-item"
            data-value={o.value}
            disabled={o.disabled}
            onClick={() => select(o.value)}
            {...(tabs
              ? { role: "tab", id: tabs.id("tab", o.value), "aria-controls": tabs.id("panel", o.value), "aria-selected": on, tabIndex: on || tabs.stop === o.value ? 0 : -1 }
              : { "aria-pressed": on })}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
