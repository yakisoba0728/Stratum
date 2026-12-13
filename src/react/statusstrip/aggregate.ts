// Aggregates for status pages. Pure (no React): a server component or an API route may call these.
import { statusRank, worstStatus, type StatusName } from "../statusdot/status.js";

/** One slot of a service's uptime history: a day, or an hour. */
export interface UptimeEntry {
  /** When: the day (or the hour's start). A Date, a timestamp or an ISO string. */
  date: Date | number | string;
  /** Uptime in that slot, in percent (0–100). Leave it out for a slot with no data. */
  uptime?: number | null;
  /** How many incidents touched that slot. */
  incidents?: number;
  /** The slot's status, over the one its uptime implies (`uptimeStatus`). */
  status?: StatusName;
}

/** A service as StatusStrip shows it. */
export interface StatusService {
  /** A stable key (default: the name). */
  id?: string;
  name: string;
  status: StatusName;
  /** Oldest first: the last entry is today (or this hour). */
  history?: readonly UptimeEntry[];
}

/**
 * The status an uptime implies, for a slot without its own: 99.9% or more is operational, 99% degraded, 95% a partial
 * outage, below that an outage; no data is unknown. Pass your own thresholds (in the same order) for a stricter SLA.
 */
export function uptimeStatus(uptime: number | null | undefined, thresholds: readonly [number, number, number] = [99.9, 99, 95]): StatusName {
  if (uptime == null || Number.isNaN(uptime)) return "unknown";
  return uptime >= thresholds[0] ? "operational" : uptime >= thresholds[1] ? "degraded" : uptime >= thresholds[2] ? "partial-outage" : "outage";
}

/** The status of one history slot: its own, or the one its uptime implies. */
export const entryStatus = (entry: UptimeEntry): StatusName => entry.status ?? uptimeStatus(entry.uptime);

/**
 * The uptime over a history, in percent: the mean of the slots that have data (each slot weighs the same; slots
 * without data are left out). Null when no slot has data.
 */
export function uptimePercent(history: Iterable<UptimeEntry>): number | null {
  let sum = 0, n = 0;
  for (const e of history) {
    if (e.uptime == null || Number.isNaN(e.uptime)) continue;
    sum += Math.min(100, Math.max(0, e.uptime));
    n++;
  }
  return n ? sum / n : null;
}

/**
 * An uptime for people: "99.95%". Truncated, not rounded, so 99.996% never reads as 100% (a status page that
 * rounds up hides the minutes it was down); 100 reads "100%".
 */
export function formatUptime(uptime: number | null | undefined, locale?: string, digits = 2): string | null {
  if (uptime == null || Number.isNaN(uptime)) return null;
  const f = 10 ** digits;
  const v = Math.floor(Math.min(100, Math.max(0, uptime)) * f) / f;
  return new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: v === 100 ? 0 : digits, maximumFractionDigits: digits }).format(v / 100);
}

/** The summary of a set of services: the worst status, how many services are in it, and how many there are. */
export interface StatusSummary {
  status: StatusName;
  count: number;
  total: number;
}

/** The worst status of the services, and how many share it ("2개 서비스 성능 저하"). No services: operational, 0 of 0. */
export function summarizeStatus(services: Iterable<Pick<StatusService, "status">>): StatusSummary {
  const all = [...services].map((s) => s.status);
  if (!all.length) return { status: "operational", count: 0, total: 0 };
  const status = worstStatus(all);
  return { status, count: all.filter((s) => statusRank(s) === statusRank(status)).length, total: all.length };
}
