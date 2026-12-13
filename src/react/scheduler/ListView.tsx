import { useId } from "react";
import { fromISODate } from "../datepicker/dates.js";
import type { SchedulerEvent } from "./events.js";
import { EventChip, type ViewProps } from "./shared.js";

/** The period's days that have events, each with its events in time order (all-day ones first); a plain list of
 * buttons, one tab stop each. */
export function ListView<E extends SchedulerEvent>(ctx: ViewProps<E>) {
  const { items, days, today, fmt, m } = ctx;
  const uid = useId();
  const groups = days
    .map((day) => ({ day, list: items.filter((i) => i.first <= day && i.last >= day).sort((a, b) => Number(b.allDay) - Number(a.allDay)) }))
    .filter((g) => g.list.length);
  if (!groups.length) return <p className="scheduler-empty">{m.empty}</p>;
  return (
    <ol className="scheduler-list" aria-labelledby={ctx.labelledBy}>
      {groups.map(({ day, list }) => (
        <li key={day} className="scheduler-list-group">
          <p id={`${uid}${day}`} className="scheduler-list-day" data-today={day === today ? "" : undefined} aria-current={day === today ? "date" : undefined}>
            {fmt.day.format(fromISODate(day))}
          </p>
          <ul aria-labelledby={`${uid}${day}`}>
            {list.map((it) => (
              <li key={it.event.id}>
                <EventChip item={it} shape="list" ctx={ctx} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
