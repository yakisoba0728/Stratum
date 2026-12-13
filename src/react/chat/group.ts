import { toTime, type DateInput } from "../relativetime/format.js";

/** Where a message sits in a run from one author: alone, or the first, a middle or the last of several. */
export type MessageGroup = "single" | "first" | "middle" | "last";

export interface MessageGroupOptions<T> {
  /** Who wrote it (an id). */
  author: (message: T) => string | number;
  /** When: a longer pause than `gap` starts a new run. */
  time?: (message: T) => DateInput;
  /** The longest pause inside a run, ms. Default 5 minutes. */
  gap?: number;
  /** Also break runs at day boundaries (where a MessageDivider goes). Default true when `time` is given. */
  byDay?: boolean;
}

/**
 * Consecutive messages from the same author, close in time, form a run: one avatar and name for it, tighter spacing,
 * and the corners between its bubbles squared. Returns each message's place in its run.
 */
export function messageGroups<T>(messages: readonly T[], { author, time, gap = 5 * 60_000, byDay = time !== undefined }: MessageGroupOptions<T>): MessageGroup[] {
  const joins = (a: T, b: T) => {
    if (author(a) !== author(b)) return false;
    if (!time) return true;
    const ta = toTime(time(a)), tb = toTime(time(b));
    if (Math.abs(tb - ta) > gap) return false;
    return !byDay || new Date(ta).toDateString() === new Date(tb).toDateString();
  };
  return messages.map((m, i) => {
    const prev = i > 0 && joins(messages[i - 1]!, m), next = i < messages.length - 1 && joins(m, messages[i + 1]!);
    return prev ? (next ? "middle" : "last") : next ? "first" : "single";
  });
}

const DAY = 86_400_000;
/** The calendar day of a time in a time zone (or the browser's): "YYYY-MM-DD". */
export function dayKey(t: number, timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(t);
}

/** "오늘", "어제", or the date (with the year when it isn't this year's) for a day heading. */
export function dayLabel(t: number, now: number, locale: string, words: { today: string; yesterday: string }, timeZone?: string) {
  const day = dayKey(t, timeZone);
  if (day === dayKey(now, timeZone)) return words.today;
  if (day === dayKey(now - DAY, timeZone)) return words.yesterday;
  const sameYear = day.slice(0, 4) === dayKey(now, timeZone).slice(0, 4);
  return new Intl.DateTimeFormat(locale, { ...(!sameYear && { year: "numeric" }), month: "long", day: "numeric", weekday: "long", timeZone }).format(t);
}
