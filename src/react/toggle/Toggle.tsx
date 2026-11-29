import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";

export type ToggleSize = "md" | "sm" | "xs";

/** The classes a toggle button wears, shared by Toggle and ToggleGroup.Item. Without text it is a square. */
export const toggleClass = (size: ToggleSize, iconOnly: boolean, className?: string) =>
  cx("toggle", size !== "md" && `toggle-${size}`, iconOnly && "toggle-icon", className);

export interface ToggleProps extends Omit<ComponentProps<"button">, "value" | "onChange"> {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** Leading icon (an <svg>). With no children the toggle is icon-only and `label` is its name. */
  icon?: ReactNode;
  /** The name of an icon-only toggle (aria-label, and the native title). It does not change with the state: the
   * pressed state is read out on its own. */
  label?: string;
  /** md (40px) and sm (34px) like Button, xs (28px). Default md with text, sm icon-only (IconButton's). */
  size?: ToggleSize;
}

/** A button that stays pressed (aria-pressed): bold, italic, mute, pin, a filter that is on. */
export function Toggle({ pressed: controlled, defaultPressed = false, onPressedChange, icon, label, size, className, children, type = "button", onClick, title, ...rest }: ToggleProps) {
  const [pressed, setPressed] = useControllable(controlled, defaultPressed, onPressedChange);
  const iconOnly = children === undefined || children === null || children === false;
  return (
    <button
      type={type}
      aria-pressed={pressed}
      aria-label={iconOnly ? label : undefined}
      title={title ?? (iconOnly ? label : undefined)}
      className={toggleClass(size ?? (iconOnly ? "sm" : "md"), iconOnly, className)}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) setPressed(!pressed);
      }}
    >
      {icon}
      {children}
    </button>
  );
}
