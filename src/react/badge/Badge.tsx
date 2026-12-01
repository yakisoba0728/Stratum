import { Children, type ComponentProps, type ReactNode } from "react";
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

/** Each run of text in a `.badge-label`, the box that ends a cut-off label in "…" (text-overflow only works on a block
 * box: as loose text in the inline-flex badge it was clipped mid-letter). Icons and other elements stay beside it. */
function labelled(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  let run: (string | number)[] = [];
  const flush = () => {
    if (run.length) out.push(<span key={`label-${out.length}`} className="badge-label">{run.join("")}</span>);
    run = [];
  };
  for (const c of Children.toArray(children)) {
    if (typeof c === "string" || typeof c === "number") run.push(c);
    else { flush(); out.push(c); }
  }
  flush();
  return out;
}

export function Badge({ tone = "neutral", dot, count, max, className, children, ...rest }: BadgeProps) {
  const capped = max !== undefined && typeof children === "number" && children > max;
  return (
    <span className={cx("badge", tone !== "neutral" && `badge-${tone}`, dot && "badge-dot", count && "badge-count", className)} {...rest}>
      {labelled(capped ? `${max}+` : children)}
    </span>
  );
}
