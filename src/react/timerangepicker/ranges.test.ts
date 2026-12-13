import { afterEach, describe, expect, it } from "vitest";
import {
  editableEnd, formatTimeRange, parseAbsolute, parseRelative, readRangeEnd, resolveTimeRange, shiftTimeRange, timeRangeWordsEn, toAbsolute, zoomTimeRange,
} from "./ranges.js";

// Node applies a new process.env.TZ at once; each zone case first checks it really switched.
const original = process.env.TZ;
afterEach(() => {
  if (original === undefined) delete process.env.TZ;
  else process.env.TZ = original;
});
const zone = (tz: string, probe: Date, offset: number) => {
  process.env.TZ = tz;
  expect(probe.getTimezoneOffset()).toBe(offset);
};

// Monday 2026-12-14 15:42:30.500 UTC.
const NOW = new Date(Date.UTC(2026, 11, 14, 15, 42, 30, 500));
const UTC = { timeZone: "UTC" } as const;
const iso = (d: Date | null | undefined) => d?.toISOString();

describe("date math", () => {
  it("moves by elapsed time and calendar steps", () => {
    expect(iso(parseRelative("now", NOW))).toBe("2026-12-14T15:42:30.500Z");
    expect(iso(parseRelative("now-15m", NOW))).toBe("2026-12-14T15:27:30.500Z");
    expect(iso(parseRelative("now-6h", NOW))).toBe("2026-12-14T09:42:30.500Z");
    expect(iso(parseRelative("now+1h", NOW))).toBe("2026-12-14T16:42:30.500Z");
    expect(iso(parseRelative("now-7d", NOW, false, UTC))).toBe("2026-12-07T15:42:30.500Z");
    expect(iso(parseRelative("now-2w", NOW, false, UTC))).toBe("2026-11-30T15:42:30.500Z");
    expect(iso(parseRelative("now - 1M", NOW, false, UTC))).toBe("2026-11-14T15:42:30.500Z");
    expect(iso(parseRelative("now-1y", NOW, false, UTC))).toBe("2025-12-14T15:42:30.500Z");
    // A month back from the 31st stays inside the shorter month.
    expect(iso(parseRelative("now-1M", new Date(Date.UTC(2026, 2, 31, 12)), false, UTC))).toBe("2026-02-28T12:00:00.000Z");
  });

  it("rounds to the start of a unit, or at the `to` end to its end", () => {
    expect(iso(parseRelative("now/d", NOW, false, UTC))).toBe("2026-12-14T00:00:00.000Z");
    expect(iso(parseRelative("now/d", NOW, true, UTC))).toBe("2026-12-14T23:59:59.999Z");
    expect(iso(parseRelative("now-1d/d", NOW, false, UTC))).toBe("2026-12-13T00:00:00.000Z");
    expect(iso(parseRelative("now/h", NOW, false, UTC))).toBe("2026-12-14T15:00:00.000Z");
    expect(iso(parseRelative("now/M", NOW, true, UTC))).toBe("2026-12-31T23:59:59.999Z");
    expect(iso(parseRelative("now/y", NOW, false, UTC))).toBe("2026-01-01T00:00:00.000Z");
    // Weeks start on Monday by default, or on the day given.
    expect(iso(parseRelative("now/w", NOW, false, UTC))).toBe("2026-12-14T00:00:00.000Z");
    expect(iso(parseRelative("now/w", NOW, false, { timeZone: "UTC", weekStartsOn: 0 }))).toBe("2026-12-13T00:00:00.000Z");
    expect(iso(parseRelative("now/w", NOW, true, { timeZone: "UTC", weekStartsOn: 0 }))).toBe("2026-12-19T23:59:59.999Z");
  });

  it("rejects what isn't an expression", () => {
    for (const bad of ["now-", "now-15", "now-15x", "now*2", "now/", "yesterday", "now-1h junk"]) expect(parseRelative(bad, NOW), bad).toBeNull();
  });

  it("days are local calendar days across a DST change", () => {
    zone("America/New_York", new Date(Date.UTC(2026, 6, 1)), 240);
    const night = new Date(2026, 2, 8, 12); // New York: DST began at 02:00 that day
    const d = parseRelative("now-1d/d", night)!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 7, 0]);
    expect(parseRelative("now-1d", night)!.getHours()).toBe(12); // the same clock time yesterday, not 11:00
    expect(parseRelative("now-24h", night)!.getHours()).toBe(11); // 24 elapsed hours
  });
});

describe("absolute moments", () => {
  it("reads ISO forms, with or without an offset", () => {
    expect(iso(parseAbsolute("2026-12-14T03:00:00.000Z"))).toBe("2026-12-14T03:00:00.000Z");
    expect(iso(parseAbsolute("2026-12-14T12:00+09:00"))).toBe("2026-12-14T03:00:00.000Z");
    expect(iso(parseAbsolute("2026-12-14 09:30", UTC))).toBe("2026-12-14T09:30:00.000Z");
    expect(iso(parseAbsolute("2026-12-14", UTC))).toBe("2026-12-14T00:00:00.000Z");
    const local = parseAbsolute("2026-12-14T09:30:15")!;
    expect([local.getHours(), local.getMinutes(), local.getSeconds()]).toEqual([9, 30, 15]);
    for (const bad of ["2026-02-30", "2026-13-01", "2026-12-14T24:00", "14/12/2026", ""]) expect(parseAbsolute(bad), bad).toBeNull();
  });

  it("writes values and editable text", () => {
    expect(toAbsolute(new Date(Date.UTC(2026, 11, 14, 9, 5)), "UTC")).toBe("2026-12-14T09:05:00Z");
    expect(toAbsolute(new Date(2026, 11, 14, 9, 5, 7))).toBe("2026-12-14T09:05:07");
    expect(editableEnd("2026-12-14T09:05:00Z", "UTC")).toBe("2026-12-14 09:05");
    expect(editableEnd("2026-12-14T09:05:07")).toBe("2026-12-14 09:05:07");
    expect(editableEnd("now-1h")).toBe("now-1h");
  });

  it("reads one typed end: expressions, shorthands, moments", () => {
    expect(readRangeEnd("now - 15m")).toBe("now-15m");
    expect(readRangeEnd("15m")).toBe("now-15m");
    expect(readRangeEnd("2h")).toBe("now-2h");
    expect(readRangeEnd("7d")).toBe("now-7d");
    expect(readRangeEnd("now/d")).toBe("now/d");
    expect(readRangeEnd("2026-12-14 09:00")).toBe("2026-12-14T09:00:00");
    expect(readRangeEnd("2026-12-14 09:00", "UTC")).toBe("2026-12-14T09:00:00Z");
    expect(readRangeEnd("2026-12-14T03:00:00.000Z")).toBe("2026-12-14T03:00:00.000Z");
    expect(readRangeEnd("now-")).toBeNull();
    expect(readRangeEnd("어제")).toBeNull();
  });
});

describe("ranges", () => {
  it("resolveTimeRange gives two Dates, or null", () => {
    expect(resolveTimeRange({ from: "now/d", to: "now/d" }, NOW, UTC)).toEqual({ from: new Date("2026-12-14T00:00:00.000Z"), to: new Date("2026-12-14T23:59:59.999Z") });
    expect(resolveTimeRange({ from: "2026-12-14T03:00:00.000Z", to: "now" }, NOW)).toEqual({ from: new Date("2026-12-14T03:00:00.000Z"), to: NOW });
    expect(resolveTimeRange({ from: "now-1x", to: "now" }, NOW)).toBeNull();
  });

  it("shift moves by the range's length, as absolute moments", () => {
    expect(shiftTimeRange({ from: "now-1h", to: "now" }, -1, new Date(Date.UTC(2026, 11, 14, 15)), UTC)).toEqual({ from: "2026-12-14T13:00:00Z", to: "2026-12-14T14:00:00Z" });
    expect(shiftTimeRange({ from: "2026-12-14T09:00:00Z", to: "2026-12-14T10:00:00Z" }, 1, NOW, UTC)).toEqual({ from: "2026-12-14T10:00:00Z", to: "2026-12-14T11:00:00Z" });
  });

  it("zoom out doubles a range: a trailing one stays relative, a past one doesn't reach past now", () => {
    expect(zoomTimeRange({ from: "now-15m", to: "now" })).toEqual({ from: "now-30m", to: "now" });
    expect(zoomTimeRange({ from: "2026-12-14T09:00:00Z", to: "2026-12-14T11:00:00Z" }, 2, NOW, UTC)).toEqual({ from: "2026-12-14T08:00:00Z", to: "2026-12-14T12:00:00Z" });
    expect(zoomTimeRange({ from: "2026-12-14T13:00:00Z", to: "2026-12-14T15:00:00Z" }, 2, new Date(Date.UTC(2026, 11, 14, 15, 30)), UTC)).toEqual({ from: "2026-12-14T11:30:00Z", to: "2026-12-14T15:30:00Z" });
  });

  it("labels: named ranges, the last N units, absolute ranges in the locale", () => {
    expect(formatTimeRange({ from: "now-1h", to: "now" })).toBe("지난 1시간");
    expect(formatTimeRange({ from: "now-15m", to: "now" }, { locale: "en-US" })).toBe("Last 15 minutes");
    expect(formatTimeRange({ from: "now-1h", to: "now" }, { locale: "en" })).toBe("Last 1 hour");
    expect(formatTimeRange({ from: "now-7d", to: "now" })).toBe("지난 7일");
    expect(formatTimeRange({ from: "now-3M", to: "now" })).toBe("지난 3개월");
    expect(formatTimeRange({ from: "now/d", to: "now/d" })).toBe("오늘");
    expect(formatTimeRange({ from: "now-1d/d", to: "now-1d/d" }, { locale: "en-GB" })).toBe("Yesterday");
    expect(formatTimeRange({ from: "now/w", to: "now/w" })).toBe("이번 주");
    expect(formatTimeRange({ from: "now", to: "now+1h" }, { words: timeRangeWordsEn })).toBe("Next 1 hour");
    expect(formatTimeRange({ from: "2026-12-14T09:00:00Z", to: "2026-12-14T18:00:00Z" }, { locale: "en-US", timeZone: "UTC" }).replace(/\s/g, " ")).toBe("Dec 14, 2026, 9:00 AM – 6:00 PM");
    expect(formatTimeRange({ from: "2026-12-14T09:00", to: "2026-12-14T18:00" }, { locale: "ko-KR" })).toMatch(/^2026\. 12\. 14\. 오전 9:00 ~ 오후 6:00$/);
    expect(formatTimeRange({ from: "now-2d", to: "now-1d" })).toBe("now-2d ~ now-1d");
    expect(formatTimeRange({ from: "2026-12-14T09:00:00Z", to: "now" }, { locale: "en-US", timeZone: "UTC" }).replace(/\s/g, " ")).toBe("Dec 14, 2026, 9:00 AM to now");
  });
});
