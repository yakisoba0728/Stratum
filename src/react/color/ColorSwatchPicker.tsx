import { createContext, useContext, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { normalizeHex } from "./color.js";
import { ColorContext } from "./state.js";
import { ColorSwatch } from "./ColorSwatch.js";

interface PickerContextValue {
  /** The normalised value, "" for none. */
  selected: string;
  stop: string | undefined;
  disabled: boolean;
  size: "sm" | "md" | "lg";
  shape: "square" | "circle";
  pick: (hex: string) => void;
}
const PickerContext = createContext<PickerContextValue | null>(null);

/** A colour as the picker compares it: hex, lower case, alpha only when not opaque; "" when unreadable. */
const norm = (c: string) => normalizeHex(c) ?? "";

export interface ColorSwatchOption { value: string; label?: string; disabled?: boolean }

export interface ColorSwatchPickerProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** The chosen colour (hex, compared case-insensitively and in any form `parseColor` reads); "" for none. Inside a
   * ColorPicker, the picker's. */
  value?: string;
  defaultValue?: string;
  /** Called with the chosen item's colour as hex. */
  onValueChange?: (value: string) => void;
  /** The swatches, instead of (or before) `ColorSwatchPicker.Item` children. */
  colors?: (string | ColorSwatchOption)[];
  /** Submits the chosen hex with a form (a hidden input; nothing while none is chosen or the picker is disabled). */
  name?: string;
  disabled?: boolean;
  /** Every swatch's size (default md, 24px). */
  size?: "sm" | "md" | "lg";
  shape?: "square" | "circle";
}

const items = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>(".color-swatch-picker-item")].filter((b) => b.closest(".color-swatch-picker") === root);

/**
 * A set of colour swatches to choose one from: a radio group (`role="radiogroup"` of `role="radio"` buttons), so it is
 * one tab stop and the arrow keys move and choose (←/→ follow the reading direction, ↑/↓ the order; both wrap),
 * Home/End go to the ends. With a `name` the chosen hex goes with a form, and a native reset puts back the first value.
 */
function ColorSwatchPickerRoot(props: ColorSwatchPickerProps) {
  const {
    value, defaultValue = "", onValueChange, colors, name, disabled, size = "md", shape = "square", id, "aria-labelledby": labelledBy,
    "aria-describedby": describedBy, className, children, ref, onKeyDown, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": describedBy, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const shared = useContext(ColorContext);
  const [raw, setRaw] = useControllable(shared ? shared.hex : value, defaultValue, shared ? (h: string) => {
    shared.setHex(h);
    shared.commit();
  } : onValueChange);
  const [initial] = useState(() => value ?? defaultValue);
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const selected = norm(raw);
  const off = !!field.disabled;

  // The tab stop: the chosen swatch, else the first enabled one. Measured from the DOM after each render; until then
  // (the server's HTML) the chosen one claims it, or nothing.
  const [stop, setStop] = useState<string | undefined>(undefined);
  useLayoutEffect(() => {
    const list = items(root.current!).filter((b) => !b.disabled);
    const next = (list.find((b) => b.dataset.value === selected) ?? list[0])?.dataset.value;
    if (next !== stop) setStop(next);
  });
  useFormReset(root, () => !shared && norm(initial) !== selected && setRaw(initial));

  const pick = (hex: string) => {
    if (hex !== selected) setRaw(hex);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const list = items(root.current!).filter((b) => !b.disabled);
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const step = inlineStep(e.key, root.current) || (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0);
    const to = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : step ? (at + step + list.length) % list.length : -1;
    if (to < 0) return;
    e.preventDefault();
    const b = list[to]!;
    b.focus();
    pick(b.dataset.value!);
  };

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      id={field.id}
      aria-labelledby={labelledBy ?? fieldLabel}
      aria-describedby={field["aria-describedby"]}
      aria-disabled={off || undefined}
      className={cx("color-swatch-picker", className)}
      data-size={size}
      {...rest}
      onKeyDown={key}
    >
      <PickerContext value={{ selected, stop, disabled: off, size, shape, pick }}>
        {colors?.map((c) => {
          const o = typeof c === "string" ? { value: c } : c;
          return <ColorSwatchPickerItem key={o.value} {...o} />;
        })}
        {children}
      </PickerContext>
      {name && selected && <input type="hidden" name={name} value={selected} disabled={off} />}
    </div>
  );
}

export interface ColorSwatchPickerItemProps extends Omit<ComponentProps<"button">, "value" | "children" | "color"> {
  /** The swatch's colour. */
  value: string;
  /** Accessible name (and tooltip text): "하늘색". Default: the hex. */
  label?: string;
  children?: ReactNode;
}

/** One swatch of a ColorSwatchPicker: a `role="radio"` button. */
function ColorSwatchPickerItem({ value, label, disabled, className, onClick, title, children, ...rest }: ColorSwatchPickerItemProps) {
  const ctx = useContext(PickerContext);
  if (!ctx) throw new Error("ColorSwatchPicker.Item must be inside a ColorSwatchPicker.");
  const hex = norm(value);
  const checked = !!hex && hex === ctx.selected;
  const off = ctx.disabled || !!disabled;
  // Until the DOM has been measured, the chosen swatch is the tab stop.
  const stop = ctx.stop === undefined ? checked : ctx.stop === hex;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={label ?? hex}
      title={title ?? label}
      tabIndex={stop && !off ? 0 : -1}
      disabled={off}
      data-value={hex}
      data-shape={ctx.shape}
      className={cx("color-swatch-picker-item", className)}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) ctx.pick(hex);
      }}
    >
      <ColorSwatch color={value} size={ctx.size} shape={ctx.shape} aria-hidden />
      {children}
    </button>
  );
}

export const ColorSwatchPicker = Object.assign(ColorSwatchPickerRoot, { Item: ColorSwatchPickerItem });
export { ColorSwatchPickerItem };
