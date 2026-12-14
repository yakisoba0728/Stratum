import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { hasContent } from "../internal/content.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { IconButton } from "../button/Button.js";
import { RelativeTime } from "../relativetime/RelativeTime.js";
import { incidentBannerMessages } from "./messages.js";

export type IncidentStatus = "investigating" | "identified" | "monitoring" | "resolved";
/** How bad it is: minor (amber), major and critical (red; critical is announced assertively), maintenance (the accent). */
export type IncidentSeverity = "minor" | "major" | "critical" | "maintenance";

export interface Incident {
  /** A stable key: what `collapsed`, `dismissed` and the announcements remember it by. */
  id: string;
  title: ReactNode;
  /** Default "major". A resolved incident turns green whatever its severity. */
  severity?: IncidentSeverity;
  /** Default "investigating". */
  status?: IncidentStatus;
  /** The affected services' names. */
  services?: readonly string[];
  /** When it started: shown as a RelativeTime ("12분 전 시작"). */
  startedAt?: Date | number | string;
  /** More about it, under the first line; folds away with the incident. */
  description?: ReactNode;
  /** A link or button (the status page, "자세히 보기"). */
  action?: ReactNode;
  /** What the announcement reads, when `title` is not plain text. */
  announcement?: string;
}

export interface IncidentBannerProps extends Omit<ComponentProps<"section">, "children"> {
  incidents: readonly Incident[];
  /** Several at once: one at a time with a count and previous/next ("pager", default), or all stacked ("list"). */
  layout?: "pager" | "list";
  /** Stays at the top of the viewport while the page scrolls. */
  sticky?: boolean;
  /** Pager: the incident shown (among those not dismissed). */
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  /** The ids of incidents folded to their first line. Store them (with onCollapsedChange) to keep them folded. */
  collapsed?: readonly string[];
  defaultCollapsed?: readonly string[];
  onCollapsedChange?: (ids: string[]) => void;
  /** The ids of incidents hidden from the banner. Store them (with onDismissedChange) to keep them hidden. */
  dismissed?: readonly string[];
  defaultDismissed?: readonly string[];
  onDismissedChange?: (ids: string[]) => void;
  /** Shows a hide button on each incident (default true). */
  dismissible?: boolean;
  /**
   * Announces incidents that appear after the first render to screen readers: politely, or assertively (`role="alert"`)
   * for a critical one. Those present from the start are part of the page, not news. Default true.
   */
  announce?: boolean;
  /** Makes each title a heading of this level; without it a plain paragraph. */
  level?: 2 | 3 | 4 | 5 | 6;
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
// Alert's marks.
const ICONS = {
  warning: <Svg><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></Svg>,
  danger: <Svg><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></Svg>,
  info: <Svg><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></Svg>,
  success: <Svg><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></Svg>,
};
const CLOSE = <Svg><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>;
const PREV = <Svg><path d="m15 18-6-6 6-6" /></Svg>;
const NEXT = <Svg><path d="m9 18 6-6-6-6" /></Svg>;
const CHEVRON = <Svg><path d="m6 9 6 6 6-6" /></Svg>;

/** The tone an incident is drawn in. */
export function incidentTone(incident: Pick<Incident, "severity" | "status">): "warning" | "danger" | "info" | "success" {
  if (incident.status === "resolved") return "success";
  const s = incident.severity ?? "major";
  return s === "minor" ? "warning" : s === "maintenance" ? "info" : "danger";
}

const toggle = (list: readonly string[], id: string, on: boolean) => (on ? [...list.filter((x) => x !== id), id] : list.filter((x) => x !== id));

/**
 * A band across the top of the page for what is wrong right now: per incident a severity tone, the title, its status
 * (조사 중, 원인 확인, 모니터링, 해결됨), the affected services, when it started, and an action. Several show one at a
 * time with a count and previous/next, or stacked. Folding and hiding go through callbacks, so the app can remember
 * them. Incidents that arrive later are announced (critical ones assertively). It shares Alert's look but is a
 * separate landmark (a named region): with more than one on a page, give each its own `aria-label` (landmarks of one
 * kind are told apart by name). Above an AppShell, the shell shrinks by the banner's height
 * (`--incidentbanner-height`, set on <html> while it shows); under a `sticky` one, a sticky TopNav sticks that much lower.
 */
export function IncidentBanner(props: IncidentBannerProps) {
  const m = useMessages(incidentBannerMessages);
  const {
    incidents, layout = "pager", sticky, index: indexProp, defaultIndex = 0, onIndexChange, collapsed: collapsedProp, defaultCollapsed = [],
    onCollapsedChange, dismissed: dismissedProp, defaultDismissed = [], onDismissedChange, dismissible = true, announce = true, level,
    className, "aria-label": ariaLabel, ref, ...rest
  } = props;
  const [collapsed, setCollapsed] = useControllable<readonly string[]>(collapsedProp, defaultCollapsed, onCollapsedChange as (v: readonly string[]) => void);
  const [dismissed, setDismissed] = useControllable<readonly string[]>(dismissedProp, defaultDismissed, onDismissedChange as (v: readonly string[]) => void);
  const [indexState, setIndex] = useControllable(indexProp, defaultIndex, onIndexChange);
  const shown = incidents.filter((i) => !dismissed.includes(i.id));
  const index = Math.min(Math.max(0, indexState), Math.max(0, shown.length - 1));

  // New incidents (not there on the first render) are read out; a region that is always there, filled afterwards.
  const seen = useRef<Set<string> | null>(null);
  const [news, setNews] = useState({ polite: "", assertive: "" });
  useEffect(() => {
    const ids = new Set(incidents.map((i) => i.id));
    if (seen.current === null) return void (seen.current = ids);
    const fresh = incidents.filter((i) => !seen.current!.has(i.id) && !dismissed.includes(i.id));
    for (const id of ids) seen.current.add(id);
    if (!announce || !fresh.length) return;
    const say = (list: Incident[]) => list.map((i) => m.announce(i.announcement ?? (typeof i.title === "string" ? i.title : ""), m.status[i.status ?? "investigating"])).join(" ");
    const urgent = fresh.filter((i) => i.severity === "critical" && i.status !== "resolved");
    const calm = fresh.filter((i) => !urgent.includes(i));
    setNews({ polite: say(calm), assertive: say(urgent) });
  }, [incidents]);

  // The banner's height on <html>, for the AppShell below it (and any sticky header) to make room.
  const root = useRef<HTMLElement | null>(null);
  const setRoot = useMergedRefs(root, ref);
  const empty = shown.length === 0;
  useLayoutEffect(() => {
    const el = root.current, html = el?.ownerDocument.documentElement;
    if (!el || !html || empty) return;
    const set = () => html.style.setProperty("--incidentbanner-height", `${el.offsetHeight}px`);
    set();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      html.style.removeProperty("--incidentbanner-height");
    };
  }, [empty]);

  // Always there, in the same place (beside the banner, not in it), so a region that appears with an incident in it
  // is not what has to be read.
  const live = (
    <div className="incidentbanner-announcer">
      <span role="status">{news.polite}</span>
      <span role="alert">{news.assertive}</span>
    </div>
  );
  if (empty) return live;

  const Title = level ? (`h${level}` as const) : "p";
  // Paging keeps the item (so its buttons keep focus) and swaps its content, which fades in.
  const item = (inc: Incident, nav?: ReactNode) => {
    const tone = incidentTone(inc);
    const status = inc.status ?? "investigating";
    const folded = collapsed.includes(inc.id);
    const more = hasContent(inc.description) || hasContent(inc.action) || !!inc.services?.length;
    return (
      <div key={nav === undefined ? inc.id : "current"} className="incidentbanner-item" data-tone={tone} data-severity={inc.severity ?? "major"} data-status={status} data-collapsed={folded || undefined}>
        <span className="incidentbanner-icon" aria-hidden="true">{ICONS[tone]}</span>
        <div key={inc.id} className="incidentbanner-content">
          <div className="incidentbanner-line">
            <Title className="incidentbanner-title">{inc.title}</Title>
            <span className="incidentbanner-status">{m.status[status]}</span>
            {inc.startedAt != null && <span className="incidentbanner-time">{m.started(<RelativeTime date={inc.startedAt} />)}</span>}
          </div>
          {!folded && more && (
            <div className="incidentbanner-details">
              {!!inc.services?.length && <p className="incidentbanner-services">{m.affected(inc.services.join(", "))}</p>}
              {hasContent(inc.description) && <div className="incidentbanner-description">{inc.description}</div>}
              {hasContent(inc.action) && <div className="incidentbanner-actions">{inc.action}</div>}
            </div>
          )}
        </div>
        <div className="incidentbanner-controls">
          {nav}
          {more && (
            <IconButton
              size="xs"
              className="incidentbanner-fold"
              label={folded ? m.expand : m.collapse}
              aria-expanded={!folded}
              icon={CHEVRON}
              onClick={() => setCollapsed(toggle(collapsed, inc.id, !folded))}
            />
          )}
          {dismissible && (
            <IconButton size="xs" label={m.dismiss} icon={CLOSE} onClick={() => setDismissed(toggle(dismissed, inc.id, true))} />
          )}
        </div>
      </div>
    );
  };

  const current = shown[index]!;
  // aria-disabled at the ends, not disabled: paging onto the last one keeps the focus on the button (native disabled
  // would drop it to <body>), and its click does nothing.
  const atFirst = index === 0, atLast = index === shown.length - 1;
  const pager = layout === "pager" && shown.length > 1 && (
    <div className="incidentbanner-pager">
      <IconButton size="xs" className="incidentbanner-step" data-dir="prev" label={m.prev} icon={PREV} aria-disabled={atFirst || undefined} onClick={() => !atFirst && setIndex(index - 1)} />
      <span className="incidentbanner-position" aria-live="polite" aria-atomic="true">{m.position(index + 1, shown.length)}</span>
      <IconButton size="xs" className="incidentbanner-step" data-dir="next" label={m.next} icon={NEXT} aria-disabled={atLast || undefined} onClick={() => !atLast && setIndex(index + 1)} />
    </div>
  );

  return (
    <>
      <section
        ref={setRoot}
        className={cx("incidentbanner", className)}
        aria-label={ariaLabel ?? m.label}
        data-layout={layout}
        data-sticky={sticky || undefined}
        data-tone={incidentTone(layout === "pager" ? current : worst(shown))}
        {...rest}
      >
        {layout === "pager" ? item(current, pager || null) : shown.map((inc) => item(inc))}
      </section>
      {live}
    </>
  );
}

const RANK = { success: 0, info: 1, warning: 2, danger: 3 } as const;
function worst(list: readonly Incident[]): Incident {
  return list.reduce((a, b) => (RANK[incidentTone(b)] > RANK[incidentTone(a)] ? b : a));
}
