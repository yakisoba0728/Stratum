import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: "primary" | "secondary" | "transparent" | "danger";
  size?: "md" | "sm";
  block?: boolean;
  /** Keeps the button's colour and size and swaps the icon for a spinner; clicks are ignored meanwhile. The button stays
   * focusable (aria-disabled, not disabled), so focus isn't lost while the work runs. */
  loading?: boolean;
  /** Leading icon (an <svg>, 18px). */
  icon?: ReactNode;
}

export function Button({ variant = "primary", size = "md", block, loading, icon, className, children, disabled, type = "button", onClick, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("btn", variant !== "primary" && `btn-${variant}`, size === "sm" && "btn-sm", block && "btn-block", className)}
      disabled={disabled}
      aria-disabled={(loading && !disabled) || undefined}
      aria-busy={loading || undefined}
      {...rest}
      onClick={(e) => {
        // Cancels the activation too: no form submit, no popovertarget toggle.
        if (loading) return e.preventDefault();
        onClick?.(e);
      }}
    >
      {loading ? <span className="btn-spinner" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends Omit<ComponentProps<"button">, "children"> {
  /** Accessible name; also shown as the native title until a Tooltip is attached. */
  label: string;
  icon: ReactNode;
  /** sm (34px, default) for toolbars, xs (28px) inside controls, md (40px) beside a md Button. */
  size?: "md" | "sm" | "xs";
  /** Like Button's: keeps the colour and size and swaps the icon for a spinner; clicks are ignored meanwhile. The
   * button stays focusable (aria-disabled, not disabled), so focus isn't lost while the work runs. */
  loading?: boolean;
}

export function IconButton({ label, icon, size = "sm", loading, className, disabled, type = "button", onClick, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx("icon-btn", size !== "sm" && `icon-btn-${size}`, className)}
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-disabled={(loading && !disabled) || undefined}
      aria-busy={loading || undefined}
      {...rest}
      onClick={(e) => {
        // Cancels the activation too: no form submit, no popovertarget toggle.
        if (loading) return e.preventDefault();
        onClick?.(e);
      }}
    >
      {loading ? <span className="btn-spinner" aria-hidden /> : icon}
    </button>
  );
}
