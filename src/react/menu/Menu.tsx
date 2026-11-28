import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { duration, reducedMotion, replayClass } from "../internal/motion.js";
import { returnFocus } from "../internal/focus.js";
import { useMergedRefs } from "../internal/refs.js";
import { renderTrigger, useAnchored, type Align, type OpenProps, type Trigger } from "../popover/place.js";

type Select = (item: HTMLElement, onSelect?: () => void) => void;
const MenuContext = createContext<Select>(() => {});
const RadioContext = createContext<{ value?: string; set: (v: string) => void } | null>(null);

const ROWS = ".menu-item, .menu-label, .menu-sep";
const ITEMS = ".menu-item:not(:disabled)";
// Groups this module named from a Label (an aria-labelledby set by hand is left alone).
const labelled = new WeakSet<Element>();
export { matchesTypeahead } from "../internal/typeahead.js";

export interface MenuProps extends Omit<ComponentProps<"div">, "children">, OpenProps {
  /** The button that opens the menu: an element (it receives the popover props and ref) or a render function. */
  trigger: Trigger;
  /** Which edge of the trigger the menu lines up with. */
  align?: Align;
  children: ReactNode;
}

/**
 * A menu button's menu (WAI-ARIA menu pattern) on a native `popover="auto"`: one popover per trigger, toggled by the
 * browser. One highlight glides between rows; a pick blinks it, then the menu closes and focus returns to the trigger.
 */
export function Menu({ trigger, align = "start", children, open, defaultOpen, onOpenChange, id: idProp, ref, className, onKeyDown, ...rest }: MenuProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const hlRef = useRef<HTMLDivElement>(null);
  const via = useRef<"first" | "last" | null>(null);
  const typed = useRef({ text: "", at: 0 });
  const picking = useRef(0);

  const items = () => [...(innerRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];

  // Moves the highlight (and focus) to an item; `kbd` adds the accent ring keyboard focus shows.
  const current = (item: HTMLElement | null | undefined, kbd = false) => {
    const hl = hlRef.current;
    innerRef.current?.querySelectorAll("[data-current]").forEach((x) => x.removeAttribute("data-current"));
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
  };

  const { id, panelRef, triggerRef, openRef, triggerProps } = useAnchored(align, (now, panel) => {
    typed.current.text = "";
    if (!now) return current(null);
    if (!panel.contains(document.activeElement)) moveIn();
  }, { id: idProp, open, defaultOpen, onOpenChange });
  // Focus the starting row: the last one (ArrowUp), else the checked radio, else the first.
  const moveIn = () => {
    const list = items();
    const start = via.current === "last" ? list.at(-1) : (list.find((x) => x.getAttribute("aria-checked") === "true") ?? list[0]);
    current(start, via.current !== null || !!triggerRef.current?.matches(":focus-visible"));
    via.current = null;
  };

  const named = !!(rest["aria-label"] || rest["aria-labelledby"]);
  useLayoutEffect(() => {
    // Named by the trigger, whatever id it ended up with (its own, or ours), unless it was given a name of its own.
    const panel = panelRef.current, label = triggerRef.current?.id;
    if (!named && label) panel?.setAttribute("aria-labelledby", label);
    else if (!rest["aria-labelledby"]) panel?.removeAttribute("aria-labelledby");
    // Row order for the entrance stagger, whatever the nesting (groups, fragments).
    innerRef.current?.querySelectorAll<HTMLElement>(ROWS).forEach((row, i) => row.style.setProperty("--i", String(i)));
    // A group without a name of its own is named by the Label just before it, or the one it starts with.
    innerRef.current?.querySelectorAll<HTMLElement>(".menu-group[role=group]").forEach((group, i) => {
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

  // Arrow keys on the trigger open the menu and move straight in.
  useEffect(() => {
    const t = triggerRef.current;
    if (!t) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      via.current = e.key === "ArrowUp" ? "last" : "first";
      if (openRef.current) return current(via.current === "last" ? items().at(-1) : items()[0], true);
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
    if (reducedMotion() || !hlRef.current) return finish();
    // Show what was picked: the highlight blinks once (and a radio tick moves), then the menu leaves.
    replayClass(hlRef.current, "menu-hl-flash");
    picking.current = window.setTimeout(finish, duration(item.getAttribute("role") === "menuitemradio" ? "--dur" : "--dur-fast") + 40);
  };

  const keyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      current(list[(i + list.length) % list.length], true);
    };
    if (e.key === "ArrowDown") return go(at + 1);
    if (e.key === "ArrowUp") return go(at < 0 ? -1 : at - 1);
    if (e.key === "Home") return go(0);
    if (e.key === "End") return go(list.length - 1);
    if (e.key === "Tab") return panelRef.current?.hidePopover();
    // Typeahead: letters typed within 600ms build a prefix; the search starts after the current row.
    if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = performance.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const fits = (x: HTMLElement) => matchesTypeahead(x.querySelector(".menu-item-label")?.textContent ?? "", typed.current.text);
      const hit = list.find((x, i) => i > at && fits(x)) ?? list.find(fits);
      if (hit) current(hit, true);
    }
  };

  const pointerMove = (e: ReactPointerEvent) => {
    const it = (e.target as Element).closest<HTMLElement>(ITEMS);
    if (it && !it.hasAttribute("data-current")) current(it);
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
        {...rest}
      >
        <div ref={innerRef} className="menu-inner" onPointerMove={pointerMove} onPointerLeave={() => current(null)}>
          <div ref={hlRef} className="menu-hl" aria-hidden />
          <MenuContext value={select}>{children}</MenuContext>
        </div>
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
  const select = useContext(MenuContext);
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

export interface MenuRadioItemProps extends Omit<ComponentProps<"button">, "value" | "onSelect"> {
  value: string;
  icon?: ReactNode;
}

function MenuRadioItem({ value, icon, onClick, className, children, ...rest }: MenuRadioItemProps) {
  const select = useContext(MenuContext);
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
        select(e.currentTarget);
      }}
      {...rest}
    >
      {icon}
      <span className="menu-item-label">{children}</span>
      <svg className="menu-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </button>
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
Menu.Label = MenuLabel;
Menu.Separator = MenuSeparator;
Menu.Chevron = MenuChevron;
export { MenuItem, MenuRadioGroup, MenuRadioItem, MenuLabel, MenuSeparator, MenuChevron };
