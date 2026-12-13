import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { highlightRanges, type HighlightOptions } from "./ranges.js";

export interface HighlightProps extends Omit<ComponentProps<"span">, "children">, HighlightOptions {
  /** The text to search in. */
  children: string;
  /** What to mark: one term (a string, spaces and all) or several (an array, each marked wherever it occurs). Empty marks nothing. */
  query: string | readonly string[];
  /** The marks' colour: warning (a highlighter's yellow, default) or accent. */
  tone?: "warning" | "accent";
  /** Class names for every `<mark>`. */
  markClassName?: string;
}

/**
 * The text with every match of the search term in a `<mark>`: several terms, case ignored, and Hangul initials
 * ("ㅅㅇ" marks 서울) and a syllable still being composed, the way Combobox filters. The term is never read as a regular
 * expression. Only the marks are elements; the text reads (and copies) as one run.
 */
export function Highlight({ children, query, ignoreCase, initials, tone = "warning", markClassName, className, ...rest }: HighlightProps) {
  const text = typeof children === "string" ? children : String(children ?? "");
  const ranges = highlightRanges(text, query, { ignoreCase, initials });
  const parts: ReactNode[] = [];
  let at = 0;
  for (const r of ranges) {
    if (r.start > at) parts.push(text.slice(at, r.start));
    parts.push(<mark key={r.start} className={cx("highlight-mark", markClassName)}>{text.slice(r.start, r.end)}</mark>);
    at = r.end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return (
    <span className={cx("highlight", className)} data-tone={tone === "warning" ? undefined : tone} {...rest}>
      {parts}
    </span>
  );
}
