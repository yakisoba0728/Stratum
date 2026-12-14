import { useEffect, useReducer, type ComponentProps } from "react";
import { cx } from "../internal/cx.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { useHydrated } from "../internal/platform.js";
import { DAY, HOUR, MINUTE, SECOND, formatAbsolute, formatRelative, toTime, type DateInput, type FormatRelativeOptions } from "./format.js";
import { relativeTimeMessages } from "./messages.js";

/**
 * How soon the text for a time `diff` ms away (ahead if positive) can change: every second while it counts seconds down
 * ("40초 후"; under a minute ahead, so the switch from "1분 후" is on time too), often while it counts minutes, rarely
 * once it counts days.
 */
const every = (diff: number) => {
  const abs = Math.abs(diff);
  return diff > 0 && diff < MINUTE ? SECOND : abs < HOUR ? 15 * SECOND : abs < DAY ? 5 * MINUTE : HOUR;
};

// One timer for every mounted RelativeTime: each says when it next wants a look, the timer wakes for the earliest.
// It stops when none is mounted. A tab coming back into view refreshes them all at once (timers sleep in the background).
// Created on first use, so importing this module does nothing.
type Sub = { due: number; next: () => number; render: () => void };
let clock: { subs: Set<Sub>; timer: ReturnType<typeof setTimeout> | 0; at: number } | undefined;
function schedule(c: NonNullable<typeof clock>) {
  let due = Infinity;
  for (const s of c.subs) due = Math.min(due, s.due);
  if (due === c.at) return;
  if (c.timer) clearTimeout(c.timer);
  c.timer = 0;
  c.at = due;
  if (due !== Infinity) c.timer = setTimeout(() => tick(false), Math.max(0, due - Date.now()));
}
function tick(all: boolean) {
  if (!clock) return;
  clock.timer = 0;
  clock.at = Infinity;
  const now = Date.now();
  for (const s of clock.subs) {
    if (!all && s.due > now + 50) continue;
    s.due = now + s.next();
    s.render();
  }
  schedule(clock);
}
const visible = () => document.visibilityState === "visible" && tick(true);
function subscribe(sub: Sub) {
  const c = (clock ??= { subs: new Set(), timer: 0, at: Infinity });
  if (!c.subs.size) document.addEventListener("visibilitychange", visible);
  c.subs.add(sub);
  schedule(c);
  return () => {
    c.subs.delete(sub);
    if (!c.subs.size) document.removeEventListener("visibilitychange", visible);
    schedule(c);
  };
}

export interface RelativeTimeProps extends Omit<ComponentProps<"time">, "dateTime" | "children">, FormatRelativeOptions {
  /** The moment: a Date, an ISO string or epoch ms. */
  date: DateInput;
  /** Default: LocaleProvider's, else the page's `<html lang>`, else "ko-KR" (like DataTable and Tabs). */
  locale?: string;
  /**
   * The time the server rendered at. The server render and the hydrating render then both say the relative text from
   * it (identical HTML), and the live clock takes over right after. Without it they show the absolute date (in
   * `timeZone`, else UTC) until hydration ends. A browser-only render always starts from the live clock.
   */
  now?: DateInput;
  /** Keeps the text current while mounted (one shared timer for all instances). */
  live?: boolean;
}

/**
 * A `<time datetime>` that says how long ago (or until) its date is: "방금", "3분 전", "어제". Its `title` is the full
 * date and time. Hydration-safe without suppressHydrationWarning: what the server and the hydrating render show depends
 * only on props (see `now`), and the browser's clock, time zone and `<html lang>` apply right after.
 */
export function RelativeTime({ date, locale, now, live = true, numeric, threshold, format, timeZone, justNow, className, title, ...rest }: RelativeTimeProps) {
  const hydrated = useHydrated();
  const m = useMessages(relativeTimeMessages);
  const loc = useIntlLocale(locale, true);
  const said = justNow ?? m.justNow;
  const t = toTime(date);
  const valid = !Number.isNaN(t);
  const [, render] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!live || !valid) return;
    const next = () => every(t - Date.now());
    return subscribe({ due: Date.now() + next(), next, render });
  }, [t, valid, live]);

  const options = { numeric, threshold, format, timeZone, justNow: said };
  // Before hydration the calendar words (어제, 지난주) follow `timeZone`, else UTC, like the absolute date: the server's
  // zone and the browser's may differ.
  const text = !valid ? ""
    : hydrated ? formatRelative(t, Date.now(), loc, options)
    : now != null ? formatRelative(t, now, loc, { ...options, timeZone: timeZone ?? "UTC" })
    : formatAbsolute(t, loc, format ?? { dateStyle: "medium" }, timeZone ?? "UTC");
  return (
    <time
      className={cx("relative-time", className)}
      dateTime={valid ? new Date(t).toISOString() : undefined}
      title={title ?? (hydrated && valid ? formatAbsolute(t, loc, undefined, timeZone) : undefined)}
      {...rest}
    >
      {text}
    </time>
  );
}
