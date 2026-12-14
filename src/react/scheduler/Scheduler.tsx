import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { Button, IconButton } from "../button/index.js";
import { SegmentedControl } from "../tabs/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useHydrated } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { fromISODate, monthOf, toISODate, weekStart } from "../datepicker/dates.js";
import { parseMoment, periodDays, place, placeAll, stepPeriod, type Placed, type SchedulerEvent, type SchedulerRange, type SchedulerView } from "./events.js";
import { ListView } from "./ListView.js";
import { DayRows } from "./MonthView.js";
import { TimeGrid } from "./TimeGrid.js";
import { useFormats, whenText, type SchedulerEventInfo, type ViewProps } from "./shared.js";
import { schedulerMessages } from "./messages.js";

export interface SchedulerProps<E extends SchedulerEvent = SchedulerEvent> extends Omit<ComponentProps<"div">, "onSelect" | "defaultValue" | "onChange" | "ref"> {
  /** The events to show (`SchedulerEvent`, with any fields of your own: callbacks hand them back as given). */
  events: readonly E[];
  /** Month, week, day (both a time grid) or a list of the week's events. */
  view?: SchedulerView;
  defaultView?: SchedulerView;
  onViewChange?: (view: SchedulerView) => void;
  /** The views the toolbar offers, in order (default all four; one hides the switch). */
  views?: SchedulerView[];
  /** The day in focus ("YYYY-MM-DD"): its month, week or day is shown, and arrow keys move it. Default: today. */
  date?: string;
  defaultDate?: string;
  onDateChange?: (date: string) => void;
  /** What "now" is: today's mark and the current-time line. Without it they appear once in the browser (a server may be
   * in another time zone) and the line moves with the clock; give it (or `date`) to render a period on the server. */
  now?: Date | string;
  /** Names, digits, times and the first day of the week. Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
  /** Overrides the locale's first day of the week: 0 = Sunday … 6 = Saturday. */
  weekStartsOn?: number;
  /** An event was clicked, or Enter pressed on it. */
  onEventOpen?: (event: E) => void;
  /** Empty days or times were picked (click, drag, or Enter in the grid; Shift+arrows pick more): what to make there is
   * the app's (a dialog of its own, say). */
  onSelect?: (range: SchedulerRange) => void;
  /** An event was dragged or stretched (or moved with Alt+arrows, Alt+Shift+arrows for its end): `next` has the new
   * `start` and `end`. Show it by passing the events back changed. */
  onEventChange?: (next: E, previous: E) => void;
  /** Whether events can be moved (default: when `onEventChange` is given). An event's own `editable: false` wins. */
  editable?: boolean;
  /** The time grid's rows (default 30 minutes): a keyboard step and what a click picks. */
  slotMinutes?: number;
  /** What dragging an event snaps to (default 15 minutes). */
  snapMinutes?: number;
  /** The hours the time grid shows (default 0–24). */
  minHour?: number;
  maxHour?: number;
  /** Where the time grid opens scrolled to ("HH:mm", default "08:00"). */
  scrollTime?: string;
  /** Lanes of events a month's day shows before "+N" (default 3). */
  maxEvents?: number;
  /** An event's content (its button and colour stay). */
  renderEvent?: (event: E, info: SchedulerEventInfo) => ReactNode;
  /** The toolbar: today, previous and next, the title, the view switch (default true). */
  toolbar?: boolean;
  /** Something at the toolbar's end, before the view switch (a "new event" button). */
  actions?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const ALL: SchedulerView[] = ["month", "week", "day", "list"];
const chevron = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const PREV = chevron("m15 18-6-6 6-6");
const NEXT = chevron("m9 18 6-6-6-6");

/** The clock, read in the browser only: null on the server and in the hydrating render, then every 30 seconds. */
function useClock(fixed: Date | null): Date | null {
  const hydrated = useHydrated();
  const [tick, setTick] = useState<Date | null>(null);
  useEffect(() => {
    if (fixed) return;
    const id = setInterval(() => setTick(new Date()), 30e3);
    return () => clearInterval(id);
  }, [fixed]);
  return fixed ?? (hydrated ? (tick ?? new Date()) : null);
}

/**
 * A calendar of events: a month (events as bars on lanes, "+N" past `maxEvents`), a week or a day (hours side by side,
 * overlapping events next to each other, an all-day row, the current time), or a list. The toolbar moves by period and
 * back to today. Empty days and times can be picked by click, drag or keyboard (`onSelect`: what to make is the app's),
 * events opened (`onEventOpen`) and, when editable, dragged or stretched in `snapMinutes` steps (`onEventChange`). The
 * grids are WAI-ARIA grids: one tab stop, arrow keys, Tab on through the focused day's events. Dates and times follow
 * the locale; the week starts as Calendar's does. It is a region named "일정표"/"Schedule": with more than one on a page,
 * give each its own `aria-label` or `aria-labelledby`.
 */
export function Scheduler<E extends SchedulerEvent = SchedulerEvent>(props: SchedulerProps<E>) {
  const m = useMessages(schedulerMessages);
  const {
    events, view: viewProp, defaultView = "month", onViewChange, views = ALL, date: dateProp, defaultDate, onDateChange, now: nowProp,
    locale: localeProp, weekStartsOn, onEventOpen, onSelect, onEventChange, editable: editableProp, slotMinutes = 30, snapMinutes = 15,
    minHour = 0, maxHour = 24, scrollTime = "08:00", maxEvents = 3, renderEvent, toolbar = true, actions, className, ref,
    "aria-label": ariaLabel, ...rest
  } = props;
  const locale = useIntlLocale(localeProp);
  const fmt = useFormats(locale);
  const titleId = useId();
  const [view, setView] = useControllable<SchedulerView>(viewProp, defaultView, onViewChange);
  const [chosen, setDate] = useControllable(dateProp, defaultDate ?? "", onDateChange);
  const fixed = useMemo(() => (nowProp === undefined ? null : typeof nowProp === "string" ? parseMoment(nowProp) : nowProp), [nowProp]);
  const now = useClock(fixed);
  const today = now ? toISODate(now) : "";
  const anchor = chosen || today;
  const first = weekStartsOn ?? weekStart(locale);
  const days = useMemo(() => (anchor ? periodDays(view, anchor, first) : []), [view, anchor, first]);
  // The focused day: `date`, or a day of its period clicked or moved to by keyboard (kept with the date it was picked
  // under, so a new period starts on its own date).
  const [picked, setPicked] = useState<{ day: string; at: string } | null>(null);
  const date = picked && picked.at === anchor && days.includes(picked.day) ? picked.day : anchor;
  const goTo = (day: string, navigate = false) => {
    const leaves = !days.includes(day) || (view === "month" && monthOf(day) !== monthOf(anchor));
    if (navigate && leaves) setDate(day);
    setPicked({ day, at: navigate && leaves ? day : anchor });
  };
  const items = useMemo(() => placeAll(events), [events]);
  const editable = editableProp ?? !!onEventChange;

  // Said after an event moves: where it went.
  const [said, setSaid] = useState("");
  const follow = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const setRoot = useMergedRefs(root, ref);
  // An event moved by keyboard is drawn anew in its new cell: the focus goes after it there.
  useLayoutEffect(() => {
    const id = follow.current;
    if (!id) return;
    const el = [...(root.current?.querySelectorAll<HTMLElement>("[data-event-id]") ?? [])].find((e) => e.dataset.eventId === id);
    if (el) {
      follow.current = null;
      if (el.ownerDocument.activeElement !== el) el.focus();
    }
  });

  const step = (dir: -1 | 1) => anchor && setDate(stepPeriod(view, anchor, dir));
  const vp: ViewProps<E> = {
    view, items, days, date, today, now, fmt, m, labelledBy: titleId, slotMinutes, snapMinutes, minHour, maxHour, scrollTime, maxEvents,
    goTo,
    goPeriod: step,
    open: (e) => onEventOpen?.(e),
    select: onSelect,
    change: (next, prev, keyboard) => {
      onEventChange?.(next, prev);
      const p = place(next);
      if (!p) return;
      setSaid(m.moved(next.title, whenText(p as Placed, fmt, m)));
      if (keyboard) {
        follow.current = next.id;
        // Moved out of the period: the period follows it.
        if (!days.includes(p.first)) goTo(p.first, true);
      }
    },
    canEdit: (item) => editable && item.event.editable !== false,
    renderEvent,
  };

  const title = !anchor ? "" : view === "month" ? fmt.month.format(fromISODate(anchor)) : view === "day" ? fmt.full.format(fromISODate(anchor)) : fmt.span.formatRange(fromISODate(days[0]!), fromISODate(days[days.length - 1]!));
  const [prevLabel, nextLabel] = view === "month" ? [m.prevMonth, m.nextMonth] : view === "day" ? [m.prevDay, m.nextDay] : [m.prevWeek, m.nextWeek];
  const weeks = useMemo(() => Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7)), [days]);

  return (
    <div ref={setRoot} role="region" aria-label={rest["aria-labelledby"] ? undefined : ariaLabel ?? m.label} className={cx("scheduler", className)} data-view={view} {...rest}>
      {toolbar && (
        <div className="scheduler-toolbar">
          <div className="scheduler-nav">
            <Button size="sm" variant="secondary" disabled={!today} aria-current={today && anchor === today ? "date" : undefined} onClick={() => setDate(today)}>{m.today}</Button>
            <IconButton label={prevLabel} icon={PREV} disabled={!anchor} onClick={() => step(-1)} />
            <IconButton label={nextLabel} icon={NEXT} disabled={!anchor} onClick={() => step(1)} />
          </div>
          <p id={titleId} className="scheduler-title" aria-live="polite">{title}</p>
          {(actions || views.length > 1) && (
            <div className="scheduler-actions">
              {actions}
              {views.length > 1 && (
                <SegmentedControl size="sm" aria-label={m.views} value={view} onValueChange={(v) => setView(v as SchedulerView)} options={views.map((v) => ({ value: v, label: m[v] }))} />
              )}
            </div>
          )}
        </div>
      )}
      {!toolbar && <span id={titleId} className="scheduler-sr">{title}</span>}
      <div className="scheduler-body">
        {!anchor ? null : view === "month" ? (
          <DayRows {...vp} weeks={weeks} month={monthOf(anchor)} />
        ) : view === "list" ? (
          <ListView {...vp} />
        ) : (
          <TimeGrid key={view} {...vp} />
        )}
      </div>
      <span className="scheduler-live" aria-live="polite">{said}</span>
    </div>
  );
}
