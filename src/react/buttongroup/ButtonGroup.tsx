import { useMemo, type ComponentProps } from "react";
import { cx } from "../internal/cx.js";
import { ButtonGroupContext, type ButtonGroupContextValue } from "./context.js";

export interface ButtonGroupProps extends ComponentProps<"div"> {
  /** A row (default) or a column. */
  orientation?: "horizontal" | "vertical";
  /** Every Button's and IconButton's size, unless a button sets its own. */
  size?: "md" | "sm";
  /** Every Button's variant, unless a button sets its own (default "secondary"). IconButtons take the same fill. */
  variant?: "primary" | "secondary" | "transparent" | "danger";
  /** Joined into one bar (default): the corners where two buttons meet are square and a hairline parts them. With
   * false they keep their own corners and stand 8px apart, still one group that shares size and variant. */
  attached?: boolean;
  /** Disables every button in the group (a button's own `disabled={false}` keeps it on). */
  disabled?: boolean;
}

/**
 * Buttons that belong together, joined into one bar: "Day / Week / Month" links, "Undo / Redo", "Zoom out / 100% /
 * Zoom in". A `role="group"` named with aria-label or aria-labelledby; each button keeps its own Tab stop and its own
 * job. It hands its size, variant and disabled to the Buttons and IconButtons inside (theirs win).
 *
 * Not a ToggleGroup (buttons that stay pressed, one Tab stop with arrow keys) and not a Toolbar (many controls behind
 * one Tab stop). A ButtonGroup can sit inside a Toolbar: its buttons then join the toolbar's arrow-key order.
 *
 * Without React: `<div role="group" class="btn-group" data-variant="secondary">` around `.btn` / `.icon-btn` elements
 * (`.btn-group-vertical`, `.btn-group-detached`).
 */
export function ButtonGroup({ orientation = "horizontal", size, variant = "secondary", attached = true, disabled, className, children, ...rest }: ButtonGroupProps) {
  const value = useMemo<ButtonGroupContextValue>(() => ({ size, variant, disabled }), [size, variant, disabled]);
  return (
    <div
      role="group"
      className={cx("btn-group", orientation === "vertical" && "btn-group-vertical", !attached && "btn-group-detached", className)}
      data-variant={variant}
      data-size={size}
      {...rest}
    >
      <ButtonGroupContext value={value}>{children}</ButtonGroupContext>
    </div>
  );
}
