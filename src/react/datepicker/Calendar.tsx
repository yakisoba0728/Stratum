import { useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type KeyboardEvent } from "react";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { IconButton } from "../button/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep, isRtl } from "../internal/direction.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { useHydrated } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { addDays, addMonths, clamp, fromISODate, monthGrid, monthOf, parseISODate, today, weekday, weekStart } from "./dates.js";
import { calendarMessages } from "./messages.js";

/** A range of days as "YYYY-MM-DD" strings; "" is an open end. */
export interface DateRange { start: string; end: string }

interface CalendarBaseProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Earliest day that can be chosen ("YYYY-MM-DD"). */
  min?: string;
  /** Latest day that can be chosen ("YYYY-MM-DD"). */
  max?: string;
  /** Days that can't be chosen (they stay focusable, like the APG date grid). */
  isDateDisabled?: (date: string) => boolean;
  /** Month, weekday and digit names and the first day of the week. Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
  /** Overrides the locale's first day of the week: 0 = Sunday … 6 = Saturday. */
  weekStartsOn?: number;
  /** A day in the month shown first when there is no value (default: today). */
  defaultMonth?: string;
  prevLabel?: string;
  nextLabel?: string;
  /** Months side by side (a phone shows one). The arrows move between them; the view pages when the focus leaves it. */
  months?: number;
  /** The group's name. Default "날짜 선택" / "Choose a date" ("기간 선택" / "Choose a date range" for a range), unless
   * `aria-labelledby` names it. */
  "aria-label"?: string;
}
export interface CalendarSingleProps extends CalendarBaseProps {
  mode?: "single";
  /** The chosen day ("YYYY-MM-DD"), "" for none. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}
export interface CalendarRangeProps extends CalendarBaseProps {
  mode: "range";
  value?: DateRange;
  defaultValue?: DateRange;
  /** Called with `{ start, end: "" }` on the first pick and the whole range on the second. */
  onValueChange?: (value: DateRange) => void;
}
export type CalendarProps = CalendarSingleProps | CalendarRangeProps;

const EMPTY: DateRange = { start: "", end: "" };
const chevron = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const PREV = chevron("m15 18-6-6 6-6");
const NEXT = chevron("m9 18 6-6-6-6");
// ←/→ go by a day toward the row's start/end (inlineStep: mirrored in RTL, where the week runs right to left).
const STEP: Record<string, number> = { ArrowUp: -7, ArrowDown: 7 };
/** "2026-11" moved by `n` months. */
const shift = (month: string, n: number) => monthOf(addMonths(`${month}-01`, n));

// Where the panel turns into a phone sheet (datepicker.css, popover.css): one month there. Never read on the server or in
// the hydrating render, so server HTML always has `months` grids.
const PHONE = "(max-width: 520px)";
const watchPhone = (on: () => void) => {
  if (typeof matchMedia === "undefined") return () => {};
  const q = matchMedia(PHONE);
  q.addEventListener("change", on);
  return () => q.removeEventListener("change", on);
};
const isPhone = () => typeof matchMedia !== "undefined" && matchMedia(PHONE).matches;

/**
 * A month grid (WAI-ARIA date grid): one roving tab stop, arrows move by day and week, Home/End to the week's ends,
 * PageUp/PageDown by month (with Shift, by year). Single or range selection, min/max and disabled days. Names, digits and
 * the week start come from `Intl` for `locale`. The new month slides in from the side it came from. `months={2}` shows
 * two side by side (one on a phone), with one tab stop across both. In right-to-left text the week, the arrows, the
 * keys and the slide are mirrored.
 */
/** The day itself when it's a real "YYYY-MM-DD", else "". */
const realDay = (s?: string) => (s && parseISODate(s)) || "";

export function Calendar(props: CalendarProps) {
  const {
    mode = "single", value: valueProp, defaultValue, onValueChange, min: minProp, max: maxProp, isDateDisabled, locale: localeProp, weekStartsOn,
    defaultMonth: monthProp,
    prevLabel: prevProp, nextLabel: nextProp, months = 1, className, ref,
    "aria-label": ariaLabel, "aria-labelledby": labelledBy, ...rest
  } = props as CalendarBaseProps & { mode?: "single" | "range"; value?: string | DateRange; defaultValue?: string | DateRange; onValueChange?: (v: string | DateRange) => void };
  const m = useMessages(calendarMessages);
  const locale = useIntlLocale(localeProp);
  const prevLabel = prevProp ?? m.prev;
  const nextLabel = nextProp ?? m.next;
  const range = mode === "range";
  const [value, setValue] = useControllable<string | DateRange>(valueProp, defaultValue ?? (range ? EMPTY : ""), onValueChange);
  // Anything that isn't a real "YYYY-MM-DD" day (an API timestamp, "23/11/2026") counts as unset: formatting it made
  // Intl throw a RangeError mid-render. A DatePicker still shows such text, with its format error.
  const min = realDay(minProp) || undefined, max = realDay(maxProp) || undefined;
  const defaultMonth = realDay(monthProp) || realDay(`${monthProp}-01`) || undefined; // "2026-11" too
  const raw = range ? ((value as DateRange | undefined) ?? EMPTY) : { start: value as string, end: value as string };
  const sel = { start: realDay(raw.start), end: realDay(raw.end) };
  const anchor = range ? sel.end || sel.start : sel.start;

  // Today is only known in the browser (the server may be in another time zone, or prerender at build time): the
  // server and the hydrating render mark no day as today, and with no value or defaultMonth they show no month yet.
  const now = useHydrated() ? today() : "";
  // The focused day decides the month shown, so the tab stop is always on screen.
  const [picked, setFocused] = useState(() => (anchor || defaultMonth ? clamp(anchor || defaultMonth!, min, max) : ""));
  const focused = picked || (now && clamp(now, min, max));
  const [hover, setHover] = useState("");
  const refocus = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const titleId = useId();
  const first = weekStartsOn ?? weekStart(locale);
  const phone = useSyncExternalStore(months > 1 ? watchPhone : (_: () => void) => () => {}, isPhone, () => false);
  const count = phone ? 1 : Math.max(1, Math.floor(months));

  // The first month shown. It moves only when the focused day leaves the months on screen, so moving between them
  // doesn't page. A range starts on its start's month, so both ends show when they fit.
  const [view, setView] = useState(() => (range && sel.start ? monthOf(clamp(sel.start, min, max)) : ""));
  const fm = monthOf(focused);
  let lead = !fm ? view : !view || fm < view ? fm : fm > shift(view, count - 1) ? shift(fm, 1 - count) : view;
  // Kept inside min/max where it can be, so no shown month is all out of reach (the focused day stays in view).
  if (lead && max && shift(lead, count - 1) > monthOf(max)) lead = shift(monthOf(max), 1 - count);
  if (lead && min && lead < monthOf(min)) lead = monthOf(min);
  if (lead !== view) setView(lead);
  const shown = lead ? Array.from({ length: count }, (_, k) => shift(lead, k)) : Array.from({ length: count }, () => "");

  const fmt = useMemo(() => {
    // A malformed tag ("ko_KR") makes Intl throw a RangeError mid-render: Korean then, as AnimatedNumber and Meter do.
    let l = locale;
    try {
      Intl.getCanonicalLocales(locale);
    } catch {
      l = "ko-KR";
    }
    return {
      title: new Intl.DateTimeFormat(l, { year: "numeric", month: "long" }),
      full: new Intl.DateTimeFormat(l, { dateStyle: "full" }),
      short: new Intl.DateTimeFormat(l, { weekday: "short" }),
      long: new Intl.DateTimeFormat(l, { weekday: "long" }),
      num: new Intl.NumberFormat(l, { useGrouping: false }),
    };
  }, [locale]);
  // 2024-01-07 is a Sunday; column i shows weekday (first + i) % 7.
  const columns = Array.from({ length: 7 }, (_, i) => fromISODate(addDays("2024-01-07", (first + i) % 7)));

  const off = (d: string) => !!((min && d < min) || (max && d > max) || isDateDisabled?.(d));

  // A value set from outside (or a typed one) brings its month into view.
  const [seen, setSeen] = useState(anchor);
  if (seen !== anchor) {
    setSeen(anchor);
    if (anchor && !shown.includes(monthOf(anchor))) setFocused(clamp(anchor, min, max));
  }

  const lastLead = useRef(lead);
  useLayoutEffect(() => {
    const from = lastLead.current;
    lastLead.current = lead;
    if (refocus.current) {
      refocus.current = false;
      root.current?.querySelector<HTMLElement>(`[data-day="${focused}"]`)?.focus();
    }
    const bodies = root.current?.querySelectorAll<HTMLElement>(".calendar-grid > tbody");
    if (from === lead || !from || !bodies?.length) return; // !from: the month first resolving after hydration
    // Only the incoming months move, and a new change cancels the running one: rapid paging never stacks.
    // Later months lie toward the inline end: from the right in LTR, from the left in RTL.
    const dir = (lead > from ? 1 : -1) * (isRtl(root.current) ? -1 : 1);
    const dist = parseFloat(getComputedStyle(bodies[0]!).getPropertyValue("--slide")) || 0;
    const opts = { duration: duration("--dur-slow"), easing: easing("--ease-out") };
    for (const b of bodies) animateOnce(b, "month", [{ translate: `${dir * dist}px 0`, opacity: 0 }, { translate: "0 0", opacity: 1 }], opts);
    for (const t of root.current!.querySelectorAll<HTMLElement>(".calendar-title")) {
      animateOnce(t, "month", [{ translate: `${(dir * dist) / 2}px 0`, opacity: 0 }, { translate: "0 0", opacity: 1 }], opts);
    }
  });

  const go = (day: string, focus = true) => {
    const to = clamp(day, min, max);
    setFocused(to);
    // A key that ends where it started (→ at max, Home on the week's first day) renders nothing and the day already has
    // focus: a flag left set would pull focus back in on some later, unrelated render.
    refocus.current = focus && to !== focused;
  };
  /** The arrow buttons page the whole view by a month, and the focused day with it (same place, next view). */
  const page = (n: number) => {
    setView(shift(lead, n));
    go(addMonths(focused, n), false);
  };
  const pick = (day: string) => {
    if (off(day)) return;
    setFocused(day);
    if (!range) return day !== value && setValue(day);
    const { start, end } = sel;
    setValue(start && !end ? (day < start ? { start: day, end: start } : { start, end: day }) : { start: day, end: "" });
    setHover("");
  };

  const keyDown = (e: KeyboardEvent) => {
    const col = (weekday(focused) - first + 7) % 7;
    const day = inlineStep(e.key, e.currentTarget);
    const next =
      day ? addDays(focused, day)
      : e.key in STEP ? addDays(focused, STEP[e.key]!)
      : e.key === "Home" ? addDays(focused, -col)
      : e.key === "End" ? addDays(focused, 6 - col)
      : e.key === "PageUp" || e.key === "PageDown" ? addMonths(focused, (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1))
      : null;
    if (next === null || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    go(next);
  };

  const prevOff = !focused || (!!min && addDays(`${lead}-01`, -1) < min);
  const nextOff = !focused || (!!max && `${shift(lead, count)}-01` > max);
  const pending = range && !!sel.start && !sel.end;
  const reach = pending ? hover || focused : "";
  const [lo, hi] = pending ? [sel.start, reach].sort() : [sel.start, sel.end];

  const prev = <IconButton size="xs" label={prevLabel} icon={PREV} aria-disabled={prevOff || undefined} onClick={() => !prevOff && page(-1)} />;
  const next = <IconButton size="xs" label={nextLabel} icon={NEXT} aria-disabled={nextOff || undefined} onClick={() => !nextOff && page(1)} />;

  return (
    <div
      ref={rootRef}
      role="group"
      // A group needs a name; without one of yours it says what it picks.
      aria-label={ariaLabel ?? (labelledBy ? undefined : range ? m.range : m.single)}
      aria-labelledby={labelledBy}
      className={cx("calendar", className)}
      data-months={count > 1 ? count : undefined}
      {...rest}
    >
      {shown.map((month, k) => (
        <div key={k} className="calendar-month">
          <div className="calendar-head">
            {/* aria-disabled, not disabled: paging into the limit must not drop focus from the button. */}
            {k === 0 && prev}
            <div id={`${titleId}m${k}`} className="calendar-title" aria-live="polite">{month && fmt.title.format(fromISODate(`${month}-01`))}</div>
            {k === count - 1 && next}
          </div>
          <div className="calendar-clip">
            <table role="grid" aria-labelledby={`${titleId}m${k}`} aria-multiselectable={range || undefined} className="calendar-grid">
              <thead>
                <tr>{columns.map((d) => <th key={d.getDay()} scope="col" abbr={fmt.long.format(d)}>{fmt.short.format(d)}</th>)}</tr>
              </thead>
              <tbody onKeyDown={keyDown} onPointerLeave={() => pending && setHover("")}>
                {(month ? monthGrid(month, first) : []).map((week, r) => (
                  <tr key={r}>
                    {week.map((day, c) => {
                      if (!day) return <td key={c} />;
                      const chosen = !!lo && !!hi && day >= lo && day <= hi;
                      const ends = range && chosen ? (lo === hi ? "both" : day === lo ? "start" : day === hi ? "end" : "middle") : undefined;
                      return (
                        <td
                          key={c}
                          aria-selected={range ? (!!sel.start && day >= sel.start && day <= (sel.end || sel.start)) : day === sel.start}
                          data-range={ends}
                          data-preview={pending && chosen ? "" : undefined}
                        >
                          <button
                            type="button"
                            className="calendar-day"
                            data-day={day}
                            tabIndex={day === focused ? 0 : -1}
                            data-autofocus={day === focused ? "" : undefined}
                            // Named by its number (what is said to pick it by voice), described by the full date.
                            aria-describedby={`${titleId}-${day}`}
                            aria-current={day === now ? "date" : undefined}
                            aria-disabled={off(day) || undefined}
                            onClick={() => pick(day)}
                            onFocus={() => day !== focused && setFocused(day)}
                            onPointerEnter={() => pending && setHover(day)}
                          >
                            {fmt.num.format(Number(day.slice(8)))}
                          </button>
                          <span id={`${titleId}-${day}`} hidden>{fmt.full.format(fromISODate(day))}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
