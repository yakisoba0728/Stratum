import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { hasContent } from "../internal/content.js";
import { IconButton } from "../button/Button.js";
import { alertMessages } from "./messages.js";

export type AlertTone = "neutral" | "info" | "success" | "warning" | "danger";

export interface AlertProps extends Omit<ComponentProps<"div">, "title"> {
  tone?: AlertTone;
  /** Bold first line. For more control, put `Alert.Title` in the children instead. */
  title?: ReactNode;
  /** Makes `title` a heading of this level (to fit the page outline); without it the title is a plain paragraph. */
  level?: 2 | 3 | 4 | 5 | 6;
  /** An <svg>. Defaults to the tone's icon (the same marks Toast and Dialog use); `null` hides it. */
  icon?: ReactNode;
  /** Buttons or links under the text (`Alert.Actions` in the children does the same). */
  action?: ReactNode;
  /** Shows a close button; the alert does not hide itself, so remove it here (and move focus if the button had it). */
  onDismiss?: () => void;
  /** Accessible name of the close button. */
  dismissLabel?: string;
  /**
   * Announces the alert to screen readers: "polite" is `role="status"`, "assertive" is `role="alert"` (an urgent error).
   * Leave it off for content that is part of the page from the start (a notice on load is not news); set it on an alert
   * that appears or changes in response to something the user did. Screen readers reliably read a live region whose
   * content changes; one inserted with its content already in it is often skipped when polite (assertive is read). So
   * for a polite message, keep the Alert mounted and change its children, or mount it empty and fill it after.
   */
  live?: "polite" | "assertive";
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
// Toast's circle marks for info, success and danger; Dialog's triangle for warning.
const info = <Svg><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></Svg>;
const ICONS: Record<AlertTone, ReactNode> = {
  neutral: info,
  info,
  success: <Svg><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></Svg>,
  warning: <Svg><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></Svg>,
  danger: <Svg><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></Svg>,
};
const CLOSE = <Svg><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>;

/**
 * An inline message in the flow of the page: a tone, an icon, an optional bold title, the text and what to do about it.
 * A plain block by default (no live region); `live` makes it announce itself.
 */
function AlertRoot(props: AlertProps) {
  const m = useMessages(alertMessages);
  const { tone = "neutral", title, level, icon, action, onDismiss, dismissLabel = m.dismiss, live, className, children, ...rest } = props;
  const mark = icon === undefined ? ICONS[tone] : icon;
  return (
    <div
      role={live === "assertive" ? "alert" : live === "polite" ? "status" : undefined}
      className={cx("alert", className)}
      data-tone={tone}
      {...rest}
    >
      {hasContent(mark) && <span className="alert-icon" aria-hidden>{mark}</span>}
      <div className="alert-content">
        {hasContent(title) && <AlertTitle level={level}>{title}</AlertTitle>}
        {children}
        {hasContent(action) && <AlertActions>{action}</AlertActions>}
      </div>
      {onDismiss && <IconButton size="xs" className="alert-close" label={dismissLabel} icon={CLOSE} onClick={() => onDismiss()} />}
    </div>
  );
}

export interface AlertTitleProps extends ComponentProps<"p"> {
  /** A heading of this level (to fit the page outline); without it a plain paragraph. */
  level?: 2 | 3 | 4 | 5 | 6;
}

/** The bold first line. */
function AlertTitle({ level, className, ...rest }: AlertTitleProps) {
  const T = level ? (`h${level}` as const) : "p";
  return <T className={cx("alert-title", className)} {...rest} />;
}

/** The body text; plain children work too, this just gives a block its own element. */
function AlertDescription({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("alert-description", className)} {...rest} />;
}

/** Buttons or links under the text, left-aligned. */
function AlertActions({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("alert-actions", className)} {...rest} />;
}

export const Alert = Object.assign(AlertRoot, { Title: AlertTitle, Description: AlertDescription, Actions: AlertActions });
export { AlertTitle, AlertDescription, AlertActions };
