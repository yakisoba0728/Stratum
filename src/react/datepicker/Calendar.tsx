import { useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { IconButton } from "../button/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { useHydrated } from "../internal/platform.js";
import { mergeRefs } from "../internal/refs.js";
import { addDays, addMonths, clamp, firstOfMonth, fromISODate, monthGrid, monthOf, today, weekday, weekStart } from "./dates.js";

/** A range of days as "YYYY-MM-DD" strings; "" is an open end. */
export interface DateRange { start: string; end: string }

interface CalendarBaseProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Earliest day that can be chosen ("YYYY-MM-DD"). */
  min?: string;
  /** Latest day that can be chosen ("YYYY-MM-DD"). */
  max?: string;
  /** Days that can't be chosen (they stay focusable, like the APG date grid). */
  isDateDisabled?: (date: string) => boolean;
  /** Month, weekday and digit names and the first day of the week. */
  locale?: string;
  /** Overrides the locale's first day of the week: 0 = Sunday … 6 = Saturday. */
  weekStartsOn?: number;
  /** A day in the month shown first when there is no value (default: today). */
  defaultMonth?: string;
  prevLabel?: string;
  nextLabel?: string;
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
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/**
 * A month grid (WAI-ARIA date grid): one roving tab stop, arrows move by day and week, Home/End to the week's ends,
 * PageUp/PageDown by month (with Shift, by year). Single or range selection, min/max and disabled days. Names, digits and
 * the week start come from `Intl` for `locale`. The new month slides in from the side it came from.
 */
export function Calendar(props: CalendarProps) {
  const {
    mode = "single", value: valueProp, defaultValue, onValueChange, min, max, isDateDisabled, locale = "ko-KR", weekStartsOn, defaultMonth,
    prevLabel = "이전 달", nextLabel = "다음 달", className, ref, ...rest
  } = props as CalendarBaseProps & { mode?: "single" | "range"; value?: string | DateRange; defaultValue?: string | DateRange; onValueChange?: (v: string | DateRange) => void };
  const range = mode === "range";
  const [value, setValue] = useControllable<string | DateRange>(valueProp, defaultValue ?? (range ? EMPTY : ""), onValueChange);
  const sel = range ? (value as DateRange) : { start: value as string, end: value as string };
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
  const body = useRef<HTMLTableSectionElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const month = monthOf(focused);
  const first = weekStartsOn ?? weekStart(locale);

  const fmt = useMemo(() => ({
    title: new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" }),
    full: new Intl.DateTimeFormat(locale, { dateStyle: "full" }),
    short: new Intl.DateTimeFormat(locale, { weekday: "short" }),
    long: new Intl.DateTimeFormat(locale, { weekday: "long" }),
    num: new Intl.NumberFormat(locale, { useGrouping: false }),
  }), [locale]);
  // 2024-01-07 is a Sunday; column i shows weekday (first + i) % 7.
  const columns = Array.from({ length: 7 }, (_, i) => fromISODate(addDays("2024-01-07", (first + i) % 7)));

  const off = (d: string) => !!((min && d < min) || (max && d > max) || isDateDisabled?.(d));

  // A value set from outside (or a typed one) brings its month into view.
  const [seen, setSeen] = useState(anchor);
  if (seen !== anchor) {
    setSeen(anchor);
    if (anchor && monthOf(anchor) !== month) setFocused(clamp(anchor, min, max));
  }

  const lastMonth = useRef(month);
  useLayoutEffect(() => {
    const from = lastMonth.current;
    lastMonth.current = month;
    if (refocus.current) {
      refocus.current = false;
      root.current?.querySelector<HTMLElement>(`[data-day="${focused}"]`)?.focus();
    }
    if (from === month || !from || !body.current) return; // !from: the month first resolving after hydration
    // Only the incoming month moves, and a new change cancels the running one: rapid paging never stacks.
    const dir = month > from ? 1 : -1;
    const dist = parseFloat(getComputedStyle(body.current).getPropertyValue("--slide")) || 0;
    const opts = { duration: duration("--dur-slow"), easing: easing("--ease-out") };
    animateOnce(body.current, "month", [{ translate: `${dir * dist}px 0`, opacity: 0 }, { translate: "0 0", opacity: 1 }], opts);
    if (title.current) animateOnce(title.current, "month", [{ translate: `${(dir * dist) / 2}px 0`, opacity: 0 }, { translate: "0 0", opacity: 1 }], opts);
  });

  const go = (day: string, focus = true) => {
    setFocused(clamp(day, min, max));
    refocus.current = focus;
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
    const next =
      e.key in STEP ? addDays(focused, STEP[e.key]!)
      : e.key === "Home" ? addDays(focused, -col)
      : e.key === "End" ? addDays(focused, 6 - col)
      : e.key === "PageUp" || e.key === "PageDown" ? addMonths(focused, (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1))
      : null;
    if (next === null || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    go(next);
  };

  const start1 = firstOfMonth(focused);
  const prevOff = !focused || (!!min && addDays(start1, -1) < min);
  const nextOff = !focused || (!!max && addMonths(start1, 1) > max);
  const pending = range && !!sel.start && !sel.end;
  const reach = pending ? hover || focused : "";
  const [lo, hi] = pending ? [sel.start, reach].sort() : [sel.start, sel.end];

  return (
    <div ref={mergeRefs(root, ref)} role="group" className={cx("calendar", className)} {...rest}>
      <div className="calendar-head">
        {/* aria-disabled, not disabled: paging into the limit must not drop focus from the button. */}
        <IconButton size="xs" label={prevLabel} icon={PREV} aria-disabled={prevOff || undefined} onClick={() => !prevOff && go(addMonths(focused, -1), false)} />
        <div ref={title} id={titleId} className="calendar-title" aria-live="polite">{focused && fmt.title.format(fromISODate(focused))}</div>
        <IconButton size="xs" label={nextLabel} icon={NEXT} aria-disabled={nextOff || undefined} onClick={() => !nextOff && go(addMonths(focused, 1), false)} />
      </div>
      <div className="calendar-clip">
        <table role="grid" aria-labelledby={titleId} aria-multiselectable={range || undefined} className="calendar-grid">
          <thead>
            <tr>{columns.map((d) => <th key={d.getDay()} scope="col" abbr={fmt.long.format(d)}>{fmt.short.format(d)}</th>)}</tr>
          </thead>
          <tbody ref={body} onKeyDown={keyDown} onPointerLeave={() => pending && setHover("")}>
            {(focused ? monthGrid(month, first) : []).map((week, r) => (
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
  );
}
