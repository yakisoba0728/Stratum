import { afterAll, describe, expect, it } from "vitest";
import { addDays, addMonths, fromISODate, lastOfMonth, monthGrid, parseISODate, toISODate, weekStart } from "./dates.js";
import * as datepicker from "./index.js";

// Node applies a new process.env.TZ at once. Each case first checks the zone really switched, so it can't pass vacuously.
const original = process.env.TZ;
afterAll(() => {
  if (original === undefined) delete process.env.TZ;
  else process.env.TZ = original;
});
function inZone(tz: string, winterOffset: number) {
  process.env.TZ = tz;
  expect(new Date(2026, 0, 15, 12).getTimezoneOffset()).toBe(winterOffset);
}

/** Days of a year whose local midnight doesn't exist (the clock jumps from 23:59 to 01:00). */
function midnightGaps(year: number) {
  const out: string[] = [];
  for (let d = new Date(year, 0, 1, 12); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
    if (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getHours() !== 0) out.push(toISODate(d));
  }
  return out;
}

const ZONES: [string, number][] = [["Asia/Seoul", -540], ["America/Los_Angeles", 480], ["America/Santiago", 180], ["America/Sao_Paulo", 180], ["Pacific/Kiritimati", -840]];

describe.each(ZONES)("dates in %s", (tz, offset) => {
  it("parses and formats without shifting the day", () => {
    inZone(tz, offset);
    expect(parseISODate("2026-11-23")).toBe("2026-11-23");
    expect(fromISODate("2026-11-23").getDate()).toBe(23);
    expect(toISODate(fromISODate("2026-01-01"))).toBe("2026-01-01");
    // The trap this avoids: a date-only string is UTC midnight, the previous day west of Greenwich.
    if (offset > 0) expect(new Date("2026-11-23").getDate()).toBe(22);
  });

  it("steps one day at a time across both DST changes", () => {
    inZone(tz, offset);
    let day = "2025-12-31";
    for (let i = 0; i < 365; i++) {
      const next = addDays(day, 1);
      const a = fromISODate(day), b = fromISODate(next);
      expect(b.getTime() - a.getTime(), `${day} → ${next}`).toBeGreaterThan(20 * 3600e3);
      expect(next > day).toBe(true);
      day = next;
    }
    expect(day).toBe("2026-12-31");
    expect(addDays("2026-12-31", -365)).toBe("2025-12-31");
  });

  it("builds every month grid with consecutive days", () => {
    inZone(tz, offset);
    for (let m = 1; m <= 12; m++) {
      const month = `2026-${String(m).padStart(2, "0")}-01`;
      const days = monthGrid(month, 0).flat().filter(Boolean);
      expect(days[0]).toBe(month);
      expect(days.at(-1)).toBe(lastOfMonth(month));
      days.forEach((d, i) => i && expect(addDays(days[i - 1]!, 1)).toBe(d));
    }
  });
});

describe("a day whose midnight doesn't exist", () => {
  it("is still that day, and its grid and neighbours are right", () => {
    inZone("America/Santiago", 180);
    const gaps = [2024, 2025, 2026].flatMap(midnightGaps);
    expect(gaps.length).toBeGreaterThan(0); // Chile springs forward at local midnight
    for (const gap of gaps) {
      expect(parseISODate(gap)).toBe(gap);
      expect(addDays(addDays(gap, -1), 1)).toBe(gap);
      expect(addDays(gap, 1) > gap).toBe(true);
      expect(monthGrid(gap, 1).flat()).toContain(gap);
    }
  });
});

describe("parsing", () => {
  it("accepts only real days in YYYY-MM-DD", () => {
    expect(parseISODate(" 2024-02-29 ")).toBe("2024-02-29");
    for (const bad of ["2026-02-29", "2026-02-30", "2026-13-01", "2026-00-10", "2026-1-5", "20261123", "2026/11/23", "", "abcd-ef-gh"]) expect(parseISODate(bad)).toBeNull();
    expect(parseISODate("0099-01-01")).toBe("0099-01-01"); // not 1999
  });

  it("keeps month steps inside the month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-01-15", -13)).toBe("2024-12-15");
  });
});

describe("week start", () => {
  it("follows the locale", () => {
    expect(weekStart("ko-KR")).toBe(0);
    expect(weekStart("en-US")).toBe(0);
    expect(weekStart("en-GB")).toBe(1);
    expect(weekStart("de")).toBe(1);
    expect(weekStart("ar-EG")).toBe(6);
    expect(weekStart("ko_KR")).toBe(0); // malformed: Korean, as its dates are
  });

  it("lays the first week out from it", () => {
    // November 2026 starts on a Sunday.
    expect(monthGrid("2026-11-01", 0)[0]![0]).toBe("2026-11-01");
    expect(monthGrid("2026-11-01", 1)[0]).toEqual(["", "", "", "", "", "", "2026-11-01"]);
  });
});

describe("exported date helpers", () => {
  it("addDays, addMonths and todayISO come from the package, day strings in and out", () => {
    expect(datepicker.addDays("2026-02-27", 2)).toBe("2026-03-01");
    expect(datepicker.addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(datepicker.addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(datepicker.addMonths("2026-03-15", -14)).toBe("2025-01-15");
    expect(datepicker.todayISO()).toBe(toISODate(new Date()));
    expect(datepicker.parseISODate(datepicker.todayISO())).toBe(datepicker.todayISO());
  });
});
