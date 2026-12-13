import { useMemo, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Messages } from "../locale/messages.js";
import { cx } from "../internal/cx.js";
import { fromISODate } from "../datepicker/dates.js";
import type { Placed, SchedulerEvent, SchedulerRange, SchedulerView } from "./events.js";

export type SchedulerMessages = Messages["scheduler"];

/** What `renderEvent` gets besides the event: where it is drawn and its time as text ("오전 9:00~10:00"). */
export interface SchedulerEventInfo {
  view: SchedulerView;
  time: string;
}

// ── Formats ────────────────────────────────────────────────────────────────────────────────────────────────────

export function useFormats(locale: string) {
  return useMemo(() => {
    // A malformed tag ("ko_KR") makes Intl throw mid-render: Korean then, as Calendar does.
    let l = locale;
    try {
      Intl.getCanonicalLocales(locale);
    } catch {
      l = "ko-KR";
    }
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(l, o);
    return {
      locale: l,
      month: f({ year: "numeric", month: "long" }),
      span: f({ year: "numeric", month: "short", day: "numeric" }),
      full: f({ dateStyle: "full" }),
      day: f({ month: "long", day: "numeric", weekday: "long" }),
      date: f({ month: "short", day: "numeric" }),
      weekday: f({ weekday: "short" }),
      weekdayLong: f({ weekday: "long" }),
      num: new Intl.NumberFormat(l, { useGrouping: false }),
      time: f({ hour: "numeric", minute: "2-digit" }),
      hour: f({ hour: "numeric" }),
      moment: f({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    };
  }, [locale]);
}
export type Formats = ReturnType<typeof useFormats>;

const range = (f: Intl.DateTimeFormat, a: Date, b: Date) => (a.getTime() === b.getTime() ? f.format(a) : f.formatRange(a, b));

/** An event's time on its own ("오전 9:00~10:00"; across days "12월 14일 오후 10:00~12월 15일 오전 2:00"; all-day ""). */
export function timeText(p: Placed, fmt: Formats): string {
  if (p.allDay) return "";
  return p.first === p.last ? range(fmt.time, p.start, p.end) : range(fmt.moment, p.start, p.end);
}

/** When an event is, in full: the day(s) and the time ("12월 14일 월요일 오전 9:00~10:00"). */
export function whenText(p: Placed, fmt: Formats, m: SchedulerMessages): string {
  if (p.allDay) return p.first === p.last ? `${fmt.day.format(fromISODate(p.first))}, ${m.allDay}` : range(fmt.date, fromISODate(p.first), fromISODate(p.last));
  return p.first === p.last ? `${fmt.day.format(p.start)} ${range(fmt.time, p.start, p.end)}` : range(fmt.moment, p.start, p.end);
}

// ── What every view gets ──────────────────────────────────────────────────────────────────────────────────────

export interface ViewProps<E extends SchedulerEvent> {
  view: SchedulerView;
  items: Placed<E>[];
  days: string[];
  /** The day in focus (the grid's tab stop): the scheduler's `date`, or a day of its period clicked or moved to. */
  date: string;
  /** Today and now, once known (in the browser, or from `now`). */
  today: string;
  now: Date | null;
  fmt: Formats;
  m: SchedulerMessages;
  /** The grid's name: the toolbar title's id. */
  labelledBy: string;
  slotMinutes: number;
  snapMinutes: number;
  minHour: number;
  maxHour: number;
  scrollTime: string;
  maxEvents: number;
  /** Makes a day the focused one. `navigate` (a key press): when the day is outside the period (outside the month, for
   * a month), the period moves to it. A click only moves the focus. */
  goTo: (day: string, navigate?: boolean) => void;
  goPeriod: (dir: -1 | 1) => void;
  open: (event: E) => void;
  select?: (range: SchedulerRange) => void;
  /** `keyboard`: moved with Alt+arrows, so the focus follows the event to its new place. */
  change: (next: E, prev: E, keyboard?: boolean) => void;
  canEdit: (item: Placed<E>) => boolean;
  renderEvent?: (event: E, info: SchedulerEventInfo) => ReactNode;
}

// ── The event chip ────────────────────────────────────────────────────────────────────────────────────────────

export interface ChipProps<E extends SchedulerEvent> {
  item: Placed<E>;
  shape: "bar" | "dot" | "block" | "list";
  ctx: ViewProps<E>;
  /** The days it is reached from by Tab (a cell's sequence: see tabWithin). */
  days?: string;
  head?: boolean;
  tail?: boolean;
  compact?: boolean;
  ghost?: boolean;
  dragging?: boolean;
  style?: CSSProperties;
  onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  onResizeDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  onClick?: () => void;
  /** In the "+N" popover: a tab stop of its own, the first one taking the focus as it opens. */
  tabbable?: boolean;
  autoFocus?: boolean;
}

/** An event: a bar in a row of days, a dot and time in a month cell, a block in the time grid, a row in the list. A
 * button (Enter opens it); a ghost (the drop preview) is a plain box that nothing reads. */
export function EventChip<E extends SchedulerEvent>({ item, shape, ctx, days, head = true, tail = true, compact, ghost, dragging, style, onPointerDown, onResizeDown, onClick, tabbable, autoFocus }: ChipProps<E>) {
  const { fmt, m } = ctx;
  const e = item.event;
  const time = timeText(item, fmt);
  const multi = item.first !== item.last;
  const custom = ctx.renderEvent?.(e, { view: ctx.view, time });
  const body = custom ?? (
    shape === "dot" ? (
      <>
        <span className="scheduler-dot" aria-hidden />
        <span className="scheduler-event-time">{fmt.time.format(item.start)}</span>
        <span className="scheduler-event-title">{e.title}</span>
      </>
    ) : shape === "block" ? (
      <>
        <span className="scheduler-event-title">{e.title}</span>
        <span className="scheduler-event-time">{time}</span>
      </>
    ) : shape === "list" ? (
      <>
        <span className="scheduler-event-time">{item.allDay ? m.allDay : time}</span>
        <span className="scheduler-dot" aria-hidden />
        <span className="scheduler-event-title">{e.title}</span>
      </>
    ) : (
      <>
        {!item.allDay && !multi && <span className="scheduler-event-time">{fmt.time.format(item.start)}</span>}
        <span className="scheduler-event-title">{e.title}</span>
        {multi && <span className="scheduler-sr">, {whenText(item, fmt, m)}</span>}
      </>
    )
  );
  const props = {
    className: cx("scheduler-event", `scheduler-event-${shape}`, compact && "scheduler-event-compact"),
    style,
    "data-tone": e.tone ?? "accent",
    "data-head": head ? undefined : "false",
    "data-tail": tail ? undefined : "false",
  };
  if (ghost) return <div {...props} data-ghost="" aria-hidden>{body}</div>;
  const editable = !!onResizeDown;
  return (
    <button
      type="button"
      {...props}
      tabIndex={shape === "list" || tabbable ? 0 : -1}
      data-autofocus={autoFocus ? "" : undefined}
      data-event-id={e.id}
      data-days={days}
      data-dragging={dragging || undefined}
      data-editable={editable || undefined}
      onPointerDown={onPointerDown}
      onClick={onClick ?? (() => ctx.open(e))}
    >
      {body}
      {editable && tail && <span className="scheduler-resize" aria-hidden onPointerDown={onResizeDown} />}
    </button>
  );
}

// ── Keyboard: a cell and its events are one Tab sequence ─────────────────────────────────────────────────────────

/**
 * Tab inside a grid whose only tab stop is the focused cell: from the cell to the events of its day (elements with that
 * day in `data-days`, in page order), from one to the next, and on out of the grid. The cell goes first, though it may
 * stand after its events in the page (a bar that started on an earlier day of the week). Returns whether it handled
 * the key.
 */
export function tabWithin(e: KeyboardEvent<HTMLElement>, root: HTMLElement, day: string): boolean {
  if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return false;
  const cell = root.querySelector<HTMLElement>("[data-cell][tabindex='0']");
  if (!cell) return false;
  const items = [...root.querySelectorAll<HTMLElement>("[data-days]")].filter((el) => el.dataset.days!.split(" ").includes(day));
  const seq = [cell, ...items];
  const at = seq.indexOf(e.target as HTMLElement);
  if (at < 0) return false;
  const to = at + (e.shiftKey ? -1 : 1);
  if (to >= 0 && to < seq.length) {
    e.preventDefault();
    seq[to]!.focus();
    return true;
  }
  // Out of the grid: with every stop inside taken out of the tab order for this one key press, the browser moves on
  // from where the focus is to whatever comes before or after the grid.
  const stops = [...root.querySelectorAll<HTMLElement>("[tabindex='0']")];
  for (const el of stops) el.tabIndex = -1;
  setTimeout(() => {
    for (const el of stops) el.tabIndex = 0;
  });
  return true;
}

// ── Pointer gestures ──────────────────────────────────────────────────────────────────────────────────────────────

export interface Gesture {
  /** Called on every move once the pointer has gone `threshold` px (right away with 0). */
  move: (x: number, y: number) => void;
  /** Called once: `commit` false when it was cancelled (Escape, pointercancel) or never moved past the threshold. */
  end: (commit: boolean) => void;
  threshold?: number;
}

/** Follows one pointer from a pointerdown to its pointerup on the window, so it carries on outside the grid. Escape
 * cancels. */
export function follow(e: ReactPointerEvent, g: Gesture) {
  const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
  let started = !g.threshold;
  const win = e.currentTarget.ownerDocument.defaultView ?? window;
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    if (!started && Math.hypot(ev.clientX - x0, ev.clientY - y0) < g.threshold!) return;
    started = true;
    g.move(ev.clientX, ev.clientY);
  };
  const finish = (commit: boolean) => {
    win.removeEventListener("pointermove", move);
    win.removeEventListener("pointerup", up);
    win.removeEventListener("pointercancel", cancel);
    win.removeEventListener("keydown", key, true);
    g.end(commit && started);
  };
  const up = (ev: PointerEvent) => ev.pointerId === id && finish(true);
  const cancel = (ev: PointerEvent) => ev.pointerId === id && finish(false);
  const key = (ev: globalThis.KeyboardEvent) => {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    ev.stopPropagation();
    finish(false);
  };
  win.addEventListener("pointermove", move);
  win.addEventListener("pointerup", up);
  win.addEventListener("pointercancel", cancel);
  win.addEventListener("keydown", key, true);
}

/** The cell under a point, inside `root`: the one under an event too (a bar across days lives in its first day's cell
 * but lies over the others). Without hit testing (jsdom), the cell around `fallback`. */
export function cellAt(root: HTMLElement, x: number, y: number, fallback?: EventTarget | null): HTMLElement | null {
  const doc = root.ownerDocument;
  if (typeof doc.elementsFromPoint === "function") {
    const hit = doc.elementsFromPoint(x, y).find((el) => el.hasAttribute("data-cell") && root.contains(el));
    if (hit || !fallback) return (hit as HTMLElement | undefined) ?? null;
  }
  const el = fallback instanceof Element ? fallback.closest<HTMLElement>("[data-cell]") : null;
  return el && root.contains(el) ? el : null;
}

/** Rounds minutes to the nearest multiple of `step`. */
export const snap = (minutes: number, step: number) => Math.round(minutes / step) * step;
