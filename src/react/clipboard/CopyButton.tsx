import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useMergedRefs } from "../internal/refs.js";
import { copyText } from "./copy.js";
import { copyButtonMessages } from "./messages.js";

type State = "idle" | "copied" | "failed";

export interface CopyButtonProps extends Omit<ComponentProps<"button">, "value" | "children"> {
  /** The text to copy, or a function that returns it when pressed (for text that is only known then). */
  value: string | (() => string);
  /** Accessible name, and the visible text with `showLabel`. Stays the same while the result shows. */
  label?: string;
  /** Read out (and shown with `showLabel`) after a copy. */
  copiedLabel?: string;
  /** Read out (and shown with `showLabel`) when the clipboard refused the text. */
  failedLabel?: string;
  /** How long the check stays before the copy icon comes back, in ms (the failure mark stays at least 3s, to be read). */
  timeout?: number;
  /** Shows the label beside the icon, as a Button; without it the button is icon-only, like IconButton. */
  showLabel?: boolean;
  /** With `showLabel`: Button's variants (default secondary). */
  variant?: "primary" | "secondary" | "transparent";
  /** Icon-only: md (40px), sm (34px, default), xs (28px, inside a control). With `showLabel`: md or sm (default). */
  size?: "md" | "sm" | "xs";
  /** After the text was written. */
  onCopied?: (text: string) => void;
  /** When both the Clipboard API and the copy command were refused (or `value` threw). */
  onCopyError?: () => void;
}

/** A message waits this long before it is written into the live region (so the same message twice is read twice),
 *  and is cleared after a while so a screen reader's review of the page doesn't find a stale one. */
const SPEAK_MS = 100, KEEP_MS = 5000;

const Svg = ({ className, children }: { className: string; children: ReactNode }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/**
 * Copies `value` to the clipboard. The copy icon turns into a check for `timeout` ms (or a warning mark when the
 * clipboard refused), and a polite live region beside the button reads the result. The button's name stays `label`
 * throughout, so it isn't read out twice.
 */
export function CopyButton(props: CopyButtonProps) {
  const m = useMessages(copyButtonMessages);
  const {
    value, label = m.label, copiedLabel = m.copied, failedLabel = m.failed,
    timeout = 1500, showLabel, variant = "secondary", size, onCopied, onCopyError,
    className, type = "button", onClick, ref, disabled, title, ...rest
  } = props;
  const [state, setState] = useState<State>("idle");
  const [said, setSaid] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const refs = useMergedRefs(button, ref);
  const timers = useRef<{ back?: ReturnType<typeof setTimeout>; speak?: ReturnType<typeof setTimeout>; clear?: ReturnType<typeof setTimeout> }>({});
  // The latest press wins: a slow clipboard write that resolves after a newer press doesn't overwrite its result.
  const run = useRef(0);
  // Unmounted: timers stop, and a write still in flight is ignored when it resolves.
  useEffect(() => () => { run.current++; Object.values(timers.current).forEach(clearTimeout); }, []);

  const show = (next: State) => {
    const t = timers.current;
    setState(next);
    clearTimeout(t.back);
    t.back = setTimeout(() => setState("idle"), next === "failed" ? Math.max(timeout, 3000) : timeout);
    // Emptied first, then written: the same text again is a change, so it is read again.
    setSaid("");
    clearTimeout(t.speak);
    clearTimeout(t.clear);
    t.speak = setTimeout(() => setSaid(next === "copied" ? copiedLabel : failedLabel), SPEAK_MS);
    t.clear = setTimeout(() => setSaid(""), KEEP_MS);
  };

  const copy = async () => {
    const id = ++run.current;
    let text: string;
    try {
      text = typeof value === "function" ? value() : value;
    } catch {
      show("failed");
      return onCopyError?.();
    }
    const ok = await copyText(text, button.current);
    if (id !== run.current) return;
    show(ok ? "copied" : "failed");
    if (ok) onCopied?.(text);
    else onCopyError?.();
  };

  const icon = (
    <span className="copy-btn-icon" aria-hidden>
      <Svg className="copy-btn-copy"><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></Svg>
      <Svg className="copy-btn-check"><path d="M20 6 9 17l-5-5" /></Svg>
      <Svg className="copy-btn-failed"><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></Svg>
    </span>
  );
  const text = state === "copied" ? copiedLabel : state === "failed" ? failedLabel : label;

  return (
    <>
      <button
        ref={refs}
        type={type}
        aria-label={label}
        // The icon-only form has IconButton's title; it follows the result, and so does the labelled form's after a
        // failure, so a pointer user sees what to do too.
        title={title ?? (showLabel ? (state === "failed" ? failedLabel : undefined) : text)}
        disabled={disabled}
        data-state={state}
        className={cx(
          "copy-btn",
          showLabel
            ? cx("btn", variant !== "primary" && `btn-${variant}`, size !== "md" && "btn-sm")
            : cx("icon-btn", size && size !== "sm" && `icon-btn-${size}`),
          className,
        )}
        {...rest}
        onClick={(e) => {
          onClick?.(e);
          if (!e.defaultPrevented) void copy();
        }}
      >
        {icon}
        {showLabel && (
          // Every label in one grid cell, only the current one visible: the button is as wide as the longest and never
          // changes width. Hidden from the accessibility tree: the name is aria-label, the result is the live region.
          // The long failure message is read out and put in the title; the button keeps its label beside the mark.
          <span className="copy-btn-labels" aria-hidden>
            <span data-current={state !== "copied" || undefined}>{label}</span>
            <span data-current={state === "copied" || undefined}>{copiedLabel}</span>
          </span>
        )}
      </button>
      <span className="copy-btn-live" role="status" aria-live="polite" aria-atomic="true">{said}</span>
    </>
  );
}
