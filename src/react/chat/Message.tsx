import { Children, isValidElement, useMemo, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { formatAbsolute, toTime, type DateInput } from "../relativetime/format.js";
import type { MessageGroup } from "./group.js";
import { chatMessages } from "./messages.js";

export type MessageStatus = "sending" | "sent" | "delivered" | "read" | "failed";

export interface MessageProps extends ComponentProps<"div"> {
  /** received (default): at the inline start, with avatar and name. sent: at the inline end, in the accent. */
  side?: "received" | "sent";
  /** The author's name: shown above the first bubble of a run (received), and read out before every message. */
  author?: ReactNode;
  /** The author's name for screen readers when `author` isn't text. */
  authorLabel?: string;
  /** Beside the last bubble of a run (received). */
  avatar?: ReactNode;
  /** When it was sent: shown under the last bubble of a run (hours and minutes; the full date in its title). */
  time?: DateInput;
  /** The time zone for `time` (default the browser's; give one for the server render). */
  timeZone?: string;
  /** Sent messages: sending, sent, delivered, read, or failed (then a "retry" button with `onRetry`). */
  status?: MessageStatus;
  onRetry?: () => void;
  /** Its place in a run from one author (`messageGroups`). Default single. */
  group?: MessageGroup;
  /** Bubbles (MessageBubble, MessageAttachment); plain text becomes one bubble. */
  children?: ReactNode;
}

const Svg = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const STATUS_ICON: Record<MessageStatus, ReactNode> = {
  sending: <Svg><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 1.5" /></Svg>,
  sent: <Svg><path d="m5 12 5 5 9-10" /></Svg>,
  delivered: <Svg><path d="m2 12 5 5 9-10M12 16l1 1 9-10" /></Svg>,
  read: <Svg><path d="m2 12 5 5 9-10M12 16l1 1 9-10" /></Svg>,
  failed: <Svg><circle cx="12" cy="12" r="9" /><path d="M12 8v5m0 3h.01" /></Svg>,
};

/** One bubble of a message: text, or anything (a link preview, a code block). */
export function MessageBubble({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("message-bubble", className)} {...rest} />;
}

/** Hours and minutes in the locale ("오후 3:04"); the full date and time for the title. */
export function useMessageTime(time: DateInput | undefined, timeZone?: string) {
  const locale = useIntlLocale();
  return useMemo(() => {
    if (time === undefined) return null;
    const t = toTime(time);
    if (Number.isNaN(t)) return null;
    return {
      iso: new Date(t).toISOString(),
      short: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone }).format(t),
      full: formatAbsolute(t, locale, undefined, timeZone),
    };
  }, [time, timeZone, locale]);
}

/**
 * A chat message: bubbles at the start (received) or the end (sent), the author's avatar and name once per run, the
 * time and delivery status under the run's last bubble, and a retry for a failed send. Every message reads its author
 * first (hidden text when not shown), so a run makes sense message by message too.
 */
export function Message(props: MessageProps) {
  const m = useMessages(chatMessages);
  const { side = "received", author, authorLabel, avatar, time, timeZone, status, onRetry, group = "single", className, children, ...rest } = props;
  const sent = side === "sent";
  const first = group === "single" || group === "first", last = group === "single" || group === "last";
  const when = useMessageTime(time, timeZone);
  const showMeta = last || status === "failed" || status === "sending";
  const named = typeof author === "string" || typeof author === "number" ? String(author) : authorLabel;
  const bubbles = Children.toArray(children).map((c, i) =>
    typeof c === "string" || typeof c === "number" || (isValidElement(c) && c.type === "br") ? <MessageBubble key={`t${i}`}>{c}</MessageBubble> : c,
  );
  return (
    <div {...rest} className={cx("message", className)} data-side={side} data-group={group} data-status={status}>
      {!sent && <div className="message-avatar">{last ? avatar : null}</div>}
      <div className="message-main">
        {!sent && first && author !== undefined ? (
          <div className="message-author">{author}</div>
        ) : (sent || named) ? (
          <span className="chat-sr">{sent ? m.you : named}</span>
        ) : null}
        <div className="message-bubbles">{bubbles}</div>
        {showMeta && (when || status) && (
          <div className="message-meta">
            {when && <time dateTime={when.iso} title={when.full} suppressHydrationWarning>{when.short}</time>}
            {status && (
              <span className="message-status" data-status={status}>
                {STATUS_ICON[status]}
                <span className={status === "failed" ? undefined : "chat-sr"}>{m.status[status]}</span>
              </span>
            )}
            {status === "failed" && onRetry && (
              <button type="button" className="message-retry" onClick={onRetry}>{m.retry}</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
