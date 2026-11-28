import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";

export interface SeparatorProps extends ComponentProps<"div"> {
  orientation?: "horizontal" | "vertical";
  /**
   * A purely visual line (default): `role="none"`, so assistive tech skips it. `false` makes it a `role="separator"`
   * that screen readers announce, for a line that really divides two groups (toolbar sections, a list of settings).
   */
  decorative?: boolean;
}

/** A hairline between groups: full width when horizontal; when vertical, the height of its flex row. */
export function Separator({ orientation = "horizontal", decorative = true, className, ...rest }: SeparatorProps) {
  return (
    <div
      className={cx("separator", className)}
      data-orientation={orientation}
      {...(decorative ? { role: "none" } : { role: "separator", "aria-orientation": orientation })}
      {...rest}
    />
  );
}
