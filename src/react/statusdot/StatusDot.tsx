import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { hasContent } from "../internal/content.js";
import { useMessages } from "../locale/LocaleProvider.js";
import type { Messages } from "../locale/messages.js";
import { statusTone, type StatusName, type StatusTone } from "./status.js";

export interface StatusDotProps extends Omit<ComponentProps<"span">, "children"> {
  /**
   * The status, in status-page words: operational (success), degraded (warning), partial-outage and outage (danger),
   * maintenance (info), unknown. Picks the tone and the word read to assistive technology.
   */
  status?: StatusName;
  /** The colour family, over the status's own (an app with its own status names maps them here). Default: from `status`, else "neutral". */
  tone?: StatusTone;
  /** sm is Badge's 6px dot; md (default) 8px; lg 10px. */
  size?: "sm" | "md" | "lg";
  /**
   * How the tone is drawn. dot: a disc in the tone colour (unknown is a hollow ring). shape: a different shape per tone
   * (circle, triangle, square, diamond, ring), so it never rests on colour. icon: the tone's line icon (Alert's marks).
   * In forced-colours mode a dot is drawn as its shape, since the colours are gone there.
   */
  mark?: "dot" | "shape" | "icon";
  /** A slow ring that spreads out from the mark: "live". Stops under reduced motion. */
  pulse?: boolean;
  /** Visible text beside the mark (a status word, or a service name). */
  children?: ReactNode;
  /**
   * The words read to assistive technology after the children (visually hidden). Default: the status's (or the tone's)
   * word ("정상", "장애" / "Operational", "Outage") when there are no children, none when there are (the children are
   * taken to say it). Give it
   * with a service name as the children: `<StatusDot status="outage" label="장애">결제 API</StatusDot>`. "" reads none.
   */
  label?: string;
}

const KEY: Record<StatusName, keyof Messages["statusDot"]> = {
  operational: "operational", degraded: "degraded", "partial-outage": "partialOutage", outage: "outage", maintenance: "maintenance", unknown: "unknown",
};

/** The default word for a status, or for a tone without one (internal: StatusStrip, IncidentBanner and Stat use it). */
export function statusWord(m: Messages["statusDot"], status: StatusName | undefined, tone: StatusTone): string {
  return status && KEY[status] ? m[KEY[status]] : m[tone];
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
// Alert's marks (Toast's circles, Dialog's triangle), with a minus for neutral and a question mark for unknown.
const ICONS: Record<StatusTone, ReactNode> = {
  success: <Svg><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></Svg>,
  warning: <Svg><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></Svg>,
  danger: <Svg><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></Svg>,
  info: <Svg><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></Svg>,
  neutral: <Svg><circle cx="12" cy="12" r="10" /><path d="M8 12h8" /></Svg>,
  unknown: <Svg><circle cx="12" cy="12" r="10" strokeDasharray="3 3.3" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.3-2.4 3.6" /><path d="M12 17h.01" /></Svg>,
};

/**
 * One status at a glance: a mark in the tone's colour and, beside it, a word. The word is visible (the children) or
 * read only by assistive technology (`label`, by default the status's own word), so the colour is never the only sign;
 * `mark="shape"` or `"icon"` also gives every tone its own shape. The same 6px disc as Badge's `dot` at `size="sm"`.
 */
export function StatusDot(props: StatusDotProps) {
  const m = useMessages().statusDot;
  const { status, tone: toneProp, size = "md", mark = "dot", pulse, children, label, className, ...rest } = props;
  const tone = toneProp ?? (status ? statusTone(status) : "neutral");
  const visible = hasContent(children);
  const said = label ?? (visible ? "" : statusWord(m, status, tone));
  return (
    <span
      className={cx("statusdot", className)}
      data-tone={tone}
      data-status={status}
      data-size={size}
      data-mark={mark}
      data-pulse={pulse || undefined}
      {...rest}
    >
      <span className="statusdot-mark" aria-hidden="true">{mark === "icon" && ICONS[tone]}</span>
      {visible && <span className="statusdot-label">{children}</span>}
      {said && <span className="statusdot-sr">{visible ? ` ${said}` : said}</span>}
    </span>
  );
}
