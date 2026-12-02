import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";

export type StatProps = ComponentProps<"dl">;

/**
 * One figure with its name: a description list (`<dl>`), so the label is a term and the value, change and note are its
 * descriptions. Lay several out with the `.stat-grid` class on their container.
 */
function StatRoot({ className, ...rest }: StatProps) {
  return <dl className={cx("stat", className)} {...rest} />;
}

function StatLabel({ className, ...rest }: ComponentProps<"dt">) {
  return <dt className={cx("stat-label", className)} {...rest} />;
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
  /** The word read after the change for assistive technology, in place of "증가", "감소" or "변동 없음". "" reads none. */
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
  const m = useMessages().stat;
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

/**
 * A slot for a small chart (a sparkline), under the text and as wide as the stat. A chart that
 * only decorates should be `aria-hidden`; one that informs needs its own accessible name.
 */
function StatChart({ className, ...rest }: ComponentProps<"dd">) {
  return <dd className={cx("stat-chart", className)} {...rest} />;
}

export const Stat = Object.assign(StatRoot, { Label: StatLabel, Value: StatValue, Delta: StatDelta, Help: StatHelp, Chart: StatChart });
export { StatLabel, StatValue, StatDelta, StatHelp, StatChart };
