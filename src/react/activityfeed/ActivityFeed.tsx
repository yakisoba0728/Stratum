import {
  useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState,
  type ComponentProps, type KeyboardEvent, type ReactNode,
} from "react";
import { Button } from "../button/Button.js";
import { cx } from "../internal/cx.js";
import { duration, easing, ms, reducedMotion } from "../internal/motion.js";
import { useHydrated } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { Spinner } from "../progress/Progress.js";
import { RelativeTime } from "../relativetime/RelativeTime.js";
import { toTime, type DateInput } from "../relativetime/format.js";
import { StatusDot } from "../statusdot/StatusDot.js";
import type { StatusTone } from "../statusdot/status.js";
import { useAnnouncer } from "../virtual/announce.js";
import { useVirtualizer } from "../virtual/useVirtualizer.js";
import { activityFeedMessages } from "./messages.js";

export type ActivityTone = "neutral" | "accent" | "success" | "warning" | "danger";

export interface ActivityItem {
  id: string | number;
  /** When it happened: groups the feed by day and shows as a relative time. */
  time: DateInput;
  /** The mark on the timeline: a StatusDot in this tone (accent is StatusDot's info), or `icon` in that tone. */
  tone?: ActivityTone;
  icon?: ReactNode;
  /** Who did it (a name, an Avatar and name). */
  actor?: ReactNode;
  /** What happened, after the actor ("님이 보고서를 올렸습니다", "merged #482"). */
  summary?: ReactNode;
  /** What it happened to: a link after the summary. */
  target?: { label: ReactNode; href: string };
  /** More below the line: a quote, a preview, buttons. */
  content?: ReactNode;
  /** A status beside the time ("실패", "검토 중"): a StatusDot in `tone` with these words. */
  status?: ReactNode;
}

export interface ActivityFeedProps extends Omit<ComponentProps<"div">, "children"> {
  /** Newest first. New items arrive at the start. */
  items: readonly ActivityItem[];
  /** The body of an item, instead of actor · summary · target · content · time. */
  renderItem?: (item: ActivityItem) => ReactNode;
  /** Day headings: today, yesterday, then dates. Default true. */
  groupByDay?: boolean;
  /**
   * Hold new items back from moving the view: they come in above it, counted on a "N new" button. By default this
   * happens while the pointer or focus is in the feed, or it is scrolled down; true always, false never (at the top new
   * items push the others down as they arrive).
   */
  paused?: boolean;
  /** More (older) items: called near the end, once per length. */
  onEndReached?: () => void;
  /** Older items are loading (a busy row at the end, aria-busy). */
  loading?: boolean;
  /** There are more items than loaded: the articles' aria-setsize is then -1 (unknown). */
  hasMore?: boolean;
  /** "Now" for the server render and the hydrating one (day headings and relative times); the clock after. */
  now?: DateInput;
  /** The time zone for day headings before hydration (default UTC); after it, the browser's. */
  timeZone?: string;
  /** An item's height before it is measured (px). Default 72. */
  estimateSize?: number;
  /** Shown when there are no items. */
  empty?: ReactNode;
}

type Row = { kind: "day"; key: string; label: string } | { kind: "item"; key: string | number; item: ActivityItem; pos: number };

const DAY = 86_400_000;
/** ActivityFeed's tones in StatusDot's words (its info is drawn in the accent colour). */
const dotTone = (tone: ActivityTone | undefined): StatusTone => (tone === undefined ? "neutral" : tone === "accent" ? "info" : tone);
/** The calendar day of a time in a time zone (or the browser's): a sortable "YYYY-MM-DD". */
function dayOf(t: number, timeZone: string | undefined) {
  const d = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone });
  return d.format(t);
}

const arrowUp = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 19V5m-6 6 6-6 6 6" />
  </svg>
);

/**
 * A live activity feed (WAI-ARIA feed: articles with their place, PageDown/PageUp between them). New items enter at the
 * top and push the rest down (FLIP; a fade under reduced motion). While the pointer or focus is in it, or it is
 * scrolled down, new items wait above the view behind a "N new events" button instead of moving what is being read.
 * Grouped by day, long feeds are virtualized and load more at the end; arrivals are announced as a count.
 */
export function ActivityFeed(props: ActivityFeedProps) {
  const m = useMessages(activityFeedMessages);
  const locale = useIntlLocale();
  const hydrated = useHydrated();
  const {
    items, renderItem, groupByDay = true, paused, onEndReached, loading, hasMore, now, timeZone, estimateSize = 72, empty,
    className, ref, onPointerEnter, onPointerLeave, onFocus, onBlur, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, ...rest
  } = props;

  // ---- Rows: day headings between the items ------------------------------------------------------------------------
  const zone = hydrated ? undefined : timeZone ?? "UTC";
  const base = hydrated ? Date.now() : now !== undefined ? toTime(now) : undefined;
  const rows = useMemo(() => {
    const out: Row[] = [];
    const today = base !== undefined ? dayOf(base, zone) : undefined, yesterday = base !== undefined ? dayOf(base - DAY, zone) : undefined;
    const thisYear = base !== undefined ? dayOf(base, zone).slice(0, 4) : undefined;
    let last = "";
    items.forEach((item, i) => {
      if (groupByDay) {
        const t = toTime(item.time), day = dayOf(t, zone);
        if (day !== last) {
          last = day;
          const label = day === today ? m.today : day === yesterday ? m.yesterday
            : new Intl.DateTimeFormat(locale, { ...(day.slice(0, 4) !== thisYear && { year: "numeric" }), month: "long", day: "numeric", weekday: "short", timeZone: zone }).format(t);
          out.push({ kind: "day", key: `day:${day}`, label });
        }
      }
      out.push({ kind: "item", key: item.id, item, pos: i + 1 });
    });
    return out;
  }, [items, groupByDay, zone, base === undefined ? undefined : Math.floor(base / 60_000), locale, m]);

  const dayKeys = useMemo(() => new Set<string | number>(rows.flatMap((r) => (r.kind === "day" ? [r.key] : []))), [rows]);

  // ---- Pausing: pointer, focus, or scrolled down -------------------------------------------------------------------
  const [hover, setHover] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [focused, setFocused] = useState<string | number | null>(null);
  const holdRef = useRef(false);
  const v = useVirtualizer({
    count: rows.length,
    getItemKey: (i) => rows[i]!.key,
    estimateSize: (i) => (rows[i]!.kind === "day" ? 36 : estimateSize),
    overscan: 3,
    initialCount: 12,
    // Pinned to the top only while nobody is reading: under the pointer or focus, arrivals are anchored above the view.
    follow: (paused ?? (hover || focusWithin)) ? false : "start",
    onEndReached,
    keepMounted: focused === null ? undefined : [rows.findIndex((r) => r.key === focused)].filter((i) => i >= 0),
    // A day heading stays put while the day's new items arrive under it: the item being read holds the view instead.
    anchorable: (key) => !dayKeys.has(key),
  });
  const holding = paused ?? (hover || focusWithin || !v.atStart);
  holdRef.current = holding;
  // While holding, the view is not pinned to the top: items arriving above are anchored out of sight and counted. The
  // newest item seen is remembered, not the top row: today's heading stays first while today's events arrive under it.
  const seenTop = useRef<string | number | null>(null);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  if ((v.atStart && !holding) || seenTop.current === null) seenTop.current = items[0]?.id ?? null;
  let unseen = seenTop.current === null ? 0 : items.findIndex((it) => it.id === seenTop.current);
  if (unseen < 0) {
    // The remembered item is gone (removed): count again from the newest now.
    seenTop.current = items[0]?.id ?? null;
    unseen = 0;
  }

  // ---- Motion: items already shown slide to their new places; new ones fade (and drop) in --------------------------
  const listEl = useRef<HTMLDivElement>(null);
  const listRefs = useMergedRefs(listEl, v.listRef);
  const scrollRefs = useMergedRefs(ref, v.scrollRef);
  const placed = useRef<{ keys: Set<string>; at: Map<string, number> } | null>(null);
  useLayoutEffect(() => {
    const list = listEl.current;
    if (!list) return;
    const els = [...list.querySelectorAll<HTMLElement>(":scope > [data-key]")];
    const at = new Map(els.map((el) => [el.dataset.key!, el.offsetTop]));
    const keys = new Set(rows.map((r) => String(r.key)));
    const before = placed.current;
    placed.current = { keys, at };
    if (!before || holdRef.current || typeof list.animate !== "function") return;
    const added = rows.some((r) => !before.keys.has(String(r.key)));
    if (!added) return;
    const reduce = reducedMotion();
    const slow = reduce ? 0 : duration("--dur-slow") || 320;
    for (const el of els) {
      const key = el.dataset.key!, was = before.at.get(key);
      if (!before.keys.has(key)) {
        // A newcomer: fades in (and, with motion, drops from a little above).
        el.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: "0 -8px" }, { opacity: 1, translate: "0 0" }], {
          duration: reduce ? ms("--dur") || 180 : slow, easing: easing("--ease-out"), fill: "backwards",
        });
      } else if (!reduce && was !== undefined && was !== at.get(key)) {
        el.animate([{ translate: `0 ${was - at.get(key)!}px` }, { translate: "0 0" }], { duration: slow, easing: easing("--ease-emph") });
      }
    }
  }, [rows]);

  // ---- Announcing arrivals: one count per burst ---------------------------------------------------------------------
  const [region, say] = useAnnouncer("activity-feed-status", 0);
  const heard = useRef<{ top: string | number | undefined; n: number; timer?: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => {
    const h = heard.current;
    const top = items[0]?.id;
    if (!h) {
      heard.current = { top, n: 0 };
      return;
    }
    if (h.top === undefined || top === h.top) {
      h.top = top;
      return;
    }
    const i = items.findIndex((it) => it.id === h.top);
    h.top = top;
    if (i <= 0) return;
    h.n += i;
    clearTimeout(h.timer);
    h.timer = setTimeout(() => {
      say(m.newEvents(h.n));
      h.n = 0;
    }, 1000);
  }, [items]);
  useEffect(() => () => clearTimeout(heard.current?.timer), []);

  // ---- Keyboard (APG feed): PageDown / PageUp move between articles ---------------------------------------------
  const pendingFocus = useRef<string | number | null>(null);
  const articleIndex = (key: string | number) => rows.findIndex((r) => r.kind === "item" && r.key === key);
  const focusArticle = (rowIndex: number) => {
    const r = rows[rowIndex];
    if (!r || r.kind !== "item") return;
    pendingFocus.current = r.key;
    setFocused(r.key);
    v.scrollToIndex(rowIndex, { align: "auto" });
  };
  useLayoutEffect(() => {
    const k = pendingFocus.current;
    if (k === null) return;
    const el = listEl.current?.querySelector<HTMLElement>(`:scope > [data-key="${CSS.escape(String(k))}"]`);
    if (el) {
      pendingFocus.current = null;
      el.focus({ preventScroll: true });
    }
  });
  const onFeedKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "PageDown" && e.key !== "PageUp") return;
    const article = (e.target as HTMLElement).closest<HTMLElement>("[data-key]");
    if (!article) return;
    const from = articleIndex(rows.find((r) => String(r.key) === article.dataset.key)!.key);
    const step = e.key === "PageDown" ? 1 : -1;
    for (let i = from + step; i >= 0 && i < rows.length; i += step) {
      if (rows[i]!.kind === "item") {
        e.preventDefault();
        focusArticle(i);
        return;
      }
    }
  };

  const showAll = () => {
    // Shown now, even while the pointer stays on the feed (which keeps it from following the top).
    seenTop.current = items[0]?.id ?? null;
    bump();
    // The button goes away under focus: the newest article takes it (kept rendered until the scroll brings it in).
    const first = focusWithin ? rows.findIndex((r) => r.kind === "item") : -1;
    if (first >= 0) {
      pendingFocus.current = rows[first]!.key;
      setFocused(rows[first]!.key);
    }
    v.scrollToStart({ behavior: "smooth" });
  };

  const ids = useId();
  const setsize = hasMore ? -1 : items.length;
  const label = ariaLabel ?? (ariaLabelledby ? undefined : m.label);

  const article = (r: Extract<Row, { kind: "item" }>) => {
    const { item } = r;
    const titleId = `${ids}-${r.pos}`;
    return (
      <>
        <span className="activity-marker" data-tone={item.tone ?? "neutral"}>
          {item.icon ?? <StatusDot tone={dotTone(item.tone)} label="" className="activity-dot" aria-hidden />}
        </span>
        <div className="activity-body">
          {renderItem ? renderItem(item) : (
            <>
              <p className="activity-title" id={titleId}>
                {item.actor !== undefined && <span className="activity-actor">{item.actor}</span>}
                {item.actor !== undefined && item.summary !== undefined && " "}
                {item.summary}
                {item.target && (
                  <>
                    {" "}
                    <a className="activity-target" href={item.target.href}>{item.target.label}</a>
                  </>
                )}
              </p>
              {item.content !== undefined && <div className="activity-content">{item.content}</div>}
              <p className="activity-meta">
                <RelativeTime date={item.time} now={now} timeZone={timeZone} />
                {item.status !== undefined && <StatusDot tone={dotTone(item.tone)} size="sm" className="activity-status">{item.status}</StatusDot>}
              </p>
            </>
          )}
        </div>
      </>
    );
  };

  return (
    <div
      {...rest}
      className={cx("activity-feed", className)}
      data-paused={holding ? "" : undefined}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType !== "touch") setHover(true);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        setHover(false);
      }}
      onFocus={(e) => {
        onFocus?.(e);
        setFocusWithin(true);
        const a = (e.target as HTMLElement).closest<HTMLElement>("[data-key]");
        const row = a ? rows.find((r) => String(r.key) === a.dataset.key) : undefined;
        if (row) setFocused(row.key);
      }}
      onBlur={(e) => {
        onBlur?.(e);
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusWithin(false);
          setFocused(null);
        }
      }}
    >
      {unseen > 0 && (
        <div className="activity-feed-new">
          <Button size="sm" variant="secondary" icon={arrowUp} onClick={showAll}>{m.showNew(unseen)}</Button>
        </div>
      )}
      <div ref={scrollRefs} className="activity-feed-scroller">
        {items.length === 0 ? (
          <div className="activity-feed-empty">{empty ?? m.empty}</div>
        ) : (
          <div
            ref={listRefs}
            role="feed"
            aria-label={label}
            aria-labelledby={ariaLabelledby}
            aria-busy={loading || undefined}
            className="activity-feed-list"
            style={{ paddingBlockStart: v.before, paddingBlockEnd: v.after }}
            onKeyDown={onFeedKey}
          >
            {v.items.map((it) => {
              const r = rows[it.index]!;
              const place = it.kept ? { position: "absolute" as const, insetBlockStart: it.start, insetInline: 0 } : undefined;
              if (r.kind === "day") {
                return (
                  <div key={r.key} ref={v.measureElement} data-index={it.index} data-key={String(r.key)} className="activity-day" aria-hidden style={place}>
                    <span suppressHydrationWarning>{r.label}</span>
                  </div>
                );
              }
              return (
                <article
                  key={r.key}
                  ref={v.measureElement}
                  data-index={it.index}
                  data-key={String(r.key)}
                  className="activity-item"
                  data-tone={r.item.tone}
                  tabIndex={0}
                  aria-posinset={r.pos}
                  aria-setsize={setsize}
                  aria-labelledby={renderItem ? undefined : `${ids}-${r.pos}`}
                  style={place}
                >
                  {article(r)}
                </article>
              );
            })}
          </div>
        )}
        {loading && (
          <div className="activity-feed-loading" role="status">
            <Spinner size="sm" aria-hidden label="" />
            <span>{m.loading}</span>
          </div>
        )}
      </div>
      {region}
    </div>
  );
}
