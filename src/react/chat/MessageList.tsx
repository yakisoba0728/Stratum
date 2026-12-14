import {
  useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type ReactNode, type Ref,
} from "react";
import { Button } from "../button/Button.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Spinner } from "../progress/Progress.js";
import { useAnnouncer } from "../virtual/announce.js";
import { useUnseen } from "../virtual/useUnseen.js";
import { useVirtualizer, type VirtualKey } from "../virtual/useVirtualizer.js";
import { chatMessages } from "./messages.js";

export interface MessageListHandle {
  /** To the newest message; following resumes. */
  scrollToEnd: (options?: { behavior?: "auto" | "smooth" }) => void;
  /** Brings a message (by key) into view. */
  scrollToMessage: (key: VirtualKey, options?: { align?: "start" | "center" | "end" | "auto"; behavior?: "auto" | "smooth" }) => void;
}

export interface MessageListProps<T> extends Omit<ComponentProps<"div">, "children"> {
  /** Oldest first. New messages come at the end, older pages at the start. */
  messages: readonly T[];
  /** A stable key per message (its id). */
  getKey: (message: T, index: number) => VirtualKey;
  /** One row: a Message, a MessageDivider, a notice. */
  children: (message: T, index: number) => ReactNode;
  /** Older messages: called near the top, once per length. The view keeps its place when they arrive above. */
  onLoadOlder?: () => void;
  /** Older messages are loading (a busy row at the top). */
  loadingOlder?: boolean;
  /**
   * What to say when a message arrives at the end (`"김하나: 내일 봬요"`), or null to say nothing (your own sends).
   * Several at once are read as a count. Default: nothing.
   */
  announce?: (message: T) => string | null | undefined;
  /** After the messages (a TypingIndicator): while at the end the view stays on it as it comes and goes. */
  footer?: ReactNode;
  /** A message's height before it is measured (px). Default 64. */
  estimateSize?: number;
  /** Shown when there are no messages. */
  empty?: ReactNode;
  handleRef?: Ref<MessageListHandle>;
}

const arrowDown = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 5v14m-6-6 6 6 6-6" />
  </svg>
);

/**
 * A conversation that opens at the newest message and stays there as messages come (and as the last one grows, a
 * streamed answer), until the reader scrolls up: then the view holds still and a "새 메시지 N개" button counts what
 * arrived. Older pages load at the top without moving what is being read. Virtualized, so a long history stays light.
 * The messages are a log (aria-live off: rows also mount as one scrolls); arrivals are announced through `announce`.
 */
export function MessageList<T>(props: MessageListProps<T>) {
  const m = useMessages(chatMessages);
  const {
    messages, getKey, children, onLoadOlder, loadingOlder, announce, footer, estimateSize = 64, empty, handleRef,
    className, style, ref, onFocus, onBlur, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, tabIndex, ...rest
  } = props;
  const count = messages.length;
  const keyAt = useMemo(() => (i: number) => getKey(messages[i]!, i), [messages, getKey]);
  const [focused, setFocused] = useState<VirtualKey | null>(null);
  const v = useVirtualizer({
    count, getItemKey: keyAt, estimateSize, initialAlign: "end", follow: "end", overscan: 6, initialCount: 15,
    onStartReached: onLoadOlder,
    keepMounted: focused === null ? undefined : [indexOfKey(focused)],
  });
  function indexOfKey(key: VirtualKey) {
    for (let i = 0; i < count; i++) if (keyAt(i) === key) return i;
    return -1;
  }
  const unseen = useUnseen(v, count, "end", v.atEnd);

  // The footer (typing) changes size outside the items: back to the end if the view was there.
  const foot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = foot.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => v.stick());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => v.stick(), [footer !== null && footer !== undefined && footer !== false]);

  // ---- Arrivals at the end, announced -------------------------------------------------------------------------------
  const [region, say] = useAnnouncer("chat-sr", 0);
  const last = useRef<{ key: VirtualKey | undefined; queue: string[]; timer?: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => {
    const end = count ? keyAt(count - 1) : undefined;
    const l = last.current;
    if (!l) {
      last.current = { key: end, queue: [] };
      return;
    }
    if (end === l.key) return;
    let from = l.key === undefined ? 0 : indexOfKey(l.key) + 1;
    l.key = end;
    if (from <= 0 || !announce) return;
    for (; from < count; from++) {
      const text = announce(messages[from]!);
      if (text) l.queue.push(text);
    }
    if (!l.queue.length) return;
    clearTimeout(l.timer);
    l.timer = setTimeout(() => {
      const q = l.queue;
      l.queue = [];
      say(q.length === 1 ? q[0]! : m.newMessages(q.length));
    }, 400);
  }, [messages]);
  useEffect(() => () => clearTimeout(last.current?.timer), []);

  useImperativeHandle(handleRef, () => ({
    scrollToEnd: (o) => v.scrollToEnd(o),
    scrollToMessage: (key, o) => {
      const i = indexOfKey(key);
      if (i >= 0) v.scrollToIndex(i, o);
    },
  }));

  const scrollRefs = useMergedRefs(ref, v.scrollRef);
  const label = ariaLabel ?? (ariaLabelledby ? undefined : m.list);

  return (
    <div className={cx("message-list", className)} style={style} data-at-end={v.atEnd ? "" : undefined}>
      <div
        {...rest}
        ref={scrollRefs}
        className="message-list-scroller"
        role="log"
        aria-live="off"
        aria-label={label}
        aria-labelledby={ariaLabelledby}
        aria-busy={loadingOlder || undefined}
        tabIndex={tabIndex ?? 0}
        onFocus={(e) => {
          onFocus?.(e);
          const row = (e.target as HTMLElement).closest<HTMLElement>("[data-message-index]");
          const i = row ? Number(row.dataset.messageIndex) : -1;
          setFocused(i >= 0 && i < count ? keyAt(i) : null);
        }}
        onBlur={(e) => {
          onBlur?.(e);
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(null);
        }}
      >
        {loadingOlder && (
          <div className="message-list-loading" role="status">
            <Spinner size="sm" aria-hidden label="" />
            <span>{m.loadingOlder}</span>
          </div>
        )}
        {count === 0 ? (
          <div className="message-list-empty">{empty ?? m.empty}</div>
        ) : (
          <div ref={v.listRef} className="message-list-items" style={{ paddingBlockStart: v.before, paddingBlockEnd: v.after }}>
            {v.items.map((it) => (
              <div
                key={it.key}
                ref={v.measureElement}
                data-index={it.index}
                data-message-index={it.index}
                className="message-list-row"
                data-kept={it.kept ? "" : undefined}
                style={it.kept ? { position: "absolute", insetBlockStart: it.start, insetInline: 0 } : undefined}
              >
                {children(messages[it.index]!, it.index)}
              </div>
            ))}
          </div>
        )}
        <div ref={foot} className="message-list-footer">{footer}</div>
      </div>
      {!v.atEnd && count > 0 && (
        <div className="message-list-jump">
          <Button size="sm" variant="secondary" icon={arrowDown} onClick={() => v.scrollToEnd({ behavior: "smooth" })}>
            {unseen > 0 ? m.newMessages(unseen) : m.jump}
          </Button>
        </div>
      )}
      {region}
    </div>
  );
}
