import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";

export interface BadgeProps extends ComponentProps<"span"> {
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  /** A leading dot in the tone colour (status). */
  dot?: boolean;
  /** Count style: a compact pill with tabular numbers ("12", "99+"). */
  count?: boolean;
}

export function Badge({ tone = "neutral", dot, count, className, ...rest }: BadgeProps) {
  return <span className={cx("badge", tone !== "neutral" && `badge-${tone}`, dot && "badge-dot", count && "badge-count", className)} {...rest} />;
}
