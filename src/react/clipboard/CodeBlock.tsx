import { useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { CopyButton } from "./CopyButton.js";
import { highlights, tokenLines } from "./highlight.js";
import { codeBlockMessages } from "./messages.js";

export interface CodeBlockProps extends Omit<ComponentProps<"div">, "children" | "title"> {
  code: string;
  /** "tsx", "ts", "js", "css", "sh", "json", "html" (and aliases such as "bash") are highlighted; any other name is
   * only shown as the label. */
  language?: string;
  /** A filename or caption in the bar above the code. */
  title?: ReactNode;
  /** Shows `language` in the bar (default true). */
  showLanguage?: boolean;
  /** Colours the code when `language` is one the highlighter knows (default true). */
  highlight?: boolean;
  /** A copy button in the corner (default true). */
  copy?: boolean;
  /** The copy button's name (default "코드 복사" / "Copy code"). */
  copyLabel?: string;
  /** Read out after a copy (default "복사했습니다" / "Copied"). */
  copiedLabel?: string;
  /** Numbers in a gutter; they are not selected or copied with the code. */
  lineNumbers?: boolean;
  /** The first line's number (default 1). */
  startLine?: number;
  /** Long lines wrap instead of scrolling sideways. */
  wrap?: boolean;
  /** Taller code scrolls inside the block ("320px", or a number in px). */
  maxHeight?: number | string;
  /** The scrolling region's name (default the title when it is text, else "코드" / "Code"). */
  label?: string;
}

/**
 * Code in a box: an optional bar with a title and the language, a copy button in the corner, line numbers, and
 * wrapping or sideways scrolling. A block that scrolls is a named, focusable region so a keyboard can scroll it.
 */
export function CodeBlock(props: CodeBlockProps) {
  const m = useMessages(codeBlockMessages);
  // copiedLabel left undefined falls to CopyButton's own text.
  const {
    code, language, title, showLanguage = true, highlight = true, copy = true, copyLabel = m.copy, copiedLabel,
    lineNumbers, startLine = 1, wrap, maxHeight, label, className, style, ...rest
  } = props;
  // One trailing newline (how files end) is not an empty last line.
  const text = code.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  const lines = useMemo(() => tokenLines(text, highlight ? language : undefined), [text, highlight, language]);
  const pre = useRef<HTMLPreElement>(null);
  // Assumed to scroll until measured, so the server's HTML is already keyboard-reachable when it does.
  const [scrolls, setScrolls] = useState(true);
  useLayoutEffect(() => {
    const el = pre.current!;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [text, wrap, lineNumbers, maxHeight]);

  const lang = showLanguage && language && language.toLowerCase() !== "text" ? language : undefined;
  const header = title !== undefined && title !== null && title !== false ? true : !!lang;
  const name = label ?? (typeof title === "string" ? title : m.name);
  const copyButton = copy && <CopyButton value={code} label={copyLabel} copiedLabel={copiedLabel} size="xs" className="code-block-copy" />;
  const last = startLine + lines.length - 1;

  return (
    <div
      className={cx("code-block", className)}
      data-wrap={wrap || undefined}
      data-line-numbers={lineNumbers || undefined}
      data-header={header || undefined}
      data-language={highlight && highlights(language) ? language!.toLowerCase() : undefined}
      style={{
        ...(lineNumbers && { "--code-gutter": `${String(last).length}ch` }),
        ...(maxHeight !== undefined && { "--code-max-height": typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight }),
        ...style,
      } as CSSProperties}
      {...rest}
    >
      {header && (
        <div className="code-block-header">
          {title !== undefined && title !== null && title !== false && <span className="code-block-title">{title}</span>}
          {lang && <span className="code-block-language">{lang}</span>}
          {copyButton}
        </div>
      )}
      {!header && copyButton}
      <pre
        ref={pre}
        className="code-block-pre"
        {...(scrolls && { tabIndex: 0, role: "region", "aria-label": name })}
      >
        <code style={lineNumbers && startLine !== 1 ? ({ counterReset: `code-line ${startLine - 1}` } as CSSProperties) : undefined}>
          {lines.map((line, i) => (
            <span key={i} className="code-line">
              {line.map((t, j) => (t.type ? <span key={j} className={`tok-${t.type}`}>{t.text}</span> : t.text))}
              {/* A real newline ends each line: Firefox copies a selection without a break between block-styled spans,
                  so without it hand-copied code came out on one line. At the end of a block it draws no extra row,
                  and Chromium and WebKit don't add their own break after one. */}
              {i < lines.length - 1 && "\n"}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
