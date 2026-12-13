import { describe, expect, it } from "vitest";
import { formatTime, parseISOTime, parseTime, timePattern, timeSlots, uses12Hour } from "./times.js";

describe("parseTime", () => {
  it("reads digits alone", () => {
    expect(parseTime("9")).toBe("09:00");
    expect(parseTime("21")).toBe("21:00");
    expect(parseTime("930")).toBe("09:30");
    expect(parseTime("0930")).toBe("09:30");
    expect(parseTime("2130")).toBe("21:30");
    expect(parseTime("93015", { seconds: true })).toBe("09:30:15");
    expect(parseTime("213045", { seconds: true })).toBe("21:30:45");
    expect(parseTime("213045")).toBe("21:30"); // seconds dropped without `seconds`
    expect(parseTime("24")).toBeNull();
    expect(parseTime("960")).toBeNull();
  });

  it("reads separators, and needs two minute digits after a colon", () => {
    expect(parseTime("9:30")).toBe("09:30");
    expect(parseTime(" 21:30 ")).toBe("21:30");
    expect(parseTime("9.30")).toBe("09:30");
    expect(parseTime("9:30:15", { seconds: true })).toBe("09:30:15");
    expect(parseTime("9:3")).toBeNull();
    expect(parseTime("9:")).toBe("09:00");
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("")).toBe("");
    expect(parseTime("   ")).toBe("");
    expect(parseTime("내일")).toBeNull();
  });

  it("reads AM/PM before or after, in several languages", () => {
    expect(parseTime("9:30 pm")).toBe("21:30");
    expect(parseTime("9:30PM")).toBe("21:30");
    expect(parseTime("9p")).toBe("21:00");
    expect(parseTime("9 a.m.")).toBe("09:00");
    expect(parseTime("12 am")).toBe("00:00");
    expect(parseTime("12:15 pm")).toBe("12:15");
    expect(parseTime("오후 9:30")).toBe("21:30");
    expect(parseTime("오전 12:05")).toBe("00:05");
    expect(parseTime("午後9時")).toBe("21:00");
    expect(parseTime("13 pm")).toBeNull();
    expect(parseTime("0 am")).toBeNull();
  });

  it("reads hour and minute words, other digits, and what formatTime writes", () => {
    expect(parseTime("3시 5분")).toBe("03:05");
    expect(parseTime("오후 3시 30분")).toBe("15:30");
    expect(parseTime("２１：３０")).toBe("21:30");
    for (const [locale, seconds] of [["ko-KR", false], ["en-US", false], ["en-GB", true], ["ar-EG", false], ["ja-JP", true]] as const) {
      const t = seconds ? "21:05:09" : "21:05";
      expect(parseTime(formatTime(t, { locale, seconds }), { locale, seconds }), locale).toBe(t);
      expect(parseTime(formatTime("09:05", { locale, hourCycle: 12 }), { locale }), locale).toBe("09:05");
    }
  });
});

describe("formatting", () => {
  it("follows the locale's clock unless hourCycle says", () => {
    expect(uses12Hour("ko-KR")).toBe(true);
    expect(uses12Hour("en-US")).toBe(true);
    expect(uses12Hour("de-DE")).toBe(false);
    expect(formatTime("21:30", { locale: "ko-KR" })).toBe("오후 9:30");
    expect(formatTime("21:30", { locale: "en-US" }).replace(/\s/g, " ")).toBe("9:30 PM");
    expect(formatTime("09:05", { locale: "de-DE" })).toBe("09:05");
    expect(formatTime("09:05", { locale: "ko-KR", hourCycle: 24 })).toBe("09:05");
    expect(formatTime("00:00", { locale: "en-GB" })).toBe("00:00");
    expect(formatTime("21:30:15", { locale: "de-DE", seconds: true })).toBe("21:30:15");
    expect(formatTime("24:00")).toBe("");
    expect(formatTime("21:30", { locale: "ko_KR" })).toBe("오후 9:30"); // a malformed tag: Korean, no throw
  });

  it("describes the shape of a time", () => {
    expect(timePattern({ locale: "de-DE" })).toBe("HH:mm");
    expect(timePattern({ locale: "ko-KR" })).toBe("오전 h:mm");
    expect(timePattern({ locale: "en-US" }).replace(/\s/g, " ")).toBe("h:mm AM");
    expect(timePattern({ locale: "de-DE", seconds: true })).toBe("HH:mm:ss");
  });
});

describe("helpers", () => {
  it("parseISOTime is strict", () => {
    expect(parseISOTime("09:30")).toBe("09:30");
    expect(parseISOTime("09:30:15")).toBe("09:30");
    expect(parseISOTime("09:30:15", true)).toBe("09:30:15");
    expect(parseISOTime("9:30")).toBeNull();
    expect(parseISOTime("24:00")).toBeNull();
  });

  it("timeSlots steps from midnight within min/max", () => {
    expect(timeSlots(60).length).toBe(24);
    expect(timeSlots(30, "09:10", "11:00")).toEqual(["09:30", "10:00", "10:30", "11:00"]);
    expect(timeSlots(15, "23:30")).toEqual(["23:30", "23:45"]);
    expect(timeSlots(60, "08:00", "10:00", true)).toEqual(["08:00:00", "09:00:00", "10:00:00"]);
  });
});
