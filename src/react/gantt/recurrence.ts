import { addTime, startOfDay, startOfWeek } from "../chart/scale.js";

export type GanttTime = number | Date | string;

/** A time as epoch ms: Dates and numbers as they are, strings through Date.parse (ISO 8601). NaN when unreadable. */
export const toMs = (v: GanttTime | null | undefined): number =>
  v == null ? NaN : typeof v === "number" ? v : v instanceof Date ? v.getTime() : Date.parse(v);

const DAY = { unit: "day" as const, step: 1 };
/** Whole calendar days from `a` to `b` (both day starts); rounding absorbs a DST hour. */
const daysBetween = (a: number, b: number) => Math.round((b - a) / 864e5);

export interface GanttRecurrence<T extends object = object> {
  /** The occurrences' ids are `${id}@${start ISO}`. */
  id: string;
  /** The first occurrence's start: its time of day is every occurrence's. */
  start: GanttTime;
  /** How long each occurrence lasts, in ms. */
  duration: number;
  /**
   * How often: every day, every week (on the first occurrence's weekday, or on `weekdays`), every n days or every n
   * weeks. Default "week".
   */
  every?: "day" | "week" | { days: number } | { weeks: number };
  /** With a weekly rule, the weekdays it falls on: 0 (Sunday) to 6 (Saturday). */
  weekdays?: number[];
  /** No occurrence starts after this. */
  until?: GanttTime;
  /** At most this many occurrences, counted from the first. */
  count?: number;
  /** Read days and times of day in UTC instead of local time. */
  utc?: boolean;
  /** Fields copied onto every occurrence (row, label, tone, kind…). */
  item: T;
}

export interface GanttOccurrence {
  id: string;
  start: number;
  end: number;
}

/**
 * Spreads a repeating schedule ("every Sunday 02:00–04:00", "weekdays at 09:00 for 30 minutes", "every other
 * Wednesday") into the occurrences that touch `range`: each is `{ ...rule.item, id, start, end }` in epoch ms, ready
 * for Gantt's `items`. Days are calendar days, so a 02:00 slot stays at 02:00 across a daylight-saving change.
 */
export function expandRecurrence<T extends object>(rule: GanttRecurrence<T>, range: { start: GanttTime; end: GanttTime }): (T & GanttOccurrence)[] {
  const first = toMs(rule.start);
  const from = toMs(range.start), to = toMs(range.end);
  const until = rule.until == null ? Infinity : toMs(rule.until);
  const { utc = false, duration } = rule;
  if (![first, from, to].every(Number.isFinite) || !(duration >= 0)) return [];
  const every = rule.every ?? "week";
  const day0 = startOfDay(first, utc);
  const offset = first - day0; // time of day, kept per calendar day below
  const timeOf = (dayStart: number) => {
    if (utc) return dayStart + offset;
    const d = new Date(dayStart);
    const f = new Date(first);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), f.getHours(), f.getMinutes(), f.getSeconds(), f.getMilliseconds()).getTime();
  };
  const weekday = (t: number) => (utc ? new Date(t).getUTCDay() : new Date(t).getDay());
  const week0 = startOfWeek(first, { weekStartsOn: 0, utc });

  let stepDays = 1, weekly = false, weeks = 1;
  if (every === "day") stepDays = 1;
  else if (every === "week") { weekly = true; weeks = 1; }
  else if ("days" in every) stepDays = Math.max(1, Math.round(every.days));
  else { weekly = true; weeks = Math.max(1, Math.round(every.weeks)); }
  const days = new Set(rule.weekdays?.length ? rule.weekdays.map((d) => ((d % 7) + 7) % 7) : [weekday(first)]);

  const out: (T & GanttOccurrence)[] = [];
  let n = 0;
  // Skip whole periods before the range (keeping `count` honest only when there is one).
  let k = 0;
  if (rule.count == null) {
    const lead = Math.max(0, daysBetween(day0, startOfDay(from - duration, utc)) - 7);
    k = weekly ? lead - (lead % (7 * weeks)) : lead - (lead % stepDays);
  }
  for (let i = 0; i < 20000; i++, k++) {
    const dayStart = addTime(day0, DAY, k, utc);
    const start = timeOf(dayStart);
    if (start > until || start >= to) break;
    let hit: boolean;
    if (weekly) {
      const w = Math.floor(daysBetween(week0, startOfWeek(dayStart, { weekStartsOn: 0, utc })) / 7);
      hit = w % weeks === 0 && days.has(weekday(dayStart));
    } else hit = k % stepDays === 0;
    if (!hit || start < first) continue;
    n++;
    if (rule.count != null && n > rule.count) break;
    if (start + duration <= from) continue;
    out.push({ ...rule.item, id: `${rule.id}@${new Date(start).toISOString()}`, start, end: start + duration });
  }
  return out;
}
