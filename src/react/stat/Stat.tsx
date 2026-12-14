import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { statusTone, statusWord, type StatusName, type StatusTone } from "../statusdot/status.js";
import { statMessages } from "./messages.js";
import { statusDotMessages } from "../statusdot/messages.js";

export interface StatProps extends ComponentProps<"dl"> {
  /**
   * The state of what the figure measures, in StatusDot's words (operational, degraded, outage…): a band in its colour
   * along the start edge and a StatusDot before the label, whose word is read after it.
   */
  status?: StatusName;
  /** The colour family directly (over the status's own): success, warning, danger, info, neutral or unknown. */
  tone?: StatusTone;
  /** The StatusDot before the label when there is a status or tone (default true); false keeps only the band. */
  dot?: boolean;
}

const StatContext = createContext<{ status?: StatusName; tone?: StatusTone; dot: boolean } | null>(null);

/**
 * One figure with its name: a description list (`<dl>`), so the label is a term and the value, change and note are its
 * descriptions. Lay several out with the `.stat-grid` class on their container. With `status` or `tone` it shows the
 * state of what it measures: a band along its start edge and a StatusDot before the label.
 */
function StatRoot({ status, tone: toneProp, dot = true, className, children, ...rest }: StatProps) {
  const tone = toneProp ?? (status ? statusTone(status) : undefined);
  const dl = <dl className={cx("stat", className)} data-tone={tone} data-status={status} {...rest}>{children}</dl>;
  return tone ? <StatContext value={{ status, tone, dot }}>{dl}</StatContext> : dl;
}

/** The figure's name. In a Stat with a status, a StatusDot comes first and the status word is read after the name. */
function StatLabel({ className, children, ...rest }: ComponentProps<"dt">) {
  const ctx = useContext(StatContext);
  const m = useMessages(statusDotMessages);
  if (!ctx?.tone) return <dt className={cx("stat-label", className)} {...rest}>{children}</dt>;
  return (
    <dt className={cx("stat-label", className)} {...rest}>
      {/* StatusDot's markup for a small mark with no words (`<StatusDot size="sm" label="">`), written out so that a
          Stat doesn't bring StatusDot's icons into every bundle that uses it. */}
      {ctx.dot && (
        <span className="statusdot stat-label-dot" data-tone={ctx.tone} data-status={ctx.status} data-size="sm" data-mark="dot">
          <span className="statusdot-mark" aria-hidden="true" />
        </span>
      )}
      {children}
      <span className="stat-status-word">, {statusWord(m, ctx.status, ctx.tone)}</span>
    </dt>
  );
}

/** The figure itself. Put an `AnimatedNumber` in it to animate changes. */
function StatValue({ className, ...rest }: ComponentProps<"dd">) {
  return <dd className={cx("stat-value", className)} {...rest} />;
}

export interface StatDeltaProps extends ComponentProps<"dd"> {
  /** Which way the figure moved: up, down or flat. Draws the arrow and picks the default tone and spoken word. */
  trend: "up" | "down" | "flat";
  /**
   * Whether the move is good or bad. By default up is success and down is danger; give `tone="success"` for a fall that
   * is good (costs, errors, response time), `tone="danger"` for a rise that is bad, `tone="warning"` for a move to watch.
   */
  tone?: "success" | "warning" | "danger" | "neutral";
  /** The word read after the change for assistive technology, in place of "증가" / "increase", "감소" / "decrease" or
   * "변동 없음" / "no change". "" reads none. */
  trendLabel?: string;
}

const ARROW: Record<StatDeltaProps["trend"], ReactNode> = {
  up: <path d="M12 19V5M5 12l7-7 7 7" />,
  down: <path d="M12 5v14M19 12l-7 7-7-7" />,
  flat: <path d="M5 12h14" />,
};

/**
 * The change: an arrow and the amount ("12%"), in the tone. The arrow is hidden from assistive technology; a visually
 * hidden word after the amount says the direction ("12% 증가"), so it never rests on the colour or the arrow alone.
 */
function StatDelta(props: StatDeltaProps) {
  const m = useMessages(statMessages);
  const { trend, tone, trendLabel = m[trend], className, children, ...rest } = props;
  const t = tone ?? (trend === "up" ? "success" : trend === "down" ? "danger" : "neutral");
  return (
    <dd className={cx("stat-delta", className)} data-trend={trend} data-tone={t} {...rest}>
      <svg className="stat-delta-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {ARROW[trend]}
      </svg>
      <span>{children}</span>
      {trendLabel && <span className="stat-delta-trend"> {trendLabel}</span>}
    </dd>
  );
}

/** A short note under the figure ("지난달 대비"). */
function StatHelp({ className, ...rest }: ComponentProps<"dd">) {
  return <dd className={cx("stat-help", className)} {...rest} />;
}

export interface StatChartProps extends ComponentProps<"dd"> {
  /**
   * Under the text, as wide as the stat ("bottom", default), or beside the value ("end", --stat-chart-width wide).
   * Either way it is --stat-chart-height tall (32px) and the chart inside fills it, drawn in the stat's tone (or the
   * accent) through currentColor.
   */
  placement?: "bottom" | "end";
}

/**
 * A slot for a small chart (a Sparkline): it sizes whatever chart is put in it (an <svg>, or a component's root) to
 * its box. A chart that only decorates should be `aria-hidden`; one that informs needs its own accessible name.
 */
function StatChart({ placement = "bottom", className, ...rest }: StatChartProps) {
  return <dd className={cx("stat-chart", className)} data-placement={placement === "end" ? "end" : undefined} {...rest} />;
}

export const Stat = Object.assign(StatRoot, { Label: StatLabel, Value: StatValue, Delta: StatDelta, Help: StatHelp, Chart: StatChart });
export { StatLabel, StatValue, StatDelta, StatHelp, StatChart };
