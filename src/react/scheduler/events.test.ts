import { afterEach, describe, expect, it } from "vitest";
import { dayBlocks, isAllDay, momentAt, moveEvent, parseMoment, periodDays, place, placeAll, resizeEvent, rowSegments, startOfWeek, stepPeriod, toLocalMoment } from "./events.js";

const TZ = process.env.TZ;
afterEach(() => void (process.env.TZ = TZ));

describe("scheduler events", () => {
  it("reads local moments, days and offset times; refuses what isn't one", () => {
    expect(toLocalMoment(parseMoment("2026-12-14T09:30")!)).toBe("2026-12-14T09:30");
    expect(toLocalMoment(parseMoment("2026-12-14 09:30:15")!)).toBe("2026-12-14T09:30:15");
    expect(toLocalMoment(parseMoment("2026-12-14")!)).toBe("2026-12-14T00:00");
    expect(parseMoment("2026-12-14T00:00:00Z")!.getTime()).toBe(Date.UTC(2026, 11, 14));
    for (const bad of ["2026-02-30", "2026-12-14T24:00", "12/14/2026", "", "2026-12-14T9:30"]) expect(parseMoment(bad)).toBeNull();
    expect(isAllDay({ id: "a", title: "", start: "2026-12-14" })).toBe(true);
    expect(isAllDay({ id: "a", title: "", start: "2026-12-14T09:00" })).toBe(false);
    expect(isAllDay({ id: "a", title: "", start: "2026-12-14T09:00", allDay: true })).toBe(true);
  });

  it("places events: all-day ends are days included, timed ends are moments not included", () => {
    const a = place({ id: "a", title: "워크숍", start: "2026-12-14", end: "2026-12-16" })!;
    expect([a.first, a.last, a.allDay]).toEqual(["2026-12-14", "2026-12-16", true]);
    expect(toLocalMoment(a.end)).toBe("2026-12-17T00:00");
    const b = place({ id: "b", title: "야간 배포", start: "2026-12-14T22:00", end: "2026-12-15T00:00" })!;
    expect([b.first, b.last]).toEqual(["2026-12-14", "2026-12-14"]);
    const c = place({ id: "c", title: "점검", start: "2026-12-14T23:00", end: "2026-12-15T02:00" })!;
    expect([c.first, c.last]).toEqual(["2026-12-14", "2026-12-15"]);
    // No end: an hour; an end before the start: no length.
    expect(toLocalMoment(place({ id: "d", title: "", start: "2026-12-14T09:00" })!.end)).toBe("2026-12-14T10:00");
    expect(toLocalMoment(place({ id: "e", title: "", start: "2026-12-14T09:00", end: "2026-12-14T08:00" })!.end)).toBe("2026-12-14T09:00");
    expect(place({ id: "f", title: "", start: "soon" })).toBeNull();
    expect(placeAll([{ id: "x", title: "", start: "?" }, { id: "y", title: "B", start: "2026-12-14T10:00" }, { id: "z", title: "A", start: "2026-12-14T09:00" }]).map((p) => p.event.id)).toEqual(["z", "y"]);
  });

  it("periods: six weeks from the week of the 1st, the week, the day; steps by period", () => {
    expect(startOfWeek("2026-12-17", 0)).toBe("2026-12-13");
    expect(startOfWeek("2026-12-17", 1)).toBe("2026-12-14");
    const month = periodDays("month", "2026-12-14", 0);
    expect([month.length, month[0], month[41]]).toEqual([42, "2026-11-29", "2027-01-09"]);
    expect(periodDays("week", "2026-12-14", 0)).toEqual(["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]);
    expect(periodDays("day", "2026-12-14", 0)).toEqual(["2026-12-14"]);
    expect(stepPeriod("month", "2027-01-31", 1)).toBe("2027-02-28");
    expect(stepPeriod("week", "2026-12-14", -1)).toBe("2026-12-07");
    expect(stepPeriod("list", "2026-12-14", 1)).toBe("2026-12-21");
    expect(stepPeriod("day", "2026-12-31", 1)).toBe("2027-01-01");
  });

  it("lanes: a multi-day bar keeps one lane across a week; later events take the first lane free", () => {
    const items = placeAll([
      { id: "trip", title: "출장", start: "2026-12-14", end: "2026-12-17" },
      { id: "standup", title: "스탠드업", start: "2026-12-15T09:00" },
      { id: "review", title: "리뷰", start: "2026-12-18T14:00" },
      { id: "release", title: "릴리스", start: "2026-12-12", end: "2026-12-14" },
    ]);
    const week = periodDays("week", "2026-12-14", 0);
    const segs = Object.fromEntries(rowSegments(items, week).map((s) => [s.item.event.id, s]));
    expect(segs.release).toMatchObject({ col: 0, span: 2, lane: 0, head: false, tail: true });
    expect(segs.trip).toMatchObject({ col: 1, span: 4, lane: 1, head: true, tail: true });
    expect(segs.standup).toMatchObject({ col: 2, span: 1, lane: 0 });
    expect(segs.review).toMatchObject({ col: 5, span: 1, lane: 0 });
  });

  it("time grid: overlapping events stand side by side; one that touches the next doesn't", () => {
    const items = placeAll([
      { id: "a", title: "A", start: "2026-12-14T09:00", end: "2026-12-14T10:00" },
      { id: "b", title: "B", start: "2026-12-14T09:30", end: "2026-12-14T11:00" },
      { id: "c", title: "C", start: "2026-12-14T10:00", end: "2026-12-14T10:30" },
      { id: "d", title: "D", start: "2026-12-14T11:00", end: "2026-12-14T12:00" },
      { id: "night", title: "N", start: "2026-12-13T23:00", end: "2026-12-14T01:00" },
      { id: "all", title: "종일", start: "2026-12-14" },
    ]);
    const blocks = Object.fromEntries(dayBlocks(items, "2026-12-14").map((b) => [b.item.event.id, b]));
    expect(blocks.all).toBeUndefined();
    expect(blocks.night).toMatchObject({ top: 0, bottom: 60, head: false, tail: true, cols: 1 });
    expect(blocks.a).toMatchObject({ top: 540, bottom: 600, col: 0, cols: 2 });
    expect(blocks.b).toMatchObject({ top: 570, bottom: 660, col: 1, cols: 2 });
    expect(blocks.c).toMatchObject({ col: 0, cols: 2 });
    expect(blocks.d).toMatchObject({ top: 660, col: 0, cols: 1 });
    // A 5-minute event counts as 15 minutes long: the one 10 minutes later goes beside it.
    const short = dayBlocks(placeAll([{ id: "x", title: "", start: "2026-12-14T09:00", end: "2026-12-14T09:05" }, { id: "y", title: "", start: "2026-12-14T09:10" }]), "2026-12-14");
    expect(short.map((b) => [b.col, b.cols])).toEqual([[0, 2], [1, 2]]);
  });

  it("moves and resizes on the wall clock, keeping the form (and fields) of the event", () => {
    const e = { id: "m", title: "회의", start: "2026-12-14T09:00", end: "2026-12-14T10:00", room: "3층" };
    expect(moveEvent(e, 1, 30)).toEqual({ ...e, start: "2026-12-15T09:30", end: "2026-12-15T10:30" });
    expect(resizeEvent(e, 0, 45)).toMatchObject({ start: "2026-12-14T09:00", end: "2026-12-14T10:45" });
    expect(resizeEvent(e, 0, -120)).toMatchObject({ end: "2026-12-14T09:15" });
    const trip = { id: "t", title: "출장", start: "2026-12-14", end: "2026-12-16" };
    expect(moveEvent(trip, 7)).toMatchObject({ start: "2026-12-21", end: "2026-12-23" });
    expect(resizeEvent(trip, -5)).toMatchObject({ start: "2026-12-14", end: "2026-12-14" });
    expect(momentAt("2026-12-14", 870)).toBe("2026-12-14T14:30");
  });

  it("across a DST change, an hour stays on its hour", () => {
    process.env.TZ = "America/New_York";
    // 2026-03-08: clocks go from 2:00 to 3:00.
    expect(moveEvent({ id: "a", title: "", start: "2026-03-07T09:00", end: "2026-03-07T10:00" }, 1)).toMatchObject({ start: "2026-03-08T09:00", end: "2026-03-08T10:00" });
    const [b] = dayBlocks(placeAll([{ id: "b", title: "", start: "2026-03-08T09:00", end: "2026-03-08T10:00" }]), "2026-03-08");
    expect([b!.top, b!.bottom]).toEqual([540, 600]);
    expect(momentAt("2026-03-08", 600)).toBe("2026-03-08T10:00");
  });
});
