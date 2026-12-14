// Status names and their tones. Pure (no React): a server component may call these.

import type { Messages } from "../locale/messages.js";

/** A tone: the colour family a status is drawn in. */
export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "unknown";

/**
 * The status vocabulary StatusDot, StatusStrip and Stat understand (the words status pages use). An app with its own
 * names maps them to one of these, or passes a `tone` directly.
 */
export type StatusName = "operational" | "degraded" | "partial-outage" | "outage" | "maintenance" | "unknown";

/** The default tone of each status. */
export const statusTones: Readonly<Record<StatusName, StatusTone>> = {
  operational: "success",
  degraded: "warning",
  "partial-outage": "danger",
  outage: "danger",
  maintenance: "info",
  unknown: "unknown",
};

/**
 * How bad each status is, for "the worst one wins": operational < unknown < maintenance < degraded < partial-outage <
 * outage. Unknown ranks just above operational, so a service nobody has heard from never reads as "all operational"
 * but never hides a real problem either.
 */
export const statusOrder: readonly StatusName[] = ["operational", "unknown", "maintenance", "degraded", "partial-outage", "outage"];

/** The tone of a status ("outage" → "danger"). An unrecognised name is "unknown". */
export function statusTone(status: StatusName | (string & {})): StatusTone {
  return isStatusName(status) ? statusTones[status] : "unknown";
}

/** The rank of a status in statusOrder (0 = operational, higher is worse). An unrecognised name ranks as unknown. */
export function statusRank(status: StatusName | (string & {})): number {
  const i = statusOrder.indexOf(status as StatusName);
  return i < 0 ? 1 : i;
}

/** The worst status of a list ("unknown" for an empty one). */
export function worstStatus(statuses: Iterable<StatusName>): StatusName {
  let worst: StatusName | null = null;
  for (const s of statuses) if (worst === null || statusRank(s) > statusRank(worst)) worst = s;
  return worst ?? "unknown";
}

/** Whether a string is one of the built-in status names. */
export const isStatusName = (s: unknown): s is StatusName => typeof s === "string" && Object.hasOwn(statusTones, s);

const KEY: Record<StatusName, keyof Messages["statusDot"]> = {
  operational: "operational", degraded: "degraded", "partial-outage": "partialOutage", outage: "outage", maintenance: "maintenance", unknown: "unknown",
};

/**
 * The default word for a status, or for a tone without one, from StatusDot's text (internal: StatusDot, StatusStrip and
 * Stat use it).
 */
export function statusWord(m: Messages["statusDot"], status: StatusName | undefined, tone: StatusTone): string {
  return status && KEY[status] ? m[KEY[status]] : m[tone];
}
