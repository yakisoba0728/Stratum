import { describe, expect, it } from "vitest";
import {
  addTime, floorTime, formatTimestamp, formatTimeTick, niceTicks, scaleBand, scaleLinear, scaleTime, timeBoundary, timeInterval, timeTicks,
} from "./scale.js";
import { formatUnit, unitStep, unitTicks } from "./units.js";
import { downsampleIndices } from "./downsample.js";

const utc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s);

describe("linear and band scales", () => {
  it("maps and inverts; a zero-width domain maps to the middle", () => {
    const s = scaleLinear([0, 100], [200, 0]);
    expect(s(25)).toBe(150);
    expect(s.invert(150)).toBe(25);
    expect(scaleLinear([5, 5], [0, 100])(5)).toBe(50);
  });
  it("niceTicks: round steps covering the data, the domain widened to them", () => {
    expect(niceTicks(0, 87, 5)).toEqual({ min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] });
    expect(niceTicks(0.1, 0.93, 5).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(-12, 30, 4).ticks).toEqual([-20, 0, 20, 40]);
    expect(niceTicks(0, 0).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(NaN, 3).ticks).toEqual([0, 1]);
  });
  it("band: equal slots with padding, a position's index", () => {
    const b = scaleBand(["a", "b", "c", "d"], [0, 400], 0.2);
    expect(b.step).toBe(100);
    expect(b.bandwidth).toBe(80);
    expect(b("b")).toBe(110);
    expect(b("z")).toBeNaN();
    expect(b.indexAt(250)).toBe(2);
    expect(b.indexAt(-5)).toBe(0);
    expect(b.indexAt(999)).toBe(3);
  });
});

describe("time scale", () => {
  it("picks the calendar interval closest to the asked tick count", () => {
    expect(timeInterval(0, 6 * 36e5, 6)).toEqual({ unit: "hour", step: 1 });
    expect(timeInterval(0, 10 * 6e4, 5)).toEqual({ unit: "minute", step: 2 });
    expect(timeInterval(0, 30 * 864e5, 4)).toEqual({ unit: "week", step: 1 });
    expect(timeInterval(0, 3 * 31536e6, 3)).toEqual({ unit: "year", step: 1 });
  });
  it("floors to boundaries (weeks start on Monday) and adds calendar steps", () => {
    const t = utc(2026, 12, 16, 13, 47, 12); // a Wednesday
    expect(floorTime(t, { unit: "minute", step: 15 }, true)).toBe(utc(2026, 12, 16, 13, 45));
    expect(floorTime(t, { unit: "hour", step: 6 }, true)).toBe(utc(2026, 12, 16, 12));
    expect(floorTime(t, { unit: "week", step: 1 }, true)).toBe(utc(2026, 12, 14));
    expect(floorTime(t, { unit: "month", step: 3 }, true)).toBe(utc(2026, 10, 1));
    expect(addTime(utc(2026, 1, 31), { unit: "day", step: 1 }, 1, true)).toBe(utc(2026, 2, 1));
    expect(addTime(utc(2026, 12, 1), { unit: "month", step: 1 }, 2, true)).toBe(utc(2027, 2, 1));
    expect(timeBoundary(utc(2027, 1, 1), true)).toBe("year");
    expect(timeBoundary(utc(2026, 12, 15), true)).toBe("day");
    expect(timeBoundary(utc(2026, 12, 15, 14), true)).toBe("hour");
    expect(timeBoundary(utc(2026, 12, 15, 14, 30, 5), true)).toBe("none");
  });
  it("labels hours, and the date where a new day starts, in the locale", () => {
    const ko = timeTicks(utc(2026, 12, 14, 21, 10), utc(2026, 12, 15, 3, 10), { utc: true, locale: "ko-KR" });
    expect(ko.map((t) => t.label)).toEqual(["22:00", "23:00", "12월 15일", "01:00", "02:00", "03:00"]);
    expect(ko.map((t) => t.major)).toEqual([false, false, true, false, false, false]);
    const en = timeTicks(utc(2026, 12, 14, 21, 10), utc(2026, 12, 15, 3, 10), { utc: true, locale: "en-US" });
    expect(en[2]!.label).toBe("Dec 15");
    const h12 = timeTicks(utc(2026, 12, 14, 21, 10), utc(2026, 12, 15, 3, 10), { utc: true, locale: "en-US", hour12: true });
    expect(h12[0]!.label).toMatch(/^10:00\sPM$/);
  });
  it("labels months and years at their boundaries; seconds when the interval is that fine", () => {
    const year = timeTicks(utc(2026, 11, 1), utc(2027, 11, 1), { utc: true, locale: "en-US", count: 4 });
    expect(year.map((t) => t.label)).toEqual(["Jan", "Apr", "Jul", "Oct"].map((m, i) => (i === 0 ? "2027" : m)));
    const secs = timeTicks(utc(2026, 12, 14, 9, 0, 0), utc(2026, 12, 14, 9, 1, 0), { utc: true, locale: "ko-KR", count: 4 });
    expect(secs.map((t) => t.label)).toEqual(["09:00:00", "09:00:15", "09:00:30", "09:00:45", "09:01:00"]);
    expect(formatTimeTick(utc(2026, 12, 14), { unit: "day", step: 1 }, { utc: true, locale: "ko-KR" })).toBe("12월 14일");
  });
  it("formats a full time to the precision of the data", () => {
    expect(formatTimestamp(utc(2026, 12, 14, 14, 5), { utc: true, locale: "ko-KR" })).toBe("12월 14일 14:05");
    expect(formatTimestamp(utc(2026, 12, 14, 14, 5, 9), { utc: true, locale: "en-US", precision: "second" })).toBe("Dec 14, 14:05:09");
    expect(formatTimestamp(utc(2026, 12, 14), { utc: true, locale: "en-US", precision: "day" })).toBe("Dec 14, 2026");
  });
  it("scaleTime: a linear map whose ticks are calendar ticks", () => {
    const s = scaleTime([utc(2026, 12, 14), utc(2026, 12, 15)], [0, 240], { utc: true, locale: "ko-KR" });
    expect(s(utc(2026, 12, 14, 12))).toBe(120);
    expect(s.ticks(4).map((t) => t.label)).toEqual(["12월 14일", "06:00", "12:00", "18:00", "12월 15일"]);
    expect(s.interval(4)).toEqual({ unit: "hour", step: 6 });
  });
});

describe("units", () => {
  it("writes each unit in the locale, in the size that suits the value", () => {
    expect(formatUnit(72, "percent", { locale: "ko-KR" })).toBe("72%");
    expect(formatUnit(0.723, "ratio", { locale: "en-US" })).toBe("72%");
    expect(formatUnit(120, "ms", { locale: "en-US" })).toBe("120 ms");
    expect(formatUnit(2400, "ms", { locale: "en-US" })).toBe("2.4 sec");
    expect(formatUnit(1572864, "bytes", { locale: "en-US" })).toBe("1.5 MB");
    expect(formatUnit(3.5e9, "bytes/s", { locale: "en-US" })).toBe("3.3 GB/s");
    expect(formatUnit(5e6, "bits/s", { locale: "en-US" })).toBe("5 Mb/s");
    expect(formatUnit(12345, "req/s", { locale: "en-US" })).toBe("12,345 req/s");
    expect(formatUnit(12345, "req/s", { locale: "en-US", compact: true })).toBe("12.3K req/s");
    expect(formatUnit(123456, undefined, { locale: "ko-KR" })).toBe("123,456");
    expect(formatUnit(null, "percent")).toBe("");
    expect(formatUnit(3, "%", { locale: "not a locale!" })).toBe("3 %");
  });
  it("picks one unit step for a whole axis", () => {
    expect(unitStep("bytes", 1.6e9)).toEqual({ factor: 1024 ** 3, intl: "gigabyte" });
    expect(unitStep("bytes", 300 * 1024 ** 2)).toEqual({ factor: 1024 ** 2, intl: "megabyte" });
    expect(unitStep("ms", 999)).toEqual({ factor: 1, intl: "millisecond" });
    expect(unitStep("s", 150)).toEqual({ factor: 60, intl: "minute" });
  });
  it("unitTicks: round steps in the axis' own unit, every label in it", () => {
    const b = unitTicks(0, 1.6e9, "bytes", 4, { locale: "en-US" });
    expect(b.ticks.map(b.format)).toEqual(["0 GB", "0.5 GB", "1 GB", "1.5 GB"]);
    const mb = unitTicks(0, 300 * 1024 ** 2, "bytes", 3, { locale: "en-US" });
    expect(mb.ticks.map(mb.format)).toEqual(["0 MB", "100 MB", "200 MB", "300 MB"]);
    const g = unitTicks(0, 5 * 1024 ** 3, "bytes", 5, { locale: "en-US" });
    expect(g.ticks.map(g.format)).toEqual(["0 GB", "1 GB", "2 GB", "3 GB", "4 GB", "5 GB"]);
    const p = unitTicks(0, 87, "percent", 5, { locale: "ko-KR" });
    expect(p.ticks.map(p.format)).toEqual(["0%", "20%", "40%", "60%", "80%", "100%"]);
    const n = unitTicks(0, 123456, undefined, 3, { locale: "ko-KR" });
    expect(n.ticks.map(n.format)).toEqual(["0", "5만", "10만", "15만"]);
  });
});

describe("downsampleIndices", () => {
  it("keeps every point when there are few", () => {
    expect(downsampleIndices([0, 1, 2], [[1, 2, 3]], 100)).toEqual([0, 1, 2]);
  });
  it("keeps each column's first, last, lowest and highest, and both sides of a gap", () => {
    const n = 10000;
    const xs = Array.from({ length: n }, (_, i) => i);
    const ys = xs.map((i) => (i === 4321 ? 999 : i === 7000 ? null : Math.sin(i / 50)));
    const idx = downsampleIndices(xs, [ys], 100);
    expect(idx.length).toBeLessThan(500);
    expect(idx).toContain(4321); // the spike survives
    expect(idx).toEqual(expect.arrayContaining([6999, 7000, 7001])); // the gap stays a gap
    expect(idx[0]).toBe(0);
    expect(idx.at(-1)).toBe(n - 1);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });
});
