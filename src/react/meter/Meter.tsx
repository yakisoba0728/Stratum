import { useId, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useIntlLocale } from "../locale/LocaleProvider.js";
import { meterTone } from "./tone.js";

// Bundlers replace process.env.NODE_ENV in an app's build; without one (a plain browser) there is no process: no warning.
declare const process: { env: { NODE_ENV?: string } } | undefined;
const warned = new Set<string>();
/** A console warning in development only, once per message. */
function devWarn(message: string) {
  if (typeof process === "undefined" || process.env.NODE_ENV === "production" || warned.has(message)) return;
  warned.add(message);
  console.warn(`[Stratum] ${message}`);
}

export interface MeterProps extends Omit<ComponentProps<"div">, "children"> {
  value: number;
  min?: number;
  max?: number;
  /** Upper end of the low region (as `<meter low>`). With `high` and `optimum`, picks the bar's tone. */
  low?: number;
  /** Lower end of the high region (as `<meter high>`). */
  high?: number;
  /**
   * The best value (as `<meter optimum>`): the tone is success in its region, warning one region away and danger two
   * away. Defaults to the middle of the range. Without `low` and `high` the bar takes the accent colour.
   */
  optimum?: number;
  /** Visible name, above the bar (beside the ring). Without it, name the meter with aria-label or aria-labelledby. */
  label?: ReactNode;
  /**
   * The value as words: shown beside the label and given to assistive technology as `aria-valuetext`. Defaults to the
   * share of the range as a percentage ("37%").
   */
  valueText?: string | ((value: number, ratio: number) => string);
  /** Shows the value text (default true when there is a label, or in the ring). */
  showValue?: boolean;
  /** linear: a bar (default). circle: a ring with the value in the middle. */
  variant?: "linear" | "circle";
  /** Locale of the default percentage. Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
}

/** The percent format, in Korean for a malformed locale tag (DataTable and RelativeTime fall back the same way). */
function percent(locale: string) {
  const options = { style: "percent", maximumFractionDigits: 0 } as const;
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat("ko-KR", options);
  }
}

/**
 * Native props go to the outer box; aria-label, aria-labelledby and aria-describedby go to the meter itself.
 *
 * A gauge of a known quantity within a range (storage used, a quota, a score): `role="meter"`, not a progress bar,
 * because nothing is under way. The thresholds colour the bar success, warning or danger; the value also reads as
 * text, so the colour is never the only sign. The fill eases to each new value; reduced motion sets it at once.
 */
export function Meter({
  value, min = 0, max: maxProp = 100, low, high, optimum, label, valueText, showValue, variant = "linear", locale: localeProp,
  className, style, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, ...rest
}: MeterProps) {
  const locale = useIntlLocale(localeProp);
  const max = maxProp > min && Number.isFinite(maxProp) ? maxProp : min + 1;
  if (max !== maxProp) devWarn(`Meter: max (${maxProp}) must be a number above min (${min}); using ${max}.`);
  const v = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  const ratio = (v - min) / (max - min);
  const tone = meterTone(v, { min, max, low, high, optimum });
  const text = typeof valueText === "function" ? valueText(v, ratio) : valueText ?? percent(locale).format(ratio);
  const labelId = useId();
  const named = ariaLabel !== undefined || ariaLabelledby !== undefined;
  const show = showValue ?? (variant === "circle" || label != null);
  const circle = variant === "circle";

  const gauge = (
    <div
      role="meter"
      className={circle ? "meter-ring" : "meter-track"}
      aria-label={ariaLabel}
      aria-labelledby={named ? ariaLabelledby : label != null ? labelId : undefined}
      aria-describedby={ariaDescribedby}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={v}
      aria-valuetext={text}
    >
      {circle ? (
        <>
          <svg viewBox="0 0 36 36" aria-hidden>
            <circle className="meter-ring-track" cx="18" cy="18" r="15.5" />
            <circle className="meter-ring-bar" cx="18" cy="18" r="15.5" pathLength="100" />
          </svg>
          {show && <span className="meter-value" aria-hidden="true">{text}</span>}
        </>
      ) : (
        <div className="meter-bar" />
      )}
    </div>
  );

  return (
    <div className={cx("meter", circle && "meter-circle", className)} data-tone={tone} data-empty={ratio === 0 || undefined} style={{ "--meter": ratio, ...style } as CSSProperties} {...rest}>
      {circle ? (
        <>
          {gauge}
          {label != null && <span className="meter-label" id={labelId}>{label}</span>}
        </>
      ) : (
        <>
          {(label != null || show) && (
            <div className="meter-header">
              {label != null && <span className="meter-label" id={labelId}>{label}</span>}
              {show && <span className="meter-value" aria-hidden="true">{text}</span>}
            </div>
          )}
          {gauge}
        </>
      )}
    </div>
  );
}
