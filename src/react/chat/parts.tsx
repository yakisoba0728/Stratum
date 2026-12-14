import { useMemo, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useHydrated } from "../internal/platform.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { Progress } from "../progress/Progress.js";
import { toTime, type DateInput } from "../relativetime/format.js";
import { dayLabel } from "./group.js";
import { chatMessages } from "./messages.js";

// ---- MessageAttachment ---------------------------------------------------------------------------------------------

export interface MessageAttachmentProps extends Omit<ComponentProps<"div">, "children"> {
  /** The file's name. */
  name: string;
  /** Its size in bytes ("1.2 MB"). */
  size?: number;
  /** An image to show instead of the file card (a thumbnail URL, or an object URL while uploading). */
  preview?: string;
  /** Where to open or download it (the name becomes a link). */
  href?: string;
  /** Uploading: 0–100 (a bar), or null for unknown. Omit when done. */
  progress?: number | null;
  /** Cancel an upload in progress (a button while `progress` is set). */
  onCancel?: () => void;
  /** It failed: the reason, shown in place of the size. */
  error?: ReactNode;
  /** Take it out (an attachment waiting in the Composer). */
  onRemove?: () => void;
}

/** "1.2 MB" in the locale. */
function bytes(n: number, locale: string) {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;
  let i = 0, v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return new Intl.NumberFormat(locale, { style: "unit", unit: units[i], unitDisplay: "short", maximumFractionDigits: i ? 1 : 0 }).format(v);
}

const X = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
);
const FILE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" /><path d="M14 3v5h5" />
  </svg>
);

/**
 * A file in a message or waiting in the Composer: an image preview or a file card (name, size), a progress bar while it
 * uploads (with cancel), an error, and a remove button.
 */
export function MessageAttachment(props: MessageAttachmentProps) {
  const m = useMessages(chatMessages).attachment;
  const locale = useIntlLocale();
  const { name, size, preview, href, progress, onCancel, error, onRemove, className, ...rest } = props;
  const uploading = progress !== undefined;
  const pct = typeof progress === "number" ? Math.round(Math.max(0, Math.min(100, progress))) : null;
  const title = href ? <a className="attachment-name" href={href} target="_blank" rel="noreferrer" download={preview ? undefined : name}>{name}</a> : <span className="attachment-name">{name}</span>;
  const detail = error ?? (uploading ? (pct === null ? m.uploading : m.uploadingPct(pct)) : size !== undefined ? bytes(size, locale) : null);
  return (
    <div {...rest} className={cx("attachment", preview && "attachment-image", className)} data-uploading={uploading ? "" : undefined} data-error={error ? "" : undefined}>
      {preview ? (
        <img className="attachment-preview" src={preview} alt={name} />
      ) : (
        <span className="attachment-icon">{FILE}</span>
      )}
      <div className="attachment-text">
        {title}
        {detail !== null && <span className="attachment-detail">{detail}</span>}
        {uploading && <Progress className="attachment-progress" value={pct} label={m.uploadingOf(name)} />}
      </div>
      {uploading && onCancel && (
        <button type="button" className="attachment-action" aria-label={m.cancel(name)} title={m.cancel(name)} onClick={onCancel}>{X}</button>
      )}
      {!uploading && onRemove && (
        <button type="button" className="attachment-action" aria-label={m.remove(name)} title={m.remove(name)} onClick={onRemove}>{X}</button>
      )}
    </div>
  );
}

// ---- TypingIndicator -----------------------------------------------------------------------------------------------

export interface TypingIndicatorProps extends ComponentProps<"div"> {
  /** Who is typing ("김하나님이 입력 중"); none: just "입력 중". */
  names?: string[];
  /** The text instead of the one from `names`. */
  label?: string;
  /** The text beside the dots (it is always read out). */
  showLabel?: boolean;
  /** Like a received message: an avatar beside the dots. */
  avatar?: ReactNode;
}

/** Three dots that pulse while someone types (still under reduced motion), read once as a polite status. */
export function TypingIndicator({ names = [], label, showLabel, avatar, className, ...rest }: TypingIndicatorProps) {
  const m = useMessages(chatMessages);
  const text = label ?? m.typing(names);
  return (
    <div {...rest} className={cx("typing", className)} role="status">
      {avatar !== undefined && <div className="message-avatar">{avatar}</div>}
      <span className="typing-dots" aria-hidden>
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </span>
      <span className={showLabel ? "typing-label" : "chat-sr"}>{text}</span>
    </div>
  );
}

// ---- MessageDivider ------------------------------------------------------------------------------------------------

export interface MessageDividerProps extends ComponentProps<"div"> {
  /** The day it starts: "오늘", "어제", or the date. Or give `children`. */
  date?: DateInput;
  /** "Now" for the server render and the hydrating one; the clock after. */
  now?: DateInput;
  /** The time zone before hydration (default UTC); the browser's after. */
  timeZone?: string;
}

/** A line across the conversation with a day (or any text, "읽지 않은 메시지") in the middle. */
export function MessageDivider({ date, now, timeZone, className, children, ...rest }: MessageDividerProps) {
  const m = useMessages(chatMessages);
  const locale = useIntlLocale();
  const hydrated = useHydrated();
  const label = useMemo(() => {
    if (date === undefined) return null;
    // On the server without a "now", there is no today to compare with: the full date.
    if (!hydrated && now === undefined) {
      return new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", weekday: "long", timeZone: timeZone ?? "UTC" }).format(toTime(date));
    }
    const base = hydrated ? Date.now() : toTime(now!);
    return dayLabel(toTime(date), base, locale, m, hydrated ? undefined : timeZone ?? "UTC");
  }, [date, now, timeZone, hydrated, locale, m]);
  return (
    <div {...rest} className={cx("message-divider", className)}>
      <span className="message-divider-label">{children ?? label}</span>
    </div>
  );
}
