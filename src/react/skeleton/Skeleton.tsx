import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";

export interface SkeletonProps extends ComponentProps<"span"> {
  /** text: one line of the surrounding text's height (default). rect: a block sized by you. circle: a round block. */
  variant?: "text" | "rect" | "circle";
}

/**
 * A placeholder with a slow sheen, hidden from assistive tech (mark the loading region with aria-busy instead).
 * Size it with className/style; every skeleton on the page shimmers in step. Still under reduced motion.
 */
export function Skeleton({ variant = "text", className, ...rest }: SkeletonProps) {
  return <span aria-hidden className={cx("skeleton", variant !== "text" && `skeleton-${variant}`, className)} {...rest} />;
}
