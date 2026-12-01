import {
  createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { ToolbarContext } from "../toolbar/context.js";
import { placeThumb, syncThumb } from "./thumb.js";
import { toggleClass, type ToggleSize } from "./Toggle.js";

interface GroupContextValue {
  pressed: (value: string) => boolean;
  toggle: (value: string) => void;
  size: ToggleSize;
  disabled: boolean;
  /** The item's tabIndex: the group's single tab stop is 0, the rest -1; undefined inside a Toolbar (it owns them). */
  tabIndex: (value: string, enabled: boolean, pressed: boolean) => 0 | -1 | undefined;
  focused: (value: string) => void;
}
const GroupContext = createContext<GroupContextValue | null>(null);

interface Common extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Arrow keys follow it: ←/→ (mirrored in RTL: a `dir` on the group itself or above it) when horizontal (default), ↑/↓ when vertical. */
  orientation?: "horizontal" | "vertical";
  /** Every item's size (default sm, 34px). */
  size?: ToggleSize;
  /** Disables every item. */
  disabled?: boolean;
  /** Arrow keys wrap from the last item to the first (default true). */
  loop?: boolean;
  /** Submits the pressed values with a form: one hidden input per value under this name (none while disabled). */
  name?: string;
  /** The id of the form the values go to, when the group sits outside it. */
  form?: string;
}
export interface ToggleGroupSingleProps extends Common {
  /** One item at most (formatting alignment, a view mode); `aria-pressed` buttons, with a background that glides. */
  type: "single";
  /** The pressed item's value; null for none. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** Pressing the pressed item lets it go (default true). With false one item stays pressed, like a radio group. */
  deselectable?: boolean;
}
export interface ToggleGroupMultipleProps extends Common {
  /** Any number of items (bold, italic, underline). */
  type: "multiple";
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
}
export type ToggleGroupProps = ToggleGroupSingleProps | ToggleGroupMultipleProps;

const NONE: string[] = [];

/** The group's own items (not those of a group nested inside it), in document order. */
const ownItems = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLButtonElement>("button.toggle[data-value]")].filter((b) => b.closest(".toggle-group") === root);
const pressedItem = (root: HTMLElement) => ownItems(root).find((b) => b.getAttribute("aria-pressed") === "true") ?? null;

/**
 * A set of toggle buttons in one `role="group"`. The group is one tab stop: arrow keys move between its items (the
 * last one focused keeps the stop), Space/Enter presses. In single mode one background glides to the pressed item,
 * like SegmentedControl's thumb. Inside a Toolbar its items join the toolbar's arrow-key order instead. With a `name`
 * it is a form field: hidden inputs carry the values (none while disabled), and a native form reset puts back the value
 * it mounted with.
 */
function ToggleGroupRoot(props: ToggleGroupProps) {
  const {
    type, value: controlled, defaultValue, onValueChange, orientation = "horizontal", size = "sm", disabled = false, loop = true,
    name, form, className, children, ref, onKeyDown, ...rest
  } = props;
  // The deselectable flag only exists on the single form; drop it from what reaches the div.
  const { deselectable = true, ...divProps } = rest as typeof rest & { deselectable?: boolean };
  const single = type === "single";
  const [raw, setRaw] = useControllable<string | null | string[]>(
    controlled,
    defaultValue ?? (single ? null : NONE),
    onValueChange as ((v: string | null | string[]) => void) | undefined,
  );
  const values: string[] = Array.isArray(raw) ? raw : raw === null || raw === undefined ? NONE : [raw];
  const toolbar = useContext(ToolbarContext);
  const root = useRef<HTMLDivElement>(null);
  const refs = useMergedRefs(root, ref);

  // The tab stop: the item focused last, else the first pressed, else the first enabled. Measured from the DOM after
  // each render; until then (the server's HTML, the first paint) the first pressed or first enabled item claims it.
  const [stop, setStop] = useState<string | undefined>(undefined);
  const [focusedValue, setFocused] = useState<string | undefined>(undefined);
  const claimPressed = useRef<string | undefined>(undefined);
  const claimFirst = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (toolbar) return;
    const items = ownItems(root.current!).filter((b) => !b.disabled);
    const want = items.find((b) => b.dataset.value === focusedValue) ?? items.find((b) => b.getAttribute("aria-pressed") === "true") ?? items[0];
    const next = want?.dataset.value;
    if (next !== stop) setStop(next);
  });

  // Single mode: the glide (placed at once the first time and after a resize; see placeThumb).
  const current = single ? values[0] : undefined;
  useLayoutEffect(() => {
    if (!single) return;
    const el = root.current!;
    placeThumb(el, ownItems(el).find((b) => b.dataset.value === current) ?? null, false);
  }, [single, current]);
  // Items come and go, and labels or the group change size, without the value changing: the background follows at once.
  const ro = useRef<ResizeObserver | null>(null);
  const seen = useRef(new Set<Element>());
  useLayoutEffect(() => {
    const el = root.current!;
    if (!single) return;
    syncThumb(el, pressedItem(el));
    if (typeof ResizeObserver === "undefined") return;
    ro.current ??= new ResizeObserver(() => syncThumb(el, pressedItem(el)));
    const now = new Set<Element>([el, ...ownItems(el)]);
    // A removed item is let go, so the observer doesn't keep it alive.
    for (const t of seen.current) if (!now.has(t)) { seen.current.delete(t); ro.current.unobserve(t); }
    for (const t of now) if (!seen.current.has(t)) { seen.current.add(t); ro.current.observe(t); }
  });
  useEffect(() => () => { ro.current?.disconnect(); ro.current = null; seen.current = new Set(); }, []);

  // A native form reset brings back the value it mounted with (a controlled one asks for it through onValueChange). Only
  // a group with a name is a form field: one without (a formatting toolbar in a form) isn't the form's to reset.
  const [initial] = useState(() => (controlled !== undefined ? controlled : defaultValue) ?? (single ? null : NONE));
  // The form the values go to: the one `form` names, else the one around the group.
  const owner = useMemo(() => ({ get current() { return (form && root.current?.ownerDocument.getElementById(form)) || root.current; } }), [form]);
  const latest = useRef(values);
  latest.current = values;
  useFormReset(owner, () => {
    if (!name) return;
    const back = Array.isArray(initial) ? initial : initial === null ? NONE : [initial];
    if (latest.current.join("\u0000") !== back.join("\u0000")) setRaw(initial);
  });

  const ctx: GroupContextValue = {
    pressed: (v) => values.includes(v),
    toggle: (v) => {
      if (single) {
        if (values[0] === v) { if (deselectable) setRaw(null); }
        else setRaw(v);
      } else setRaw(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
    },
    size,
    disabled,
    tabIndex: (v, enabled, pressed) => {
      if (toolbar) return undefined;
      if (stop !== undefined) return stop === v ? 0 : -1;
      if (!enabled) return -1;
      if (values.length) {
        if (pressed) claimPressed.current ??= v;
        return claimPressed.current === v ? 0 : -1;
      }
      claimFirst.current ??= v;
      return claimFirst.current === v ? 0 : -1;
    },
    focused: setFocused,
  };

  return (
    <div
      ref={refs}
      role="group"
      className={cx("toggle-group", className)}
      data-type={type}
      data-orientation={orientation}
      data-size={size}
      data-disabled={disabled || undefined}
      {...divProps}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || toolbar) return;
        const items = ownItems(e.currentTarget).filter((b) => !b.disabled);
        const at = items.indexOf(e.target as HTMLButtonElement);
        if (at < 0) return;
        const step = orientation === "vertical"
          ? (({ ArrowDown: 1, ArrowUp: -1 }) as Record<string, number>)[e.key] ?? 0
          : inlineStep(e.key, e.currentTarget);
        let to: number | undefined = step ? at + step : ({ Home: 0, End: items.length - 1 } as Record<string, number>)[e.key];
        if (to === undefined) return;
        e.preventDefault();
        if (to < 0 || to >= items.length) {
          if (!loop) return;
          to = (to + items.length) % items.length;
        }
        items[to]!.focus();
      }}
    >
      <GroupContext value={ctx}>{children}</GroupContext>
      {name && values.map((v) => <input key={v} type="hidden" name={name} form={form} value={v} disabled={disabled} />)}
    </div>
  );
}

export interface ToggleGroupItemProps extends Omit<ComponentProps<"button">, "value"> {
  value: string;
  /** Leading icon (an <svg>). With no children the item is icon-only and `label` is its name. */
  icon?: ReactNode;
  /** The name of an icon-only item (aria-label and the native title). */
  label?: string;
}

function ToggleGroupItem({ value, icon, label, disabled, className, children, type = "button", onClick, onFocus, title, ...rest }: ToggleGroupItemProps) {
  const group = useContext(GroupContext);
  if (!group) throw new Error("<ToggleGroup.Item> must be inside <ToggleGroup>");
  const off = disabled || group.disabled;
  const pressed = group.pressed(value);
  const iconOnly = children === undefined || children === null || children === false;
  return (
    <button
      type={type}
      aria-pressed={pressed}
      aria-label={iconOnly ? label : undefined}
      title={title ?? (iconOnly ? label : undefined)}
      disabled={off}
      tabIndex={group.tabIndex(value, !off, pressed)}
      data-value={value}
      className={toggleClass(group.size, iconOnly, className)}
      {...rest}
      onFocus={(e) => { onFocus?.(e); group.focused(value); }}
      // Pressed is "used last" too: Safari (WebKit) doesn't focus a clicked button, so focus alone wouldn't move the stop.
      onClick={(e) => { onClick?.(e); group.focused(value); if (!e.defaultPrevented) group.toggle(value); }}
    >
      {icon}
      {children}
    </button>
  );
}

export const ToggleGroup = Object.assign(ToggleGroupRoot, { Item: ToggleGroupItem });
// Named too: a server component can't dot into a client component (ToggleGroup.Item), but it can import ToggleGroupItem.
export { ToggleGroupItem };
