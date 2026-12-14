import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { duration, reducedMotion, replayClass } from "../internal/motion.js";
import { returnFocus } from "../internal/focus.js";
import { useMergedRefs } from "../internal/refs.js";
import { useControllable } from "../internal/controllable.js";
import { holdExit, placeBeside, renderTrigger, useAnchored, type OpenProps, type PlacementProps, type Trigger } from "../popover/place.js";
import { menuMessages } from "./messages.js";

type Select = (item: HTMLElement, onSelect?: () => void) => void;
/** The whole menu, from its root: a pick closes all of it (submenus too); a toggle that keeps it open only blinks. */
interface Tree {
  select: Select;
  toggled: (item: HTMLElement) => void;
  closeAll: () => void;
}
const MenuContext = createContext<Tree>({ select: () => {}, toggled: () => {}, closeAll: () => {} });
const RadioContext = createContext<{ value?: string; set: (v: string) => void } | null>(null);

const ROWS = ".menu-item, .menu-label, .menu-sep";
const ITEMS = ".menu-item:not(:disabled)";
/** How long the pointer rests on a submenu's row before the submenu opens. */
const HOVER_OPEN = 150;
/** How long the pointer may cross other rows on its way into an open submenu before they take over. */
const GRACE = 300;
// Groups this module named from a Label (an aria-labelledby set by hand is left alone).
const labelled = new WeakSet<Element>();
export { matchesTypeahead } from "../internal/typeahead.js";

const rtl = (el: Element) => getComputedStyle(el).direction === "rtl";
const hlOf = (item: Element) => item.closest(".menu-inner")?.querySelector<HTMLElement>(":scope > .menu-hl") ?? null;

const PHONE = "(max-width: 520px)";
const hasMatchMedia = () => typeof matchMedia === "function";
const subscribePhone = (cb: () => void) => {
  if (!hasMatchMedia()) return () => {};
  const q = matchMedia(PHONE);
  q.addEventListener?.("change", cb);
  return () => q.removeEventListener?.("change", cb);
};
/** The bottom-sheet width (popover.css). False on the server and where matchMedia is missing. */
const usePhone = () => useSyncExternalStore(subscribePhone, () => hasMatchMedia() && !!matchMedia(PHONE).matches, () => false);

/** A submenu as the panel it opens from sees it (found by its row). */
interface SubApi {
  trigger: () => HTMLElement | null;
  panel: () => HTMLElement | null;
  isOpen: () => boolean;
  /** Opens it; with `focus`, moves into its first (or last) row. */
  open: (focus?: "first" | "last", kbd?: boolean) => void;
  close: () => void;
}
const subs = new WeakMap<Element, SubApi>();

type Point = { x: number; y: number };
const side = (p: Point, a: Point, b: Point) => (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
/** Whether the pointer, moving from `from` to `to`, is heading for the submenu: `to` lies in the triangle between
 * `from` and the submenu's edge nearest its row (the "safe triangle"). */
function heading(from: Point, to: Point, sub: SubApi) {
  const p = sub.panel(), t = sub.trigger();
  if (!p || !t) return false;
  const r = p.getBoundingClientRect();
  if (!r.height) return false;
  const x = r.left >= t.getBoundingClientRect().left ? r.left : r.right;
  const b = { x, y: r.top }, c = { x, y: r.bottom };
  const d = [side(to, from, b), side(to, b, c), side(to, c, from)];
  return !(d.some((v) => v < 0) && d.some((v) => v > 0));
}

/** One panel's rows (the root menu's, or a submenu's): its gliding highlight, keys, typeahead and pointer. */
interface Rows {
  innerRef: RefObject<HTMLDivElement | null>;
  hlRef: RefObject<HTMLDivElement | null>;
  items: () => HTMLElement[];
  current: (item: HTMLElement | null | undefined, kbd?: boolean) => void;
  openSub: () => SubApi | undefined;
  navigate: (e: ReactKeyboardEvent) => boolean;
  reset: () => void;
  pointerMove: (e: ReactPointerEvent) => void;
  pointerLeave: () => void;
}
const PanelContext = createContext<Rows | null>(null);

function useRows(panelRef: RefObject<HTMLDivElement | null>, id: string): Rows {
  const innerRef = useRef<HTMLDivElement>(null);
  const hlRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const hover = useRef<{ open?: number; grace?: number; last: Point | null }>({ last: null });

  // This panel's own rows: those of a submenu inside it belong to the submenu.
  const own = (sel: string) => [...(innerRef.current?.querySelectorAll<HTMLElement>(sel) ?? [])].filter((x) => x.closest(".menu") === panelRef.current);
  const items = () => own(ITEMS);
  const openSub = () => own(".menu-subtrigger").map((t) => subs.get(t)).find((s) => s?.isOpen());

  // Moves the highlight (and focus) to an item; `kbd` adds the accent ring keyboard focus shows.
  const current = (item: HTMLElement | null | undefined, kbd = false) => {
    const hl = hlRef.current;
    own("[data-current]").forEach((x) => x.removeAttribute("data-current"));
    if (!hl) return;
    if (!item) return hl.removeAttribute("data-on");
    item.setAttribute("data-current", "");
    item.focus({ preventScroll: true });
    if (kbd) item.scrollIntoView?.({ block: "nearest" });
    // The first highlight appears in place; later ones glide from the previous row.
    const first = !hl.hasAttribute("data-on");
    hl.toggleAttribute("data-jump", first);
    hl.style.translate = `0 ${item.offsetTop}px`;
    hl.style.height = `${item.offsetHeight}px`;
    hl.setAttribute("data-on", "");
    hl.dataset.tone = item.dataset.tone ?? "";
    hl.toggleAttribute("data-kbd", kbd);
    if (first) requestAnimationFrame(() => hl.removeAttribute("data-jump"));
    // Another row of this panel: a submenu open from here closes (after focus has left it, so it doesn't call focus back).
    const sub = openSub();
    if (sub && sub.trigger() !== item) sub.close();
  };

  const navigate = (e: ReactKeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      current(list[(i + list.length) % list.length], true);
      return true;
    };
    if (e.key === "ArrowDown") return go(at + 1);
    if (e.key === "ArrowUp") return go(at < 0 ? -1 : at - 1);
    if (e.key === "Home") return go(0);
    if (e.key === "End") return go(list.length - 1);
    // Typeahead: letters typed within 600ms build a prefix; the search starts after the current row.
    if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = performance.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const fits = (x: HTMLElement) => matchesTypeahead(x.querySelector(".menu-item-label")?.textContent ?? "", typed.current.text);
      const hit = list.find((x, i) => i > at && fits(x)) ?? list.find(fits);
      if (hit) current(hit, true);
      return true;
    }
    return false;
  };

  // The row under the pointer takes the highlight; a submenu's row opens it after a short rest (not for touch, which
  // has no hover: a tap opens it).
  const hoverRow = (it: HTMLElement | null, pointerType: string) => {
    clearTimeout(hover.current.open);
    if (!it) return;
    if (!it.hasAttribute("data-current")) current(it);
    const sub = subs.get(it);
    if (sub && !sub.isOpen() && pointerType !== "touch") hover.current.open = window.setTimeout(() => sub.open(), HOVER_OPEN);
  };
  const pointerMove = (e: ReactPointerEvent) => {
    const h = hover.current, target = e.target as Element;
    clearTimeout(h.grace);
    // In a submenu of this panel: the pointer made it there.
    if (target.closest(".menu") !== panelRef.current) {
      clearTimeout(h.open);
      h.last = null;
      return;
    }
    const it = target.closest<HTMLElement>(ITEMS);
    const from = h.last, to = { x: e.clientX, y: e.clientY };
    h.last = to;
    // On its way across other rows into the open submenu: they wait, and take over only if the pointer stays.
    const sub = openSub(), type = e.pointerType;
    if (sub && it !== sub.trigger() && from && heading(from, to, sub)) {
      h.grace = window.setTimeout(() => hoverRow(it, type), GRACE);
      return;
    }
    hoverRow(it, type);
  };
  const pointerLeave = () => {
    const h = hover.current;
    clearTimeout(h.grace);
    clearTimeout(h.open);
    h.last = null;
    // A submenu open from here keeps its row lit.
    if (!openSub()) current(null);
  };
  const reset = () => void (typed.current.text = "");

  useLayoutEffect(() => {
    // Row order for the entrance stagger, whatever the nesting (groups, fragments).
    own(ROWS).forEach((row, i) => row.style.setProperty("--i", String(i)));
    // A group without a name of its own is named by the Label just before it, or the one it starts with.
    own(".menu-group[role=group]").forEach((group, i) => {
      if (!labelled.has(group) && (group.hasAttribute("aria-label") || group.hasAttribute("aria-labelledby"))) return;
      const first = group.firstElementChild;
      const label = first?.matches(".menu-label") ? first : group.previousElementSibling?.matches(".menu-label") ? group.previousElementSibling : null;
      if (!label || group.hasAttribute("aria-label")) {
        labelled.delete(group);
        return void group.removeAttribute("aria-labelledby");
      }
      if (!label.id) label.id = `${id}-group${i}`;
      group.setAttribute("aria-labelledby", label.id);
      labelled.add(group);
    });
  });
  useEffect(() => () => {
    clearTimeout(hover.current.open);
    clearTimeout(hover.current.grace);
  }, []);

  return { innerRef, hlRef, items, current, openSub, navigate, reset, pointerMove, pointerLeave };
}

export interface MenuProps extends Omit<ComponentProps<"div">, "children">, OpenProps, PlacementProps {
  /** The button that opens the menu: an element (it receives the popover props and ref) or a render function. */
  trigger: Trigger;
  /** Which side of the trigger it opens on (default "bottom"); it flips when that side lacks room. */
  side?: PlacementProps["side"];
  /** Which edge of the trigger the menu lines up with (default "start"), or its centre. */
  align?: PlacementProps["align"];
  children: ReactNode;
}

/**
 * A menu button's menu (WAI-ARIA menu pattern) on a native `popover="auto"`: one popover per trigger, toggled by the
 * browser. One highlight glides between rows; a pick blinks it, then the menu closes and focus returns to the trigger.
 * Submenus (`Menu.Sub`) are popovers nested inside it, so the browser's popover stack closes them with it.
 */
export function Menu({ trigger, side = "bottom", align = "start", sideOffset, alignOffset, arrow = false, children, open, defaultOpen, onOpenChange, id: idProp, ref, className, onKeyDown, ...rest }: MenuProps) {
  const via = useRef<"first" | "last" | null>(null);
  const picking = useRef(0);

  const { id, panelRef, triggerRef, openRef, triggerProps } = useAnchored({ side, align, sideOffset, alignOffset, arrow }, (now, panel) => {
    rows.reset();
    if (!now) return rows.current(null);
    if (!panel.contains(document.activeElement)) moveIn();
  }, { id: idProp, open, defaultOpen, onOpenChange });
  const rows = useRows(panelRef, id);
  // Focus the starting row: the last one (ArrowUp), else the checked radio, else the first.
  const moveIn = () => {
    const list = rows.items();
    const start = via.current === "last" ? list.at(-1) : (list.find((x) => x.matches("[role=menuitemradio][aria-checked=true]")) ?? list[0]);
    rows.current(start, via.current !== null || !!triggerRef.current?.matches(":focus-visible"));
    via.current = null;
  };

  const named = !!(rest["aria-label"] || rest["aria-labelledby"]);
  useLayoutEffect(() => {
    // Named by the trigger, whatever id it ended up with (its own, or ours), unless it was given a name of its own.
    const panel = panelRef.current, label = triggerRef.current?.id;
    if (!named && label) panel?.setAttribute("aria-labelledby", label);
    else if (!rest["aria-labelledby"]) panel?.removeAttribute("aria-labelledby");
  });

  // Arrow keys on the trigger open the menu and move straight in.
  useEffect(() => {
    const t = triggerRef.current;
    if (!t) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      via.current = e.key === "ArrowUp" ? "last" : "first";
      if (openRef.current) return rows.current(via.current === "last" ? rows.items().at(-1) : rows.items()[0], true);
      (panelRef.current?.showPopover as (o?: { source?: HTMLElement }) => void)?.call(panelRef.current, { source: t });
      // Move in now rather than on the (async) toggle event, so keys typed right after land in the menu.
      if (!panelRef.current?.contains(document.activeElement)) moveIn();
    };
    t.addEventListener("keydown", key);
    return () => t.removeEventListener("keydown", key);
  });
  useEffect(() => () => clearTimeout(picking.current), []);

  const select: Select = (item, onSelect) => {
    if (picking.current) return;
    const finish = () => {
      picking.current = 0;
      // Focus comes back only from the menu (or from nowhere): a field clicked elsewhere during the blink keeps it.
      // (WebKit drops focus from a hidden panel onto a modal dialog around it: that is nowhere too.)
      const active = document.activeElement, panel = panelRef.current;
      const ours = !active || active === document.body || active === triggerRef.current || !!panel?.contains(active) || (active.matches("dialog") && !!panel && active.contains(panel));
      if (openRef.current) panelRef.current?.hidePopover();
      if (ours) returnFocus(triggerRef.current);
      onSelect?.();
    };
    // The blink plays in the panel the item is in (a submenu's own highlight).
    const hl = hlOf(item);
    if (reducedMotion() || !hl) return finish();
    // Show what was picked: the highlight blinks once (and a tick moves), then the menu leaves.
    replayClass(hl, "menu-hl-flash");
    picking.current = window.setTimeout(finish, duration(item.matches("[role=menuitemradio], [role=menuitemcheckbox]") ? "--dur" : "--dur-fast") + 40);
  };
  const tree: Tree = {
    select,
    // A toggle that keeps the menu open: the same blink, and the menu stays.
    toggled: (item) => {
      const hl = hlOf(item);
      if (hl && !reducedMotion()) replayClass(hl, "menu-hl-flash");
    },
    closeAll: () => {
      if (openRef.current) panelRef.current?.hidePopover();
    },
  };

  const keyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    // A submenu's keys are its own.
    if (e.defaultPrevented || (e.target as Element).closest(".menu") !== panelRef.current) return;
    if (rows.navigate(e)) return;
    if (e.key === "Tab") return panelRef.current?.hidePopover();
    // Escape from this level closes it all: an open submenu goes first, so the browser's Escape then closes this one.
    if (e.key === "Escape") rows.openSub()?.close();
  };
  const setPanel = useMergedRefs(panelRef, ref);

  return (
    <>
      {renderTrigger(trigger, { ...triggerProps, "aria-haspopup": "menu" })}
      <div
        ref={setPanel}
        id={id}
        popover="auto"
        role="menu"
        className={cx("menu", className)}
        onKeyDown={keyDown}
        data-arrow={arrow ? "" : undefined}
        {...rest}
      >
        <div ref={rows.innerRef} className="menu-inner" onPointerMove={rows.pointerMove} onPointerLeave={rows.pointerLeave}>
          <div ref={rows.hlRef} className="menu-hl" aria-hidden />
          <MenuContext value={tree}>
            <PanelContext value={rows}>{children}</PanelContext>
          </MenuContext>
        </div>
        {arrow && <span className="popover-arrow" aria-hidden />}
      </div>
    </>
  );
}

export interface MenuItemProps extends Omit<ComponentProps<"button">, "onSelect"> {
  /** Leading icon (an <svg>, 18px). */
  icon?: ReactNode;
  /** A shortcut hint shown on the right ("⌘E"); hidden on the phone sheet. */
  shortcut?: string;
  tone?: "danger";
  /** Runs after the menu has closed and focus is back on the trigger. */
  onSelect?: () => void;
}

function MenuItem({ icon, shortcut, tone, onSelect, onClick, className, children, ...rest }: MenuItemProps) {
  const { select } = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      data-tone={tone}
      className={cx("menu-item", className)}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) select(e.currentTarget, onSelect);
      }}
      {...rest}
    >
      {icon}
      <span className="menu-item-label">{children}</span>
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
}

export interface MenuRadioGroupProps extends Omit<ComponentProps<"div">, "defaultValue"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

function MenuRadioGroup({ value, defaultValue, onValueChange, className, ...rest }: MenuRadioGroupProps) {
  const [own, setOwn] = useState(defaultValue);
  const current = value ?? own;
  const set = (v: string) => {
    setOwn(v);
    onValueChange?.(v);
  };
  return (
    <RadioContext value={{ value: current, set }}>
      <div role="group" className={cx("menu-group", className)} {...rest} />
    </RadioContext>
  );
}

const Check = () => (
  <svg className="menu-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export interface MenuRadioItemProps extends Omit<ComponentProps<"button">, "value" | "onSelect"> {
  value: string;
  icon?: ReactNode;
  /** Close the menu after the pick (the default). With false the menu stays open and the tick just moves. */
  closeOnSelect?: boolean;
}

function MenuRadioItem({ value, icon, closeOnSelect = true, onClick, className, children, ...rest }: MenuRadioItemProps) {
  const { select, toggled } = useContext(MenuContext);
  const group = useContext(RadioContext);
  return (
    <button
      type="button"
      role="menuitemradio"
      tabIndex={-1}
      aria-checked={group?.value === value}
      className={cx("menu-item", className)}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        group?.set(value);
        if (closeOnSelect) select(e.currentTarget);
        else toggled(e.currentTarget);
      }}
      {...rest}
    >
      {icon}
      <span className="menu-item-label">{children}</span>
      <Check />
    </button>
  );
}

export interface MenuCheckboxItemProps extends Omit<ComponentProps<"button">, "onSelect"> {
  /** Controlled: the parent owns the state and updates it from onCheckedChange. */
  checked?: boolean;
  /** Uncontrolled: checked on first render. */
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Close the menu after toggling, as a pick does. By default it stays open, so several can be toggled in a row. */
  closeOnSelect?: boolean;
  icon?: ReactNode;
}

/** An on/off row (`menuitemcheckbox`): its tick is RadioItem's. Toggling blinks the highlight and keeps the menu open. */
function MenuCheckboxItem({ checked, defaultChecked = false, onCheckedChange, closeOnSelect = false, icon, onClick, className, children, ...rest }: MenuCheckboxItemProps) {
  const { select, toggled } = useContext(MenuContext);
  const [on, set] = useControllable(checked, defaultChecked, onCheckedChange);
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      tabIndex={-1}
      aria-checked={on}
      className={cx("menu-item", className)}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        set(!on);
        if (closeOnSelect) select(e.currentTarget);
        else toggled(e.currentTarget);
      }}
      {...rest}
    >
      {icon}
      <span className="menu-item-label">{children}</span>
      <Check />
    </button>
  );
}

interface Sub {
  id: string;
  /** The row's and the rows' ids, which point at each other: ours, or an `id` either was given. */
  triggerId: string;
  contentId: string;
  /** Called by SubTrigger and SubContent with the `id` they were given (undefined: none). */
  name: (part: "trigger" | "content", id: string | undefined) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  rows: RefObject<Rows | null>;
  api: SubApi;
}
const SubContext = createContext<Sub | null>(null);
const useSub = (part: string) => {
  const sub = useContext(SubContext);
  if (!sub) throw new Error(`Menu.${part} goes inside Menu.Sub.`);
  return sub;
};

/**
 * A submenu: `Menu.SubTrigger` (its row in this menu) and `Menu.SubContent` (its rows), side by side. It opens beside its
 * row toward the inline end (flipping where there is no room), from ArrowRight (ArrowLeft in RTL), Enter, Space, a click,
 * or the pointer resting on the row; ArrowLeft (ArrowRight in RTL) or Escape closes it. On the phone sheet it is a sheet
 * of its own over the menu, with a back row on top.
 */
function MenuSub({ children }: { children: ReactNode }) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const rows = useRef<Rows>(null);
  const [open, setOpen] = useState(false);
  const [api] = useState<SubApi>(() => ({
    trigger: () => triggerRef.current,
    panel: () => panelRef.current,
    isOpen: () => !!panelRef.current?.matches(":popover-open"),
    open(focus, kbd = false) {
      const p = panelRef.current, t = triggerRef.current;
      // Only from a menu that is still open (a hover timer can outlive it).
      if (!p || !t || !t.closest(".menu")?.matches(":popover-open")) return;
      if (!p.matches(":popover-open")) p.showPopover();
      if (!focus) return;
      const list = rows.current?.items() ?? [];
      rows.current?.current(focus === "last" ? list.at(-1) : (list.find((x) => !x.matches(".menu-back")) ?? list[0]), kbd);
    },
    close() {
      if (panelRef.current?.matches(":popover-open")) panelRef.current.hidePopover();
    },
  }));
  useLayoutEffect(() => {
    const t = triggerRef.current;
    if (!t) return;
    subs.set(t, api);
    return () => void subs.delete(t);
  });
  const [given, setGiven] = useState<{ trigger?: string; content?: string }>({});
  const [name] = useState(() => (part: "trigger" | "content", v: string | undefined) =>
    setGiven((g) => (g[part] === v ? g : { ...g, [part]: v })));
  const triggerId = given.trigger ?? `${id}t`, contentId = given.content ?? id;
  return <SubContext value={{ id, triggerId, contentId, name, open, setOpen, triggerRef, panelRef, rows, api }}>{children}</SubContext>;
}

/** Tells the submenu the `id` its row or its rows were given, so the other part points at it. */
function useGivenId(sub: Sub, part: "trigger" | "content", id: string | undefined) {
  useLayoutEffect(() => {
    sub.name(part, id);
    return () => sub.name(part, undefined);
  }, [sub.name, part, id]);
}

export interface MenuSubTriggerProps extends ComponentProps<"button"> {
  /** Leading icon (an <svg>, 18px). */
  icon?: ReactNode;
}

/** The row that opens a submenu (`aria-haspopup="menu"`); an arrow at its end points where the submenu opens. */
function MenuSubTrigger({ icon, className, children, onClick, onKeyDown, onPointerDown, ref, id, ...rest }: MenuSubTriggerProps) {
  const sub = useSub("SubTrigger");
  useGivenId(sub, "trigger", id);
  const pointer = useRef("");
  const setRef = useMergedRefs(sub.triggerRef, ref);
  return (
    <button
      ref={setRef}
      type="button"
      role="menuitem"
      tabIndex={-1}
      id={id ?? sub.triggerId}
      aria-haspopup="menu"
      aria-expanded={sub.open}
      aria-controls={sub.contentId}
      // An invoker of the submenu: a click on it doesn't light-dismiss the open submenu, and never toggles it shut.
      popoverTarget={sub.contentId}
      popoverTargetAction="show"
      className={cx("menu-item menu-subtrigger", className)}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        pointer.current = e.pointerType;
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if (e.key !== (rtl(e.currentTarget) ? "ArrowLeft" : "ArrowRight") && e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        sub.api.open("first", true);
      }}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        // A mouse click opens it and leaves focus on the row, as resting there does; a tap (the phone sheet), a screen
        // reader's click or a script's goes into it.
        const mouse = e.detail > 0 && pointer.current !== "" && pointer.current !== "touch";
        pointer.current = "";
        sub.api.open(mouse ? undefined : "first");
      }}
      {...rest}
    >
      {icon}
      <span className="menu-item-label">{children}</span>
      <svg className="menu-subarrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m9 18 6-6-6-6" />
      </svg>
    </button>
  );
}

export interface MenuSubContentProps extends ComponentProps<"div"> {
  /** The phone sheet's top row, which goes back to the menu the submenu came from. */
  backLabel?: string;
}

/** A submenu's rows: a nested `popover="auto"` menu beside its row, with its own highlight, keys and typeahead. */
function MenuSubContent(props: MenuSubContentProps) {
  const m = useMessages(menuMessages);
  const { backLabel = m.back, className, children, onKeyDown, ref, id, ...rest } = props;
  const sub = useSub("SubContent");
  useGivenId(sub, "content", id);
  const tree = useContext(MenuContext);
  const parent = useContext(PanelContext);
  const phone = usePhone();
  const { panelRef, triggerRef } = sub;
  const rows = useRows(panelRef, sub.id);
  const latest = useRef({ rows, parent, setOpen: sub.setOpen });
  latest.current = { rows, parent, setOpen: sub.setOpen };
  useLayoutEffect(() => void (sub.rows.current = rows));
  const held = useRef<{ timer?: ReturnType<typeof setTimeout>; runs?: Animation[] }>({}).current;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const place = (open: boolean) => {
      const t = triggerRef.current;
      const menu = t?.closest<HTMLElement>(".menu");
      if (!t || !menu) return;
      // Inside a submenu that flipped to the inline start, keep going that way rather than back over the menu before it.
      const flipped = menu.matches(".menu-sub") && !!menu.dataset.side && (menu.dataset.side === "left") !== rtl(t);
      placeBeside(panel, t, open, menu, flipped ? "start" : "end");
    };
    const before = (e: Event & { newState?: string }) => {
      const now = e.newState === "open";
      holdExit(panel, now, held);
      if (!now) return;
      place(false);
      // Opened while the menu it comes from is still growing in (↓, End, ↑, → typed quickly): that menu's box is mid-scale,
      // so the submenu would stay where it was then, over the menu's edge. Place it again once that menu has landed.
      const moving = triggerRef.current?.closest<HTMLElement>(".menu")?.getAnimations?.().filter((a) => a.playState === "running") ?? [];
      if (moving.length) void Promise.all(moving.map((a) => a.finished)).then(() => { if (panel.matches(":popover-open")) place(true); }, () => {});
    };
    const toggle = (e: Event & { newState?: string }) => {
      const now = e.newState === "open";
      const { rows, parent, setOpen } = latest.current;
      setOpen(now);
      rows.reset();
      if (now) return;
      const kbd = !!rows.hlRef.current?.hasAttribute("data-kbd");
      rows.current(null);
      // Closed by Escape (or a click back in the menu it came from): focus that was inside goes back to its row, while
      // that menu is still open. (WebKit drops focus from a hidden panel onto a modal dialog around it.)
      const t = triggerRef.current, active = document.activeElement;
      const lost = !active || active === document.body || panel.contains(active) || (active.matches("dialog") && active.contains(panel));
      if (t && lost && t.closest(".menu")?.matches(":popover-open")) parent?.current(t, kbd);
    };
    // Follows its row while open (the menu scrolled, the window resized); scrolling the submenu itself doesn't count.
    const follow = (e: Event) => {
      if (panel.matches(":popover-open") && !(e.target instanceof Node && panel.contains(e.target))) place(true);
    };
    panel.addEventListener("beforetoggle", before);
    panel.addEventListener("toggle", toggle);
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow);
    return () => {
      clearTimeout(held.timer);
      panel.removeEventListener("beforetoggle", before);
      panel.removeEventListener("toggle", toggle);
      removeEventListener("scroll", follow, { capture: true });
      removeEventListener("resize", follow);
    };
  }, [panelRef, triggerRef, held]);

  // Back to the row it opened from: focus first, so the close doesn't send it anywhere else.
  const back = (kbd: boolean) => {
    const t = triggerRef.current;
    if (t) parent?.current(t, kbd);
    sub.api.close();
  };
  const keyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    const panel = panelRef.current;
    // A deeper submenu's keys are its own.
    if (e.defaultPrevented || !panel || (e.target as Element).closest(".menu") !== panel) return;
    if (rows.navigate(e)) return;
    if (e.key === (rtl(panel) ? "ArrowRight" : "ArrowLeft")) {
      e.preventDefault();
      return back(true);
    }
    if (e.key === "Tab") return tree.closeAll();
    // As at the root: the browser's Escape closes this level, so a deeper open one goes first.
    if (e.key === "Escape") rows.openSub()?.close();
  };
  const setPanel = useMergedRefs(panelRef, ref);

  return (
    <div
      ref={setPanel}
      id={id ?? sub.contentId}
      popover="auto"
      role="menu"
      aria-labelledby={rest["aria-label"] ? undefined : sub.triggerId}
      className={cx("menu menu-sub", className)}
      onKeyDown={keyDown}
      {...rest}
    >
      <div ref={rows.innerRef} className="menu-inner" onPointerMove={rows.pointerMove} onPointerLeave={rows.pointerLeave}>
        <div ref={rows.hlRef} className="menu-hl" aria-hidden />
        {phone && (
          <button type="button" role="menuitem" tabIndex={-1} className="menu-item menu-back" onClick={() => back(false)}>
            <svg className="menu-subarrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span className="menu-item-label">{backLabel}</span>
          </button>
        )}
        <PanelContext value={rows}>{children}</PanelContext>
      </div>
    </div>
  );
}

function MenuLabel({ className, ...rest }: ComponentProps<"div">) {
  return <div role="presentation" className={cx("menu-label", className)} {...rest} />;
}

function MenuSeparator({ className, ...rest }: ComponentProps<"div">) {
  return <div role="separator" className={cx("menu-sep", className)} {...rest} />;
}

/** A chevron for the trigger; it turns over while its menu is open. */
function MenuChevron({ className, ...rest }: ComponentProps<"svg">) {
  return (
    <svg className={cx("menu-chevron", className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

Menu.Item = MenuItem;
Menu.RadioGroup = MenuRadioGroup;
Menu.RadioItem = MenuRadioItem;
Menu.CheckboxItem = MenuCheckboxItem;
Menu.Sub = MenuSub;
Menu.SubTrigger = MenuSubTrigger;
Menu.SubContent = MenuSubContent;
Menu.Label = MenuLabel;
Menu.Separator = MenuSeparator;
Menu.Chevron = MenuChevron;
export { MenuItem, MenuRadioGroup, MenuRadioItem, MenuCheckboxItem, MenuSub, MenuSubTrigger, MenuSubContent, MenuLabel, MenuSeparator, MenuChevron };
