import { useContext, useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";
import { useMessages } from "../locale/LocaleProvider.js";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { ToolbarContext } from "./context.js";
import { toolbarMessages } from "./messages.js";

export interface ToolbarProps extends ComponentProps<"div"> {
  /** Arrow keys follow it: ←/→ (mirrored in RTL) when horizontal (default), ↑/↓ when vertical. */
  orientation?: "horizontal" | "vertical";
  /** Arrow keys wrap from the last control to the first (default true). */
  loop?: boolean;
  /** The toolbar's name (default "도구 모음" / "Toolbar"); give one that says what it acts on ("서식", "파일 동작"). Ignored when
   * aria-labelledby is given. */
  "aria-label"?: string;
}

/** What can be a stop in the toolbar's arrow-key order. */
const CANDIDATES = [
  "button", "a[href]", 'input:not([type="hidden"])', "select", "textarea", '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]', "[data-toolbar-item]",
].join(", ");
/** Places inside the toolbar whose controls are not toolbar items: popups and hidden parts. */
const OUTSIDE = '[popover], dialog, [role="menu"], [role="listbox"], [role="dialog"], [hidden], [inert]';

/** The toolbar's controls in document order: enabled, not in a nested toolbar, popup or hidden part. */
function items(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(CANDIDATES)].filter((el) => {
    if ((el as HTMLButtonElement).disabled || el.closest('[role="toolbar"]') !== root) return false;
    const blocker = el.closest(OUTSIDE);
    return !blocker || !root.contains(blocker) || blocker === root;
  });
}

/** Inputs that are buttons to the keyboard: arrows are the toolbar's. */
const BUTTON_INPUTS = new Set(["checkbox", "radio", "button", "submit", "reset", "image", "color", "file"]);
/** Inputs whose arrow keys change the value. */
const VALUE_INPUTS = new Set(["range", "number", "date", "time", "datetime-local", "month", "week"]);
/**
 * Whether the focused control uses this key itself (APG Toolbar), so the toolbar leaves it alone. Selects, sliders,
 * multi-line fields and composite widgets keep their keys. A one-line text field keeps Home/End and the arrows that move
 * its caret; at the field's edge (caret at the end, nothing selected) the arrow moves on to the next control, so the
 * controls after a field stay reachable. `step` is +1 toward the row's end.
 */
function usesKey(el: HTMLElement, key: string, step: number, horizontal: boolean) {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el.isContentEditable) return true;
  if (el instanceof HTMLInputElement) {
    if (BUTTON_INPUTS.has(el.type)) return false;
    if (VALUE_INPUTS.has(el.type) || key === "Home" || key === "End") return true;
    if (!horizontal) return false; // ↑/↓ don't move a one-line field's caret
    const at = el.selectionStart, end = el.selectionEnd;
    if (at === null || at !== end) return true;
    return step > 0 ? at < el.value.length : at > 0;
  }
  return ["combobox", "slider", "spinbutton", "textbox", "listbox", "tablist", "radiogroup", "menubar", "grid", "tree"].includes(el.getAttribute("role") ?? "");
}

/**
 * A row (or column) of controls with one tab stop (WAI-ARIA APG Toolbar). Arrow keys move between its buttons,
 * toggles, links and a ToggleGroup's items alike, Home/End go to the ends, and Tab leaves; coming back lands on the
 * control focused last. A text field keeps its arrow keys until the caret reaches its edge; a select, slider or
 * multi-line field keeps them. Put Buttons, IconButtons, Toggles,
 * ToggleGroups and Menu triggers inside, grouped with Toolbar.Group and split with Toolbar.Separator.
 */
function ToolbarRoot({ orientation = "horizontal", loop = true, className, children, ref, onKeyDown, onFocus, onPointerDown, ...rest }: ToolbarProps) {
  const root = useRef<HTMLDivElement>(null);
  const refs = useMergedRefs(root, ref);
  const last = useRef<HTMLElement | null>(null);

  // The tab stop is written on the controls themselves (they are the app's elements, not rendered here): 0 on the
  // control focused or pressed last (else the first), -1 on the rest. Redone after every render and whenever controls come, go
  // or change their disabled state without the toolbar rendering.
  const sync = () => {
    const el = root.current;
    if (!el) return;
    const list = items(el);
    const stop = last.current && list.includes(last.current) ? last.current : list[0];
    for (const it of list) {
      const want = it === stop ? "0" : "-1";
      if (it.getAttribute("tabindex") !== want) it.setAttribute("tabindex", want);
    }
  };
  /** Makes `t` the stop if it is one of this toolbar's controls (not one in a popup or a nested toolbar). */
  const remember = (bar: HTMLElement, t: HTMLElement) => {
    if (!items(bar).includes(t)) return;
    last.current = t;
    sync();
  };
  useLayoutEffect(sync);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(() => sync());
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled", "hidden", "inert", "href"] });
    return () => mo.disconnect();
  }, []);

  const m = useMessages(toolbarMessages);
  const label = rest["aria-labelledby"] ? rest["aria-label"] : (rest["aria-label"] ?? m.label);
  return (
    <div
      ref={refs}
      role="toolbar"
      aria-orientation={orientation}
      className={cx("toolbar", className)}
      {...rest}
      aria-label={label}
      onFocus={(e) => {
        onFocus?.(e);
        remember(e.currentTarget, e.target as HTMLElement);
      }}
      // A pressed control takes the stop too: Safari (WebKit) doesn't focus a button that is clicked, so focus alone
      // would leave the stop where it was and Tab would come back to a control the user didn't last use.
      onPointerDown={(e) => {
        onPointerDown?.(e);
        const t = (e.target as Element).closest<HTMLElement>(CANDIDATES);
        if (t) remember(e.currentTarget, t);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
        const list = items(e.currentTarget);
        const t = e.target as HTMLElement;
        const at = list.indexOf(t);
        if (at < 0) return;
        const step = orientation === "vertical"
          ? (({ ArrowDown: 1, ArrowUp: -1 }) as Record<string, number>)[e.key] ?? 0
          : inlineStep(e.key, e.currentTarget);
        let to: number | undefined = step ? at + step : ({ Home: 0, End: list.length - 1 } as Record<string, number>)[e.key];
        if (to === undefined || usesKey(t, e.key, step, orientation === "horizontal")) return;
        e.preventDefault();
        if (to < 0 || to >= list.length) {
          if (!loop) return;
          to = (to + list.length) % list.length;
        }
        list[to]!.focus();
      }}
    >
      <ToolbarContext value={{ orientation }}>{children}</ToolbarContext>
    </div>
  );
}

/** Controls that belong together (text style, alignment). Give it an aria-label when the group needs a name. */
function ToolbarGroup({ className, ...rest }: ComponentProps<"div">) {
  return <div role="group" className={cx("toolbar-group", className)} {...rest} />;
}

/** A line between groups, across the toolbar's direction (upright in a row). */
function ToolbarSeparator({ className, ...rest }: Omit<ComponentProps<"div">, "children">) {
  const toolbar = useContext(ToolbarContext);
  return (
    <div
      role="separator"
      aria-orientation={toolbar?.orientation === "vertical" ? "horizontal" : "vertical"}
      className={cx("toolbar-separator", className)}
      {...rest}
    />
  );
}

export const Toolbar = Object.assign(ToolbarRoot, { Group: ToolbarGroup, Separator: ToolbarSeparator });
// Named too: a server component can't dot into a client component (Toolbar.Group), but it can import ToolbarGroup.
export { ToolbarGroup, ToolbarSeparator };
