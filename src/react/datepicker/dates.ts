// Calendar days as "YYYY-MM-DD" strings in local time. Dates are only ever built from their parts
// (new Date(y, m, d)) and stepped by parts, never by milliseconds or through UTC (new Date("2026-03-08"),
// toISOString), so a DST change or a midnight that doesn't exist never moves a day. Strings compare in order.

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** A local Date's day ("2026-11-23"). */
export const toISODate = (d: Date) => `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Local noon of a day: a safe instant to format, far from any DST jump. */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(y!, m! - 1, d!); // setFullYear: years 0–99 stay themselves instead of 19xx
  return date;
}

/** A strict "YYYY-MM-DD" that names a real day, or null ("2026-02-30" is null). */
export function parseISODate(text: string): string | null {
  const s = text.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return toISODate(fromISODate(s)) === s ? s : null;
}

/** The day `n` days later (or earlier). */
export function addDays(iso: string, n: number) {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

const daysIn = (y: number, m: number) => new Date(y, m + 1, 0, 12).getDate();

/** The same day `n` months later, kept inside the month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(iso: string, n: number) {
  const d = fromISODate(iso);
  const y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate();
  const t = new Date(2000, 0, 1, 12);
  t.setFullYear(y, m, 1);
  t.setDate(Math.min(day, daysIn(t.getFullYear(), t.getMonth())));
  return toISODate(t);
}

/** "2026-11" of a day. */
export const monthOf = (iso: string) => iso.slice(0, 7);
export const firstOfMonth = (iso: string) => `${monthOf(iso)}-01`;
export const lastOfMonth = (iso: string) => addDays(addMonths(firstOfMonth(iso), 1), -1);

/** Today in local time, "YYYY-MM-DD" (exported as `todayISO`). Only meaningful in the browser: a server may be in another
 *  time zone. */
export const today = () => toISODate(new Date());

/** Keeps a day within min/max (either may be empty). */
export const clamp = (iso: string, min?: string, max?: string) => (min && iso < min ? min : max && iso > max ? max : iso);

/** 0 = Sunday … 6 = Saturday. */
export const weekday = (iso: string) => fromISODate(iso).getDay();

// CLDR territories whose week starts on Sunday / Saturday; the rest start on Monday.
// shortcut: a fixed copy for engines without Intl.Locale week info (Firefox); drop it once they all have it.
const SUN = "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW".split(" ");
const SAT = "AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" ");

// Per locale, worked out once: lists of RelativeTime and charts ask on every tick.
const weekStarts = new Map<string, number>();

/** The locale's first day of the week, 0 = Sunday … 6 = Saturday. */
export function weekStart(locale: string): number {
  let day = weekStarts.get(locale);
  if (day === undefined) weekStarts.set(locale, (day = firstDay(locale)));
  return day;
}

function firstDay(locale: string): number {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const info = l.getWeekInfo?.() ?? l.weekInfo;
    if (info) return info.firstDay % 7;
    const region = l.maximize().region ?? "";
    return SUN.includes(region) ? 0 : SAT.includes(region) ? 6 : 1;
  } catch {
    return 0; // a malformed tag formats in Korean (ko-KR) everywhere: its weeks are Korean too
  }
}

/** The 42 cells (six weeks) of a month's grid: a day, or "" before the 1st and after the last. */
export function monthGrid(month: string, firstDay: number): string[][] {
  const first = firstOfMonth(month);
  const lead = (weekday(first) - firstDay + 7) % 7;
  const count = daysIn(fromISODate(first).getFullYear(), fromISODate(first).getMonth());
  return Array.from({ length: 6 }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => {
      const i = r * 7 + c - lead;
      return i >= 0 && i < count ? addDays(first, i) : "";
    }),
  );
}
