import { Children, createContext, isValidElement, useContext, useEffect, useRef, type ComponentProps, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { hasContent } from "../internal/content.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { timelineMessages } from "./messages.js";

export type TimelineTone = "accent" | "success" | "warning" | "danger" | "neutral";
export type TimelineStatus = "done" | "current" | "upcoming" | "pending";

interface ItemContext {
  index: number;
  total: number;
  status: TimelineStatus;
  /** The line after this item is filled (it is behind the active item). */
  filled: boolean;
  /** Where this line falls among those filling (or emptying) together: they go one after another. */
  order: number;
  /** The next item is pending: the line toward it is dashed. */
  toPending: boolean;
}
const TimelineItemContext = createContext<ItemContext | null>(null);

export interface TimelineProps extends ComponentProps<"ol"> {
  /**
   * Index of the current item. Items before it are done and the line runs filled up to it; items after it are upcoming
   * (hollow). Without it every item is a past event and no line is filled.
   */
  active?: number;
  /** start: the line along the start edge, content after it (default). alternate: the line in the middle, items on
   * alternating sides with the time across from them; narrower than 560px (its own width) it falls back to start. */
  align?: "start" | "alternate";
  size?: "sm" | "md";
}

/**
 * Events in order: an `<ol>` of items, each with a dot (or an icon) on a line, a title, a time and a description.
 * `active` marks the current item (`aria-current`): the line fills up to it, one segment after another, and empties
 * faster going back. A pending item (still to come, not yet scheduled) has a dashed dot and line and reads its status
 * after the title. Times are any node; `RelativeTime` fits ("3분 전", the full date on hover).
 */
function TimelineRoot({ active, align = "start", size = "md", className, children, ...rest }: TimelineProps) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<TimelineItemProps>[];
  const total = items.length;
  const at = active === undefined ? -1 : Math.min(Math.max(Math.round(active), 0), total);
  // What the lines last showed: lines that change together fill (or empty) in order, starting from it.
  const shown = useRef(at);
  const from = shown.current;
  useEffect(() => void (shown.current = at), [at]);
  return (
    <div className="timeline-frame">
      <ol className={cx("timeline", className)} data-align={align} data-size={size === "sm" ? "sm" : undefined} {...rest}>
        {items.map((child, i) => {
          const pending = !!child.props.pending;
          const status: TimelineStatus = pending ? "pending" : at < 0 || i < at ? "done" : i === at ? "current" : "upcoming";
          const filled = at >= 0 && i < at;
          const changing = filled !== (from >= 0 && i < from);
          const order = changing ? (at > from ? i - Math.max(from, 0) : Math.min(from, total - 1) - 1 - i) : 0;
          const next = items[i + 1];
          const ctx: ItemContext = { index: i, total, status, filled, order: Math.max(0, order), toPending: !!next?.props.pending };
          return <TimelineItemContext key={child.key ?? i} value={ctx}>{child}</TimelineItemContext>;
        })}
      </ol>
    </div>
  );
}

export interface TimelineItemProps extends Omit<ComponentProps<"li">, "title"> {
  /** What happened ("결제 완료", "Shipped"). */
  title?: ReactNode;
  /** When: text, a `<time>`, or a `RelativeTime`. */
  time?: ReactNode;
  /** An icon (an `<svg>`) in place of the dot; the dot grows to a ring that holds it. */
  icon?: ReactNode;
  /** The dot's colour. Default accent; upcoming and pending items stay hollow whatever the tone. */
  tone?: TimelineTone;
  /** Still to come: a dashed dot and a dashed line toward it, and "대기 중" / "Pending" read after the title. */
  pending?: boolean;
  /** Read after the title of a pending item, in place of "대기 중" / "Pending". "" reads nothing. */
  pendingLabel?: string;
  /** The description, under the title. */
  children?: ReactNode;
}

/** One event of a Timeline. Native props go to the `<li>`. */
function TimelineItem(props: TimelineItemProps) {
  const m = useMessages(timelineMessages);
  const { title, time, icon, tone = "accent", pending, pendingLabel = m.pending, className, style, children, ...rest } = props;
  const ctx = useContext(TimelineItemContext) ?? { index: 0, total: 1, status: pending ? "pending" : "done", filled: false, order: 0, toPending: false };
  const last = ctx.index === ctx.total - 1;
  return (
    <li
      className={cx("timeline-item", className)}
      data-status={ctx.status}
      data-tone={tone === "accent" ? undefined : tone}
      data-side={ctx.index % 2 ? "start" : "end"}
      data-icon={icon != null || undefined}
      aria-current={ctx.status === "current" ? "step" : undefined}
      style={style}
      {...rest}
    >
      <span className="timeline-dot" aria-hidden="true">{icon}</span>
      {!last && (
        <span
          className="timeline-line"
          data-filled={ctx.filled || undefined}
          data-dashed={ctx.toPending || undefined}
          style={{ "--timeline-order": ctx.order } as CSSProperties}
          aria-hidden="true"
        />
      )}
      {hasContent(title) && (
        <div className="timeline-title">
          {title}
          {ctx.status === "pending" && pendingLabel && <span className="timeline-status">, {pendingLabel}</span>}
        </div>
      )}
      {hasContent(time) && <div className="timeline-time">{time}</div>}
      {hasContent(children) && <div className="timeline-body">{children}</div>}
    </li>
  );
}

export const Timeline = Object.assign(TimelineRoot, { Item: TimelineItem });
export { TimelineItem };
