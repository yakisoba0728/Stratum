import type { ComponentProps, CSSProperties } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { progressMessages } from "./messages.js";

export interface ProgressProps extends ComponentProps<"div"> {
  /** Omit (or null) for indeterminate: work is happening but how much is left is unknown. */
  value?: number | null;
  max?: number;
  /** linear: a bar that fills the width (default). circle: a ring. */
  variant?: "linear" | "circle";
  /** Accessible name, unless aria-label or aria-labelledby is given. */
  label?: string;
  /** The ring's size, as Spinner's: sm 16px, md 18px, lg 24px (default, as before). Linear bars ignore it. */
  size?: "sm" | "md" | "lg";
}

/** A progress bar or ring (role progressbar). The fill eases to each new value; indeterminate sweeps instead. */
export function Progress(props: ProgressProps) {
  const m = useMessages(progressMessages);
  const { value, max: maxProp = 100, variant = "linear", label = m.label, size, className, style, children, ...rest } = props;
  // As <progress>: a max that isn't above 0 counts as 1 (so 0 of 0 is empty, anything more is complete, never NaN).
  const max = maxProp > 0 && Number.isFinite(maxProp) ? maxProp : 1;
  const known = value !== undefined && value !== null && !Number.isNaN(value);
  const ratio = known ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={rest["aria-labelledby"] ? undefined : label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={known ? Math.min(max, Math.max(0, value)) : undefined}
      data-state={known ? (ratio === 1 ? "complete" : "loading") : "indeterminate"}
      className={cx(variant === "circle" ? "progress-circle" : "progress", variant === "circle" && size && size !== "lg" && `progress-circle-${size}`, className)}
      style={{ "--progress": ratio, ...style } as CSSProperties}
      {...rest}
    >
      {variant === "circle" ? (
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle className="progress-circle-track" cx="12" cy="12" r="10" />
          <circle className="progress-circle-bar" cx="12" cy="12" r="10" />
        </svg>
      ) : (
        <div className="progress-bar" />
      )}
      {children}
    </div>
  );
}

export interface SpinnerProps extends ComponentProps<"span"> {
  /** sm 16px, md 18px (default), lg 24px. */
  size?: "sm" | "md" | "lg";
  /** Accessible name, unless aria-label is given. */
  label?: string;
}

/** A small turning arc for inline busy states (an indeterminate progressbar with a name). */
export function Spinner(props: SpinnerProps) {
  const m = useMessages(progressMessages);
  const { size, label = m.spinner, className, ...rest } = props;
  return <span role="progressbar" aria-label={label} className={cx("spinner", size && size !== "md" && `spinner-${size}`, className)} {...rest} />;
}
