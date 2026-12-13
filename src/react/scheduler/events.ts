// Scheduler's events, laid out: pure functions, no React, safe on a server. Moments are local wall-clock times: an
// event's start and end are read as the parts they name ("2026-12-14T09:00" is 9:00 here), days are "YYYY-MM-DD"
// strings stepped by parts (datepicker/dates), so a DST change never moves a block off its hour.

import { addDays, addMonths, firstOfMonth, fromISODate, toISODate, weekday } from "../datepicker/dates.js";

export type SchedulerTone = "neutral" | "accent" | "success" | "warning" | "danger";
export type SchedulerView = "month" | "week" | "day" | "list";

export interface SchedulerEvent {
  /** Unique among the events. */
  id: string;
  title: string;
  /** "YYYY-MM-DDTHH:mm" in local time, or a day ("YYYY-MM-DD") for an all-day event. An ISO time with an offset or Z
   * ("2026-12-14T00:00:00Z") is read too and shown in local time. */
  start: string;
  /** A timed event: the moment it ends (not included; default an hour after the start). An all-day event: its last day
   * (included; default the start day). */
  end?: string;
  /** Default: a start without a time. */
  allDay?: boolean;
  /** The colour, as Badge's tones (default "accent"). */
  tone?: SchedulerTone;
  /** false: this one can't be dragged or resized, even when the scheduler is editable. */
  editable?: boolean;
}

/** A range picked on empty cells: whole days (`end` included) or, in the time grid, two moments (`end` not included),
 * in the same form as an event's start and end, so `{ ...range, id, title }` is an event. */
export interface SchedulerRange { start: string; end: string; allDay: boolean }

/** An event read once: its moments as local Dates and the days it touches. */
export interface Placed<E extends SchedulerEvent = SchedulerEvent> {
  event: E;
  allDay: boolean;
  start: Date;
  /** Not included: midnight after the last day of an all-day event. */
  end: Date;
  /** The first and last day it shows on (a timed event ending at midnight doesn't show on the next day). */
  first: string;
  last: string;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/;
const OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

/** A moment from "YYYY-MM-DD", "YYYY-MM-DDTHH:mm(:ss)" (local) or an ISO time with an offset; null when it isn't one. */
export function parseMoment(text: string): Date | null {
  const s = text.trim();
  const m = LOCAL.exec(s);
  if (m) {
    const [y, mo, d, h = "0", mi = "0", se = "0"] = m.slice(1) as string[];
    if (+h > 23 || +mi > 59 || +se > 59) return null;
    const date = new Date(2000, 0, 1);
    date.setFullYear(+y!, +mo! - 1, +d!);
    if (date.getMonth() !== +mo! - 1 || date.getDate() !== +d!) return null;
    date.setHours(+h, +mi, +se, 0);
    return date;
  }
  if (OFFSET.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : new Date(t);
  }
  return null;
}

/** A local Date as "YYYY-MM-DDTHH:mm" (with ":ss" when it has seconds). */
export const toLocalMoment = (d: Date) =>
  `${toISODate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}${d.getSeconds() ? `:${pad(d.getSeconds())}` : ""}`;

/** Midnight at the start of a day. */
export function midnight(day: string): Date {
  const d = fromISODate(day);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Whole days from `a` to `b` (negative when b is earlier). */
export const daysBetween = (a: string, b: string) => Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 864e5);

/** Minutes since the day's midnight on the wall clock (a DST day still runs 0…1440). */
export const minuteOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;

/** Whether an event is all-day: `allDay`, else a start without a time. */
export const isAllDay = (e: SchedulerEvent) => e.allDay ?? !/[T ]\d/.test(e.start.trim());

/** Reads an event; null when its start can't be read. */
export function place<E extends SchedulerEvent>(event: E): Placed<E> | null {
  const start = parseMoment(event.start);
  if (!start) return null;
  if (isAllDay(event)) {
    const first = toISODate(start);
    const endDay = event.end ? parseMoment(event.end) : null;
    const last = endDay && toISODate(endDay) > first ? toISODate(endDay) : first;
    return { event, allDay: true, start: midnight(first), end: midnight(addDays(last, 1)), first, last };
  }
  let end = event.end ? parseMoment(event.end) : null;
  if (!end) end = new Date(start.getTime() + 3600e3);
  if (end < start) end = new Date(start);
  const first = toISODate(start);
  // Ending at midnight (or a moment after it, for an event of no length) keeps it off the next day.
  const last = end > start ? toISODate(new Date(end.getTime() - 1)) : first;
  return { event, allDay: false, start, end, first, last: last < first ? first : last };
}

/** Every event read, in start order (unreadable ones left out). */
export function placeAll<E extends SchedulerEvent>(events: readonly E[]): Placed<E>[] {
  const out: Placed<E>[] = [];
  for (const e of events) {
    const p = place(e);
    if (p) out.push(p);
  }
  return out.sort(byStart);
}

const byStart = (a: Placed, b: Placed) =>
  a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime() || a.event.title.localeCompare(b.event.title);

// ── Periods ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The first day of the week `day` is in. */
export const startOfWeek = (day: string, weekStartsOn: number) => addDays(day, -((weekday(day) - weekStartsOn + 7) % 7));

/** The days a view shows around `date`: six whole weeks for a month, seven days for a week or the list, one for a day. */
export function periodDays(view: SchedulerView, date: string, weekStartsOn: number): string[] {
  if (view === "day") return [date];
  const first = view === "month" ? startOfWeek(firstOfMonth(date), weekStartsOn) : startOfWeek(date, weekStartsOn);
  return Array.from({ length: view === "month" ? 42 : 7 }, (_, i) => addDays(first, i));
}

/** The date moved by one period of the view (a month keeps its day where it can: Jan 31 → Feb 28). */
export const stepPeriod = (view: SchedulerView, date: string, dir: -1 | 1) =>
  view === "month" ? addMonths(date, dir) : view === "day" ? addDays(date, dir) : addDays(date, 7 * dir);

// ── Day rows: month weeks and the all-day row ───────────────────────────────────────────────────────────────────

/** An event's piece in a row of days: from column `col` for `span` days, on lane `lane` (0 at the top). */
export interface Segment<E extends SchedulerEvent = SchedulerEvent> {
  item: Placed<E>;
  col: number;
  span: number;
  lane: number;
  /** The event starts / ends inside this row (else it carries on from the row before / into the next). */
  head: boolean;
  tail: boolean;
}

/**
 * Lays the events that touch a row of days (`days`, consecutive) on lanes: each takes the highest lane free on all its
 * days, the earlier and longer first, so a multi-day bar stays on one lane across the row.
 */
export function rowSegments<E extends SchedulerEvent>(items: readonly Placed<E>[], days: readonly string[]): Segment<E>[] {
  const lo = days[0]!, hi = days[days.length - 1]!;
  const segs = items
    .filter((i) => i.first <= hi && i.last >= lo)
    .map((item) => {
      const a = item.first < lo ? lo : item.first, b = item.last > hi ? hi : item.last;
      return { item, col: daysBetween(lo, a), span: daysBetween(a, b) + 1, lane: 0, head: item.first >= lo, tail: item.last <= hi };
    })
    .sort((x, y) => x.col - y.col || y.span - x.span || Number(y.item.allDay) - Number(x.item.allDay) || byStart(x.item, y.item));
  const used: boolean[][] = [];
  for (const s of segs) {
    let lane = 0;
    while (used[lane]?.slice(s.col, s.col + s.span).some(Boolean)) lane++;
    used[lane] ??= [];
    for (let c = s.col; c < s.col + s.span; c++) used[lane]![c] = true;
    s.lane = lane;
  }
  return segs;
}

// ── The time grid ──────────────────────────────────────────────────────────────────────────────────────────────

/** A timed event's piece in one day's column: minutes `top`…`bottom` since midnight, in column `col` of `cols`. */
export interface Block<E extends SchedulerEvent = SchedulerEvent> {
  item: Placed<E>;
  top: number;
  bottom: number;
  col: number;
  cols: number;
  /** It starts / ends on this day (else it carries on from the day before / into the next). */
  head: boolean;
  tail: boolean;
}

/**
 * The timed events on one day, side by side where they overlap: events that overlap (directly or through others) form
 * a cluster; each takes the first column free at its start, and every event of a cluster is as wide as its columns
 * allow. Pieces shorter than `minLength` minutes count as that long, so a 5-minute event doesn't sit under the next.
 */
export function dayBlocks<E extends SchedulerEvent>(items: readonly Placed<E>[], day: string, minLength = 15): Block<E>[] {
  const from = midnight(day), to = midnight(addDays(day, 1));
  const blocks: Block<E>[] = items
    .filter((i) => !i.allDay && i.first <= day && i.last >= day)
    .map((item) => {
      const top = item.start <= from ? 0 : minuteOfDay(item.start);
      const bottom = item.end >= to ? 1440 : minuteOfDay(item.end);
      return { item, top, bottom: Math.max(bottom, top), col: 0, cols: 1, head: item.start >= from, tail: item.end <= to };
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom || byStart(a.item, b.item));
  let cluster: Block<E>[] = [];
  let ends: number[] = [];
  let reach = -1;
  const close = () => {
    for (const b of cluster) b.cols = ends.length;
    cluster = [];
    ends = [];
  };
  for (const b of blocks) {
    if (b.top >= reach) close();
    const bottom = Math.max(b.bottom, b.top + minLength);
    let col = ends.findIndex((e) => e <= b.top);
    if (col < 0) col = ends.push(0) - 1;
    ends[col] = bottom;
    b.col = col;
    cluster.push(b);
    reach = Math.max(reach, bottom);
  }
  close();
  return blocks;
}

// ── Changes ────────────────────────────────────────────────────────────────────────────────────────────────────

const shiftMoment = (d: Date, days: number, minutes: number) => {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  out.setMinutes(out.getMinutes() + minutes);
  return out;
};

/** The event moved by whole days and, if timed, minutes (wall clock): its length stays. */
export function moveEvent<E extends SchedulerEvent>(event: E, days: number, minutes = 0): E {
  const p = place(event);
  if (!p) return event;
  if (p.allDay) return { ...event, start: addDays(p.first, days), end: addDays(p.last, days) };
  return { ...event, start: toLocalMoment(shiftMoment(p.start, days, minutes)), end: toLocalMoment(shiftMoment(p.end, days, minutes)) };
}

/** The event's end moved by whole days and, if timed, minutes; it stays at least `minMinutes` long (a day if all-day). */
export function resizeEvent<E extends SchedulerEvent>(event: E, days: number, minutes = 0, minMinutes = 15): E {
  const p = place(event);
  if (!p) return event;
  if (p.allDay) {
    const last = addDays(p.last, days);
    return { ...event, start: p.first, end: last < p.first ? p.first : last };
  }
  let end = shiftMoment(p.end, days, minutes);
  const least = new Date(p.start.getTime() + minMinutes * 60e3);
  if (end < least) end = least;
  return { ...event, start: toLocalMoment(p.start), end: toLocalMoment(end) };
}

/** A moment `minutes` after a day's midnight, on the wall clock ("YYYY-MM-DDTHH:mm"). */
export function momentAt(day: string, minutes: number): string {
  const d = midnight(day);
  d.setMinutes(minutes);
  return toLocalMoment(d);
}
