import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";

export interface SkeletonProps extends ComponentProps<"span"> {
  /** text: one line of the surrounding text's height (default). rect: a block sized by you. circle: a round block. */
  variant?: "text" | "rect" | "circle";
  /** A square of an Avatar size, for a circle or rect standing in for an avatar or an icon tile: sm 24px, md 32px,
   *  lg 40px, xl 56px. Without it, size it yourself (a circle is 2em). A text line ignores it. */
  size?: "sm" | "md" | "lg" | "xl";
}

/**
 * A placeholder with a slow sheen, hidden from assistive tech (mark the loading region with aria-busy instead).
 * Size it with className/style; every skeleton on the page shimmers in step. Still under reduced motion.
 */
export function Skeleton({ variant = "text", size, className, ...rest }: SkeletonProps) {
  return <span aria-hidden className={cx("skeleton", variant !== "text" && `skeleton-${variant}`, variant !== "text" && size && `skeleton-${size}`, className)} {...rest} />;
}
