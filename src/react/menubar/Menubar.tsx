import { useEffect, useLayoutEffect, useRef, type ComponentProps, type PointerEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Menu, type MenuProps } from "../menu/Menu.js";
import { menubarMessages } from "./messages.js";

/** The bar's buttons, in order (a disabled one is passed over). */
const triggers = (bar: HTMLElement) =>
  [...bar.querySelectorAll<HTMLButtonElement>(":scope > .menubar-menu > .menubar-trigger")].filter((t) => !t.disabled);
/** A trigger's menu (the popover its `popovertarget` names). */
const panelOf = (t: HTMLElement) => {
  const id = t.getAttribute("popovertarget");
  return id ? (t.ownerDocument.getElementById(id) as (HTMLElement & { showPopover(o?: { source?: HTMLElement }): void }) | null) : null;
};
const isOpen = (t: HTMLElement) => !!panelOf(t)?.matches(":popover-open");

export interface MenubarProps extends ComponentProps<"div"> {
  /** Arrow keys between the menus wrap from the last to the first (default true). */
  loop?: boolean;
  /** The bar's name (default "메뉴 막대" / "Menu bar"); give one that says what it is for ("편집기"). Ignored when
   * aria-labelledby is given. */
  "aria-label"?: string;
}

/**
 * A row of menu buttons (WAI-ARIA APG menubar), as at the top of an editor: File, Edit, View. Each `Menubar.Menu` is a
 * Stratum `Menu` (its rows are `Menu.Item`, `Menu.CheckboxItem`, `Menu.Sub` …), opened from its button in the bar.
 * One Tab stop: ←/→ (mirrored right to left) and Home/End move between the buttons, ↓/↑/Enter/Space open a menu. While
 * one is open, ←/→ inside it move to the menu beside it, open (a submenu's row → opens the submenu instead, and ← in a
 * submenu closes it first), and the pointer resting on another button opens that one at once.
 */
function MenubarRoot({ loop = true, className, children, ref, onKeyDown, onFocus, ...rest }: MenubarProps) {
  const root = useRef<HTMLDivElement>(null);
  const refs = useMergedRefs(root, ref);
  const last = useRef<HTMLElement | null>(null);

  // The Tab stop lives on the buttons' tabindex, written here (as Toolbar does): the button focused last, else the first.
  const sync = () => {
    const bar = root.current;
    if (!bar) return;
    const list = triggers(bar);
    const stop = last.current && list.includes(last.current as HTMLButtonElement) ? last.current : list[0];
    for (const t of list) {
      const want = t === stop ? "0" : "-1";
      if (t.getAttribute("tabindex") !== want) t.setAttribute("tabindex", want);
    }
  };
  useLayoutEffect(sync);
  useEffect(() => {
    const bar = root.current;
    if (!bar || typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(() => sync());
    mo.observe(bar, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
    return () => mo.disconnect();
  }, []);

  /** Moves to the button `step` away from `from` (wrapping when `loop`); `open` opens its menu too. */
  const move = (bar: HTMLElement, from: HTMLElement, to: number | "first" | "last", open: boolean) => {
    const list = triggers(bar);
    if (!list.length) return false;
    const at = list.indexOf(from as HTMLButtonElement);
    let i = to === "first" ? 0 : to === "last" ? list.length - 1 : at + to;
    if (i < 0 || i >= list.length) {
      if (!loop) return false;
      i = (i + list.length) % list.length;
    }
    const next = list[i]!;
    // Focus first: the menu that opens then starts on its first row with the keyboard ring (focus came by key), and
    // the one closing (light-dismissed by the new one) has nowhere to hand focus back to.
    next.focus();
    if (open && !isOpen(next)) panelOf(next)?.showPopover({ source: next });
    return true;
  };

  const m = useMessages(menubarMessages);
  const label = rest["aria-labelledby"] ? rest["aria-label"] : (rest["aria-label"] ?? m.label);
  return (
    <div
      ref={refs}
      role="menubar"
      className={cx("menubar", className)}
      {...rest}
      aria-label={label}
      onFocus={(e) => {
        onFocus?.(e);
        const t = e.target as HTMLElement;
        if (t.matches(".menubar-trigger") && t.closest(".menubar") === e.currentTarget) {
          last.current = t;
          sync();
        }
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        // A row's own keys come first: a submenu's row opens on →, a submenu closes on ←.
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
        const bar = e.currentTarget, t = e.target as HTMLElement;
        const menu = t.closest<HTMLElement>(".menubar-menu");
        if (!menu || menu.parentElement !== bar) return;
        const trigger = menu.querySelector<HTMLElement>(":scope > .menubar-trigger")!;
        const step = inlineStep(e.key, bar);
        if (t === trigger) {
          const to = step || (e.key === "Home" ? "first" : e.key === "End" ? "last" : 0);
          if (to && move(bar, trigger, to, false)) e.preventDefault();
          return;
        }
        // Inside an open menu (or one of its submenus): ←/→ go to the menu beside it, open.
        if (step && move(bar, trigger, step, true)) e.preventDefault();
      }}
    >
      {children}
    </div>
  );
}

export interface MenubarMenuProps extends Omit<MenuProps, "trigger"> {
  /** The button's text in the bar ("파일"). */
  label: ReactNode;
  /** The button can't be pressed, and the arrow keys pass it over. */
  disabled?: boolean;
  /** The bar button's own class (the menu panel takes `className`). */
  triggerClassName?: string;
}

/**
 * One menu of the bar: its button (`role="menuitem"`, `aria-haspopup="menu"`) and a Stratum `Menu` (the other props,
 * `className` and `style` included, are the Menu's). The children are the menu's rows.
 */
function MenubarMenu({ label, disabled, triggerClassName, children, ...menu }: MenubarMenuProps) {
  const enter = (e: PointerEvent<HTMLButtonElement>) => {
    const t = e.currentTarget, bar = t.closest<HTMLElement>(".menubar");
    if (e.pointerType === "touch" || t.disabled || !bar || isOpen(t)) return;
    // Another menu of this bar is open: this one takes over at once (opening it light-dismisses the other).
    if (triggers(bar).some((x) => x !== t && isOpen(x))) panelOf(t)?.showPopover({ source: t });
  };
  return (
    <div role="none" className="menubar-menu">
      <Menu
        {...menu}
        trigger={
          <button type="button" role="menuitem" disabled={disabled} className={cx("menubar-trigger", triggerClassName)} onPointerEnter={enter}>
            {label}
          </button>
        }
      >
        {children}
      </Menu>
    </div>
  );
}

export const Menubar = Object.assign(MenubarRoot, { Menu: MenubarMenu });
// Named too: a server component can't dot into a client component (Menubar.Menu), but it can import MenubarMenu.
export { MenubarMenu };
