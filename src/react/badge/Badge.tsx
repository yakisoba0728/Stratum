import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";

export interface BadgeProps extends ComponentProps<"span"> {
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  /** A leading dot in the tone colour (status). */
  dot?: boolean;
  /** Count style: a compact pill with tabular numbers ("12", "99+"). */
  count?: boolean;
  /** With a number as the children: above it, shows "{max}+" ("99+" for 99). */
  max?: number;
}

export function Badge({ tone = "neutral", dot, count, max, className, children, ...rest }: BadgeProps) {
  const capped = max !== undefined && typeof children === "number" && children > max;
  return (
    <span className={cx("badge", tone !== "neutral" && `badge-${tone}`, dot && "badge-dot", count && "badge-count", className)} {...rest}>
      {capped ? `${max}+` : children}
    </span>
  );
}
