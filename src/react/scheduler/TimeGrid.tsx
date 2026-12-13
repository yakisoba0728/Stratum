import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { inlineStep } from "../internal/direction.js";
import { addDays, fromISODate } from "../datepicker/dates.js";
import { dayBlocks, daysBetween, midnight, minuteOfDay, momentAt, moveEvent, place, resizeEvent, type Block, type Placed, type SchedulerEvent } from "./events.js";
import { DayRows } from "./MonthView.js";
import { EventChip, cellAt, follow, snap, tabWithin, type ViewProps } from "./shared.js";

type Drag<E extends SchedulerEvent> = { kind: "select"; day: string; a: number; b: number } | { kind: "move" | "resize"; item: Placed<E>; ghost: Placed<E> | null };

/** Minutes in "HH:mm". */
const minutesOf = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const clampTo = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Days side by side with their hours (a week or one day): the all-day row on top (its own grid, as a month's week),
 * then a WAI-ARIA grid of time slots, one tab stop: ↑/↓ by slot, ←/→ by day, Home/End to the first and last day, Ctrl+Home
 * and Ctrl+End to the first and last slot, PageUp/PageDown by period, Shift+↑/↓ to pick slots, Enter to pick. Events
 * that overlap stand side by side; the current time is a line across today. Empty slots can be dragged over to pick a
 * time; events can be dragged to another time or day and stretched by their bottom edge, both snapping to `snapMinutes`.
 */
export function TimeGrid<E extends SchedulerEvent>(ctx: ViewProps<E>) {
  const { items, days, date, today, now, fmt, m, slotMinutes, snapMinutes, minHour, maxHour, scrollTime, goTo, select, canEdit, change } = ctx;
  const first = minHour * 60, last = maxHour * 60;
  const count = Math.max(1, Math.round((last - first) / slotMinutes));
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState(() => clampTo(Math.floor((minutesOf(scrollTime) - first) / slotMinutes), 0, count - 1));
  const [anchor, setAnchor] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag<E> | null>(null);
  const suppress = useRef(false);
  const refocus = useRef(false);

  // Opens on `scrollTime` (the focused slot's row under the sticky header).
  useLayoutEffect(() => {
    const row = root.current?.querySelector<HTMLElement>(`[data-row="${slot}"]`);
    if (row && scroller.current) scroller.current.scrollTop = row.offsetTop - (top.current?.offsetHeight ?? 0);
  }, []);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    root.current?.querySelector<HTMLElement>("[data-cell][tabindex='0']")?.focus();
  });

  const timed = useMemo(() => items.filter((i) => !i.allDay), [items]);
  const placed = useMemo(() => days.map((d) => dayBlocks(timed, d, snapMinutes)), [days, timed, snapMinutes]);
  const ghost = drag && drag.kind !== "select" ? drag.ghost : null;
  const ghosts = useMemo(() => (ghost && !ghost.allDay ? days.map((d) => dayBlocks([ghost], d, snapMinutes)) : null), [ghost, days, snapMinutes]);

  /** Blocks by the cell they start in ("day|slot"), with their place inside it. */
  const cells = (all: Block<E>[][] | null) => {
    const map = new Map<string, { b: Block<E>; style: CSSProperties; short: boolean }[]>();
    all?.forEach((blocks, i) => {
      for (const b of blocks) {
        if (b.bottom <= first && b.top < first) continue;
        if (b.top >= last) continue;
        const t = Math.max(b.top, first), bottom = Math.min(Math.max(b.bottom, t), last);
        const k = Math.min(count - 1, Math.floor((t - first) / slotMinutes));
        const key = `${days[i]}|${k}`;
        const style = { "--top": (t - first - k * slotMinutes) / 60, "--len": (bottom - t) / 60, "--col": b.col, "--cols": b.cols } as CSSProperties;
        (map.get(key) ?? map.set(key, []).get(key)!).push({ b, style, short: bottom - t < 45 });
      }
    });
    return map;
  };
  const byCell = useMemo(() => cells(placed), [placed]);
  const ghostCells = useMemo(() => cells(ghosts), [ghosts]);

  // Names: "12월 14일 월요일 오전 9:00" for each slot (formatted once per period).
  const labels = useMemo(
    () => days.map((d) => Array.from({ length: count }, (_, k) => {
      const at = midnight(d);
      at.setMinutes(first + k * slotMinutes);
      return `${fmt.day.format(at)} ${fmt.time.format(at)}`;
    })),
    [days, count, first, slotMinutes, fmt],
  );
  const rowLabels = useMemo(() => Array.from({ length: count }, (_, k) => {
    const at = midnight(days[0]!);
    at.setMinutes(first + k * slotMinutes);
    return { hour: (first + k * slotMinutes) % 60 === 0, text: (first + k * slotMinutes) % 60 === 0 ? fmt.hour.format(at) : fmt.time.format(at) };
  }), [days, count, first, slotMinutes, fmt]);

  // ── Keyboard ─────────────────────────────────────────────────────────────────────────────────────────────────
  const pickRange = (day: string, a: number, b: number) => {
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    select?.({ start: momentAt(day, first + lo * slotMinutes), end: momentAt(day, first + (hi + 1) * slotMinutes), allDay: false });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (tabWithin(e, root.current!, date)) return;
    const id = target.dataset.eventId;
    if (id) {
      const item = items.find((i) => i.event.id === id);
      if (item && e.altKey && canEdit(item)) {
        const inline = inlineStep(e.key, target);
        const minutes = e.key === "ArrowDown" ? snapMinutes : e.key === "ArrowUp" ? -snapMinutes : 0;
        if (inline || minutes) {
          e.preventDefault();
          change(e.shiftKey ? resizeEvent(item.event, inline, minutes, snapMinutes) : moveEvent(item.event, inline, minutes), item.event, true);
        }
      } else if (e.key === "Escape") root.current?.querySelector<HTMLElement>("[data-cell][tabindex='0']")?.focus();
      return;
    }
    if (!target.hasAttribute("data-cell")) return;
    let to = slot, day = date;
    const inline = inlineStep(e.key, target);
    if (e.key === "ArrowUp") to = slot - 1;
    else if (e.key === "ArrowDown") to = slot + 1;
    else if (inline) day = addDays(date, inline);
    else if (e.key === "Home") e.ctrlKey ? (to = 0) : (day = days[0]!);
    else if (e.key === "End") e.ctrlKey ? (to = count - 1) : (day = days[days.length - 1]!);
    else if (e.key === "PageUp" || e.key === "PageDown") day = addDays(date, (e.key === "PageUp" ? -1 : 1) * days.length);
    else if ((e.key === "Enter" || e.key === " ") && select) {
      e.preventDefault();
      pickRange(date, anchor ?? slot, slot);
      setAnchor(null);
      return;
    } else if (e.key === "Escape" && anchor !== null) {
      setAnchor(null);
      return;
    } else return;
    e.preventDefault();
    to = clampTo(to, 0, count - 1);
    if (e.shiftKey && select && (e.key === "ArrowUp" || e.key === "ArrowDown")) setAnchor((a) => a ?? slot);
    else setAnchor(null);
    refocus.current = true;
    setSlot(to);
    if (day !== date) goTo(day, true);
  };

  // ── Pointer ──────────────────────────────────────────────────────────────────────────────────────────────────
  // The minute from the cell's own box (rows are all as tall), so a point below the cell it was read from still counts.
  const hit = (x: number, y: number, at?: EventTarget) => {
    const c = cellAt(root.current!, x, y, at);
    if (!c) return null;
    const k = Number(c.dataset.slot);
    const r = c.getBoundingClientRect();
    const minute = clampTo(first + (k + (r.height ? (y - r.top) / r.height : 0)) * slotMinutes, first, last);
    return { day: c.dataset.day!, slot: clampTo(Math.floor((minute - first) / slotMinutes), 0, count - 1), minute };
  };
  // Near the top or bottom edge, a drag scrolls the hours along.
  const edge = (y: number) => {
    const s = scroller.current;
    if (!s) return;
    const r = s.getBoundingClientRect(), head = top.current?.getBoundingClientRect().bottom ?? r.top;
    if (y < head + 24) s.scrollTop -= 12;
    else if (y > r.bottom - 24) s.scrollTop += 12;
  };
  const pickDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!select || e.button !== 0 || (e.target as HTMLElement).closest(".scheduler-event")) return;
    const h = hit(e.clientX, e.clientY, e.target);
    if (!h) return;
    setAnchor(null);
    let cur = { kind: "select" as const, day: h.day, a: h.slot, b: h.slot };
    setDrag(cur);
    follow(e, {
      move: (x, y) => {
        edge(y);
        const n = hit(x, y);
        if (n && n.slot !== cur.b) setDrag((cur = { ...cur, b: n.slot }));
      },
      end: (commit) => {
        setDrag(null);
        if (commit) pickRange(cur.day, cur.a, cur.b);
      },
    });
  };
  const eventDown = (item: Placed<E>, resize: boolean) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || e.pointerType === "touch" || !canEdit(item)) return;
    if (resize) e.stopPropagation();
    const grab = hit(e.clientX, e.clientY, e.target);
    if (!grab) return;
    let next: E | null = null;
    follow(e, {
      threshold: resize ? 0 : 4,
      move: (x, y) => {
        edge(y);
        const h = hit(x, y);
        if (!h) return;
        const d = daysBetween(grab.day, h.day), mins = snap(h.minute - grab.minute, snapMinutes);
        next = resize ? resizeEvent(item.event, d, mins, snapMinutes) : moveEvent(item.event, d, mins);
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

  // ── Drawing ──────────────────────────────────────────────────────────────────────────────────────────────────
  const picked = drag?.kind === "select" ? drag : anchor !== null ? { day: date, a: anchor, b: slot } : null;
  const isPicked = (day: string, k: number) => !!picked && picked.day === day && k >= Math.min(picked.a, picked.b) && k <= Math.max(picked.a, picked.b);
  const nowMin = now ? minuteOfDay(now) : -1;
  const nowSlot = now && today && nowMin >= first && nowMin < last ? Math.floor((nowMin - first) / slotMinutes) : -1;
  const vars = { "--days": days.length, "--slot": slotMinutes / 60 } as CSSProperties;

  return (
    <div className="scheduler-timegrid" style={vars}>
      <div ref={scroller} className="scheduler-scroll">
        <div ref={top} className="scheduler-top">
          <div className="scheduler-days" aria-hidden>
            <span className="scheduler-corner" />
            {days.map((d) => (
              <span key={d} className="scheduler-dayhead" data-today={d === today ? "" : undefined}>
                <span className="scheduler-dayhead-weekday">{fmt.weekday.format(fromISODate(d))}</span>
                <span className="scheduler-date">{fmt.num.format(Number(d.slice(8)))}</span>
              </span>
            ))}
          </div>
          <DayRows {...ctx} weeks={[days]} allDayOnly />
        </div>
        <div
          ref={root}
          role="grid"
          aria-labelledby={ctx.labelledBy}
          aria-multiselectable={select ? true : undefined}
          className="scheduler-time"
          data-dragging={drag ? drag.kind : undefined}
          onKeyDown={onKeyDown}
          onPointerDown={pickDown}
        >
          <div role="row" className="scheduler-sr-row">
            <span role="columnheader">{m.time}</span>
            {days.map((d) => <span key={d} role="columnheader">{fmt.full.format(fromISODate(d))}</span>)}
          </div>
          {rowLabels.map((r, k) => (
            <div key={k} role="row" className="scheduler-slot" data-row={k} data-hour={r.hour ? "" : undefined}>
              <div role="rowheader" className="scheduler-slot-label">
                {r.hour ? <span className="scheduler-hour">{r.text}</span> : <span className="scheduler-sr">{r.text}</span>}
              </div>
              {days.map((d, i) => {
                const key = `${d}|${k}`;
                return (
                  <div
                    key={d}
                    role="gridcell"
                    className="scheduler-cell"
                    data-cell=""
                    data-day={d}
                    data-slot={k}
                    data-today={d === today ? "" : undefined}
                    aria-selected={select ? isPicked(d, k) : undefined}
                    tabIndex={d === date && k === slot ? 0 : -1}
                    onFocus={(e) => {
                      if (e.target !== e.currentTarget) return;
                      setSlot(k);
                      if (d !== date) goTo(d);
                    }}
                  >
                    {/* Its name in its text, not aria-label: an event in the cell is text the label would hide (axe label-content-name-mismatch). */}
                    <span className="scheduler-sr">{labels[i]![k]}</span>
                    {byCell.get(key)?.map(({ b, style, short }) => {
                      const editable = canEdit(b.item);
                      return (
                        <EventChip
                          key={b.item.event.id}
                          item={b.item}
                          shape="block"
                          ctx={ctx}
                          days={d}
                          head={b.head}
                          tail={b.tail}
                          compact={short}
                          style={style}
                          dragging={!!drag && drag.kind !== "select" && drag.item === b.item}
                          onPointerDown={editable ? eventDown(b.item, false) : undefined}
                          onResizeDown={editable ? eventDown(b.item, true) : undefined}
                          onClick={() => !suppress.current && ctx.open(b.item.event)}
                        />
                      );
                    })}
                    {ghostCells.get(key)?.map(({ b, style, short }) => (
                      <EventChip key="ghost" item={b.item} shape="block" ctx={ctx} ghost compact={short} style={{ ...style, "--col": 0, "--cols": 1 } as CSSProperties} />
                    ))}
                    {d === today && k === nowSlot && (
                      <span className="scheduler-now" aria-hidden style={{ "--top": (nowMin - first - k * slotMinutes) / 60 } as CSSProperties} />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
