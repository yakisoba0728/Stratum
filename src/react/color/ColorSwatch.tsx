import type { ComponentProps, CSSProperties } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { formatHex, parseColor } from "./color.js";
import { colorSwatchMessages } from "./messages.js";

export interface ColorSwatchProps extends Omit<ComponentProps<"span">, "color" | "children"> {
  /** Any colour `parseColor` reads (hex, rgb(), hsl()); "" or unreadable text shows the empty swatch. */
  color: string;
  /** sm 16px, md 24px (default), lg 32px; or a CSS length through `--swatch-size`. */
  size?: "sm" | "md" | "lg";
  shape?: "square" | "circle";
  /** Accessible name. Default: the colour as hex ("#336791"), or "색 없음" / "No color" for none. Pass `aria-hidden`
   * beside a label that already says it. */
  label?: string;
}

/**
 * A colour sample (`role="img"`, named by its hex). A colour that isn't opaque shows over a checkerboard, so how clear
 * it is can be seen; none at all shows a struck-through square.
 */
export function ColorSwatch({ color, size = "md", shape = "square", label, className, style, ...rest }: ColorSwatchProps) {
  const m = useMessages(colorSwatchMessages);
  const c = color ? parseColor(color) : null;
  const hex = c ? formatHex(c) : "";
  return (
    <span
      role="img"
      aria-label={label ?? (hex || m.none)}
      className={cx("color-swatch", className)}
      data-size={size}
      data-shape={shape}
      data-empty={!c || undefined}
      data-alpha={(c && c.a < 1) || undefined}
      style={{ ...style, "--swatch-color": hex || "transparent" } as CSSProperties}
      {...rest}
    />
  );
}
