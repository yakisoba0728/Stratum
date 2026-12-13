import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Popover } from "../popover/index.js";
import { inlineStep } from "../internal/direction.js";
import { addDays, addMonths, fromISODate, monthOf } from "../datepicker/dates.js";
import { daysBetween, moveEvent, place, resizeEvent, rowSegments, type Placed, type SchedulerEvent, type Segment } from "./events.js";
import { EventChip, cellAt, follow, tabWithin, type ViewProps } from "./shared.js";

/** A drag in progress: a range of empty days being picked, or an event being moved or stretched (its preview). */
type Drag<E extends SchedulerEvent> = { kind: "select"; a: string; b: string } | { kind: "move" | "resize"; item: Placed<E>; ghost: Placed<E> | null };

/** Days `a`…`b` in order. */
const ordered = (a: string, b: string) => (a <= b ? [a, b] : [b, a]) as [string, string];

/**
 * Six weeks of days (a WAI-ARIA grid: one tab stop, arrows by day and week, Home/End to the week's ends, PageUp/PageDown
 * by month, Shift+arrows to pick days). Each week lays its events on lanes, multi-day ones as one bar across their days;
 * past `maxEvents` lanes a day shows "+N" with the rest in a popover. Empty days can be clicked or dragged over to pick
 * them; events can be dragged to other days and all-day ones stretched by their end.
 */
export function DayRows<E extends SchedulerEvent>(ctx: ViewProps<E> & { weeks: string[][]; allDayOnly?: boolean; month?: string }) {
  const { items, weeks, date, today, fmt, m, maxEvents, goTo, select, canEdit, change, month, allDayOnly } = ctx;
  const root = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag<E> | null>(null);
  // A keyboard pick: from `anchor` to the focused day.
  const [anchor, setAnchor] = useState("");
  const picked = drag?.kind === "select" ? ordered(drag.a, drag.b) : anchor ? ordered(anchor, date) : null;
  const ghost = drag && drag.kind !== "select" ? drag.ghost : null;
  const suppress = useRef(false);

  const shown = allDayOnly ? items.filter((i) => i.allDay) : items;
  const rows = useMemo(() => weeks.map((days) => rowSegments(shown, days)), [weeks, shown]);

  // A keyboard move puts the focus on the new cell once it is drawn (in another week or month, a new element).
  const refocus = useRef(false);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    root.current?.querySelector<HTMLElement>("[data-cell][tabindex='0']")?.focus();
  });

  // ── Keyboard ─────────────────────────────────────────────────────────────────────────────────────────────────
  const editKey = (e: KeyboardEvent<HTMLElement>, item: Placed<E>) => {
    if (!e.altKey || !canEdit(item)) return false;
    const inline = inlineStep(e.key, e.currentTarget);
    const days = inline || (e.key === "ArrowDown" ? 7 : e.key === "ArrowUp" ? -7 : 0);
    if (!days || (allDayOnly && !inline)) return false;
    e.preventDefault();
    change(e.shiftKey ? resizeEvent(item.event, days) : moveEvent(item.event, days), item.event, true);
    return true;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest(".popover")) return;
    if (tabWithin(e, root.current!, date)) return;
    const id = target.dataset.eventId;
    if (id) {
      const item = items.find((i) => i.event.id === id);
      if (item && editKey(e, item)) return;
      if (e.key === "Escape") root.current?.querySelector<HTMLElement>("[data-cell][tabindex='0']")?.focus();
      return;
    }
    if (!target.hasAttribute("data-cell")) return;
    const row = weeks.find((w) => w.includes(date)) ?? weeks[0]!;
    let to: string | null = null;
    const inline = inlineStep(e.key, target);
    if (inline) to = addDays(date, inline);
    else if (e.key === "ArrowUp" && !allDayOnly) to = addDays(date, -7);
    else if (e.key === "ArrowDown" && !allDayOnly) to = addDays(date, 7);
    else if (e.key === "Home") to = row[0]!;
    else if (e.key === "End") to = row[row.length - 1]!;
    else if ((e.key === "PageUp" || e.key === "PageDown") && !allDayOnly) to = addMonths(date, (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1));
    else if ((e.key === "Enter" || e.key === " ") && select) {
      e.preventDefault();
      const [a, b] = picked ?? [date, date];
      select({ start: a, end: b, allDay: true });
      setAnchor("");
      return;
    } else if (e.key === "Escape" && anchor) {
      setAnchor("");
      return;
    }
    if (!to) return;
    e.preventDefault();
    if (e.shiftKey && select && e.key.startsWith("Arrow")) setAnchor((a) => a || date);
    else setAnchor("");
    refocus.current = true;
    goTo(to, true);
  };

  // ── Pointer ──────────────────────────────────────────────────────────────────────────────────────────────────
  const dayAt = (x: number, y: number, at?: EventTarget) => cellAt(root.current!, x, y, at)?.dataset.day ?? null;
  const pickDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!select || e.button !== 0 || (e.target as HTMLElement).closest(".scheduler-event, .scheduler-more, .popover")) return;
    const day = dayAt(e.clientX, e.clientY, e.target);
    if (!day) return;
    setAnchor("");
    let cur: Drag<E> = { kind: "select", a: day, b: day };
    setDrag(cur);
    follow(e, {
      move: (x, y) => {
        const d = dayAt(x, y);
        if (d && d !== (cur as { b: string }).b) setDrag((cur = { kind: "select", a: day, b: d }));
      },
      end: (commit) => {
        setDrag(null);
        if (!commit) return;
        const [a, b] = ordered((cur as { a: string }).a, (cur as { b: string }).b);
        select({ start: a, end: b, allDay: true });
      },
    });
  };
  const eventDown = (item: Placed<E>, resize: boolean) => (e: ReactPointerEvent<HTMLElement>) => {
    // Touch scrolls the page: events move with a mouse or pen, or the keyboard (Alt+arrows).
    if (e.button !== 0 || e.pointerType === "touch" || !canEdit(item)) return;
    if (resize) e.stopPropagation();
    const from = dayAt(e.clientX, e.clientY, e.target) ?? item.first;
    let next: E | null = null;
    follow(e, {
      threshold: resize ? 0 : 4,
      move: (x, y) => {
        const d = dayAt(x, y);
        if (!d) return;
        const days = daysBetween(from, d);
        next = resize ? resizeEvent(item.event, days) : moveEvent(item.event, days);
        setDrag({ kind: resize ? "resize" : "move", item, ghost: place(next) });
      },
      end: (commit) => {
        setDrag(null);
        if (!commit || !next) return;
        suppress.current = true;
        setTimeout(() => (suppress.current = false));
        if (next.start !== item.event.start || next.end !== item.event.end) change(next, item.event);
      },
    });
  };

  // ── Cells ────────────────────────────────────────────────────────────────────────────────────────────────────
  const chip = (s: Segment<E>, days: string[]) => {
    const it = s.item;
    const dot = !it.allDay && it.first === it.last && !allDayOnly;
    const covered = days.slice(s.col, s.col + s.span).join(" ");
    const editable = canEdit(it);
    return (
      <EventChip
        key={it.event.id}
        item={it}
        shape={dot ? "dot" : "bar"}
        ctx={ctx}
        days={covered}
        head={s.head}
        tail={s.tail}
        dragging={!!drag && drag.kind !== "select" && drag.item === it}
        style={{ "--lane": s.lane, "--span": s.span } as CSSProperties}
        onPointerDown={editable ? eventDown(it, false) : undefined}
        onResizeDown={editable && !dot ? eventDown(it, true) : undefined}
        onClick={() => !suppress.current && ctx.open(it.event)}
      />
    );
  };

  const fullDay = (day: string) => fmt.full.format(fromISODate(day));
  const used = Math.max(0, ...rows.flat().map((s) => s.lane + 1));
  return (
    <div
      ref={root}
      role="grid"
      aria-labelledby={allDayOnly ? undefined : ctx.labelledBy}
      aria-label={allDayOnly ? m.allDay : undefined}
      aria-multiselectable={select ? true : undefined}
      className={allDayOnly ? "scheduler-allday" : "scheduler-month"}
      // A month keeps every week as tall (maxEvents lanes and the "+N" row); the all-day row fits what it has.
      style={{ "--lanes": allDayOnly ? Math.min(maxEvents, used) + (used > maxEvents ? 1 : 0) : maxEvents + 1 } as CSSProperties}
      data-dragging={drag ? drag.kind : undefined}
      onKeyDown={onKeyDown}
      onPointerDown={pickDown}
    >
      {!allDayOnly && (
        <div role="row" className="scheduler-weekdays">
          {weeks[0]!.map((d) => (
            <div key={d} role="columnheader" className="scheduler-weekday" aria-label={fmt.weekdayLong.format(fromISODate(d))}>
              {fmt.weekday.format(fromISODate(d))}
            </div>
          ))}
        </div>
      )}
      {weeks.map((days, w) => {
        const segs = rows[w]!;
        return (
          <div key={days[0]} role="row" className="scheduler-week" style={{ "--days": days.length } as CSSProperties}>
            {allDayOnly && <div role="rowheader" className="scheduler-rowhead">{m.allDay}</div>}
            {days.map((day, c) => {
              const here = segs.filter((s) => s.col === c && s.lane < maxEvents);
              const hidden = segs.filter((s) => s.lane >= maxEvents && s.col <= c && c < s.col + s.span);
              const sel = !!picked && day >= picked[0] && day <= picked[1];
              const drop = !!ghost && day >= ghost.first && day <= ghost.last;
              return (
                <div
                  key={day}
                  role="gridcell"
                  className="scheduler-cell"
                  data-cell=""
                  data-day={day}
                  data-outside={month && monthOf(day) !== month ? "" : undefined}
                  data-today={day === today ? "" : undefined}
                  data-drop={drop || undefined}
                  aria-selected={select ? sel : undefined}
                  aria-current={day === today ? "date" : undefined}
                  tabIndex={day === date ? 0 : -1}
                  onFocus={(e) => e.target === e.currentTarget && day !== date && goTo(day)}
                >
                  {!allDayOnly && <span className="scheduler-date" aria-hidden>{fmt.num.format(Number(day.slice(8)))}</span>}
                  <span className="scheduler-sr">{fullDay(day)}</span>
                  {here.map((s) => chip(s, days))}
                  {hidden.length > 0 && <More day={day} label={fullDay(day)} n={hidden.length} items={segs.filter((s) => s.col <= c && c < s.col + s.span).map((s) => s.item)} ctx={ctx} />}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** "+N": a popover with every event of the day. */
function More<E extends SchedulerEvent>({ day, label, n, items, ctx }: { day: string; label: string; n: number; items: Placed<E>[]; ctx: ViewProps<E> }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="start"
      className="scheduler-more-panel"
      title={label}
      trigger={(p) => (
        <button type="button" {...p} className="scheduler-more" tabIndex={-1} data-days={day} aria-label={ctx.m.moreLabel(n, label)}>
          {ctx.m.more(n)}
        </button>
      )}
      content={
        <ul className="scheduler-more-list">
          {items.map((it, i) => (
            <li key={it.event.id}>
              <EventChip
                item={it}
                shape={it.allDay || it.first !== it.last ? "bar" : "dot"}
                ctx={ctx}
                tabbable
                autoFocus={i === 0}
                onClick={() => {
                  setOpen(false);
                  ctx.open(it.event);
                }}
              />
            </li>
          ))}
        </ul>
      }
    />
  );
}
