import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { inlineStep } from "../internal/direction.js";
import { hasContent } from "../internal/content.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { StatusDot, type StatusDotProps } from "../statusdot/StatusDot.js";
import { statusTone, statusWord } from "../statusdot/status.js";
import { entryStatus, formatUptime, summarizeStatus, uptimePercent, uptimeStatus, type StatusService, type UptimeEntry } from "./aggregate.js";
import { statusDotMessages } from "../statusdot/messages.js";
import { statusStripMessages } from "./messages.js";

export interface StatusStripProps extends Omit<ComponentProps<"section">, "children"> {
  /** The services, each with its status and, optionally, its uptime history (oldest first). */
  services: readonly StatusService[];
  /** What one history slot is: a day (default) or an hour. Sets the dates' format and the axis words. */
  period?: "day" | "hour";
  /** Shows the uptime history of the services that have one (default true). */
  history?: boolean;
  /** The summary line, in place of the one made from the worst status ("모든 시스템 정상", "2개 서비스 성능 저하"). */
  summary?: ReactNode;
  /** Makes the summary a heading of this level (to fit the page outline); without it a plain paragraph. */
  level?: 2 | 3 | 4 | 5 | 6;
  /** Beside the summary: when the statuses were last checked (a RelativeTime, say). */
  updated?: ReactNode;
  /** How the status marks are drawn (StatusDot's `mark`). */
  mark?: StatusDotProps["mark"];
  /** The uptimes (percent) at which a slot without its own status turns degraded, partial outage and outage (see `uptimeStatus`). */
  thresholds?: readonly [number, number, number];
  /** Formats a slot's date for its name and tooltip. Default, in the locale: "12월 14일" / "December 14" by day,
   * "12월 14일 오후 3:00" / "Dec 14, 3:00 PM" by hour. */
  formatDate?: (date: Date, period: "day" | "hour") => string;
  /** Narrow (under 480px of its own width) the services fold under the summary behind a button: whether they are shown. */
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** The locale for dates and percentages (default: the LocaleProvider's). */
  locale?: string;
}

const CHEVRON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);

/**
 * A status page's strip: a summary that follows the worst status, then a row per service (its mark, name and status
 * word) with, optionally, its uptime history as a row of cells (one per day or hour) that name themselves (date,
 * uptime, incidents), show a tooltip on hover or focus, and take ←/→/Home/End from one Tab stop. Narrow, the services
 * fold under the summary behind a button. The aggregates it uses (`summarizeStatus`, `uptimePercent`, `uptimeStatus`,
 * `worstStatus`) are plain functions a server can call.
 */
export function StatusStrip(props: StatusStripProps) {
  const m = useMessages(statusStripMessages), dot = useMessages(statusDotMessages);
  const {
    services, period = "day", history = true, summary, level, updated, mark, thresholds, formatDate, expanded: expandedProp,
    defaultExpanded = false, onExpandedChange, locale: localeProp, className, "aria-label": ariaLabel, ...rest
  } = props;
  const locale = useIntlLocale(localeProp);
  const [expanded, setExpanded] = useControllable(expandedProp, defaultExpanded, onExpandedChange);
  const id = useId();
  const sum = summarizeStatus(services);
  const Summary = level ? (`h${level}` as const) : "p";
  return (
    <section
      className={cx("statusstrip", className)}
      aria-label={ariaLabel ?? m.label}
      data-status={sum.status}
      data-expanded={expanded || undefined}
      {...rest}
    >
      <div className="statusstrip-frame">
        <div className="statusstrip-head">
          <StatusDot status={sum.status} size="lg" mark={mark} label="" />
          <Summary className="statusstrip-summary">{summary ?? m.summary(sum.status, sum.count, sum.total)}</Summary>
          {hasContent(updated) && <span className="statusstrip-updated">{updated}</span>}
          <button type="button" className="statusstrip-toggle" aria-expanded={expanded} aria-controls={`${id}-services`} onClick={() => setExpanded(!expanded)}>
            {expanded ? m.collapse : m.expand}
            {CHEVRON}
          </button>
        </div>
        <ul className="statusstrip-services" id={`${id}-services`}>
          {services.map((s) => (
            <li key={s.id ?? s.name} className="statusstrip-service" data-status={s.status}>
              <div className="statusstrip-row">
                <StatusDot status={s.status} mark={mark} label="" className="statusstrip-name">{s.name}</StatusDot>
                <span className="statusstrip-state" data-tone={statusTone(s.status)}>{statusWord(dot, s.status, statusTone(s.status))}</span>
              </div>
              {history && s.history && s.history.length > 0 && (
                <History name={s.name} entries={s.history} period={period} locale={locale} thresholds={thresholds} formatDate={formatDate} />
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const toDate = (d: Date | number | string) => (d instanceof Date ? d : new Date(d));

function History({ name, entries, period, locale, thresholds, formatDate }: {
  name: string; entries: readonly UptimeEntry[]; period: "day" | "hour"; locale: string;
  thresholds?: readonly [number, number, number]; formatDate?: (date: Date, period: "day" | "hour") => string;
}) {
  const m = useMessages(statusStripMessages);
  const last = entries.length - 1;
  // The cell with the Tab stop (the newest at first), and the one whose tooltip shows (hover or focus).
  const [active, setActive] = useState(last);
  const [tip, setTip] = useState<number | null>(null);
  const at = Math.min(active, last);
  const cells = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const fmt = (d: Date) =>
    formatDate?.(d, period) ??
    new Intl.DateTimeFormat(locale, period === "hour" ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } : { month: "long", day: "numeric" }).format(d);
  const label = (e: UptimeEntry) => m.cell(fmt(toDate(e.date)), formatUptime(e.uptime, locale), e.incidents ?? 0);
  const status = (e: UptimeEntry) => e.status ?? (thresholds ? uptimeStatus(e.uptime, thresholds) : entryStatus(e));
  const total = formatUptime(uptimePercent(entries), locale);

  // The tooltip sits over its cell, kept inside the row.
  useLayoutEffect(() => {
    const row = cells.current, t = tipRef.current;
    if (tip === null || !row || !t) return;
    const cell = row.children[tip] as HTMLElement | undefined;
    if (!cell) return;
    const centre = cell.offsetLeft + cell.offsetWidth / 2, half = t.offsetWidth / 2;
    t.style.setProperty("--statusstrip-tip-x", `${Math.min(Math.max(centre, half), Math.max(half, row.clientWidth - half))}px`);
  }, [tip]);

  const focusCell = (i: number) => {
    setActive(i);
    (cells.current?.children[i] as HTMLElement | undefined)?.focus();
  };
  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = inlineStep(e.key, e.currentTarget);
    let next: number | null = null;
    if (step) next = Math.min(last, Math.max(0, at + step));
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else if (e.key === "Escape" && tip !== null) { e.preventDefault(); setTip(null); return; }
    if (next === null) return;
    e.preventDefault();
    focusCell(next);
  };

  return (
    <div className="statusstrip-history">
      <div
        ref={cells}
        className="statusstrip-cells"
        role="group"
        aria-label={m.history(name, entries.length, period)}
        onKeyDown={keyDown}
        onPointerLeave={() => setTip(cells.current?.contains(document.activeElement) ? at : null)}
      >
        {entries.map((e, i) => (
          <span
            key={i}
            className="statusstrip-cell"
            role="img"
            aria-label={label(e)}
            data-status={status(e)}
            tabIndex={i === at ? 0 : -1}
            onFocus={() => { setActive(i); setTip(i); }}
            onBlur={() => setTip(null)}
            onPointerEnter={(ev) => ev.pointerType !== "touch" && setTip(i)}
            onPointerDown={() => setActive(i)}
          />
        ))}
      </div>
      <div ref={tipRef} className="statusstrip-tip" aria-hidden="true" data-open={tip !== null || undefined}>
        {tip !== null && entries[tip] ? label(entries[tip]) : null}
      </div>
      <div className="statusstrip-axis">
        <span aria-hidden="true">{m.ago(entries.length, period)}</span>
        {total && <span className="statusstrip-uptime">{m.uptime(total)}</span>}
        <span aria-hidden="true">{period === "hour" ? m.now : m.today}</span>
      </div>
    </div>
  );
}
