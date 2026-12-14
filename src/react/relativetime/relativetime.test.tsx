import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { RelativeTime, formatAbsolute, formatRelative } from "./index.js";

const NOW = Date.parse("2026-11-29T12:00:00+09:00");
const ago = (ms: number) => NOW - ms;
const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;

describe("formatRelative", () => {
  it("says how long ago in Korean by default", () => {
    const cases: [number, string][] = [
      [0, "방금"], [44 * S, "방금"], [50 * S, "1분 전"], [3 * M, "3분 전"], [44 * M, "44분 전"], [50 * M, "1시간 전"],
      [5 * H, "5시간 전"], [23 * H, "어제"], [2 * D, "그저께"], [5 * D, "5일 전"], [7 * D, "지난주"], [8 * D, "1주 전"], [15 * D, "2주 전"],
      [40 * D, "지난달"], [100 * D, "3개월 전"], [400 * D, "작년"], [800 * D, "2년 전"],
    ];
    for (const [ms, text] of cases) expect([ms, formatRelative(ago(ms), NOW)]).toEqual([ms, text]);
  });

  it("and how long until", () => {
    expect(formatRelative(NOW + 12 * S, NOW)).toBe("12초 후");
    expect(formatRelative(NOW + 3 * M, NOW)).toBe("3분 후");
    expect(formatRelative(NOW + D, NOW)).toBe("내일");
    expect(formatRelative(NOW + 60 * D, NOW)).toBe("2개월 후");
  });

  it("takes Date, ISO strings and ms; other locales; numeric always; a custom 'just now'", () => {
    expect(formatRelative(new Date(ago(3 * M)), new Date(NOW))).toBe("3분 전");
    expect(formatRelative(new Date(ago(3 * M)).toISOString(), NOW)).toBe("3분 전");
    expect(formatRelative(ago(3 * M), NOW, "en")).toBe("3 minutes ago");
    expect(formatRelative(ago(10 * S), NOW, "en")).toBe("now");
    expect(formatRelative(ago(D), NOW, "en-US")).toBe("yesterday");
    expect(formatRelative(ago(D), NOW, "ko-KR", { numeric: "always" })).toBe("1일 전");
    expect(formatRelative(ago(10 * S), NOW, "ko", { justNow: "지금 막" })).toBe("지금 막");
    expect(formatRelative(ago(3 * M), NOW, "not a locale!")).toBe("3분 전");
  });

  it("past the threshold: the absolute date", () => {
    const opts = { threshold: 7 * D, timeZone: "Asia/Seoul" };
    expect(formatRelative(ago(6 * D), NOW, "ko-KR", opts)).toBe("6일 전");
    expect(formatRelative(Date.parse("2026-11-01T09:00:00+09:00"), NOW, "ko-KR", opts)).toBe("2026. 11. 1.");
    expect(formatRelative(Date.parse("2026-11-01T09:00:00+09:00"), NOW, "ko-KR", { ...opts, format: { month: "long", day: "numeric" } })).toBe("11월 1일");
  });

  it("an invalid date is empty", () => {
    expect(formatRelative("언젠가", NOW)).toBe("");
    expect(formatAbsolute("언젠가")).toBe("");
    // Not NaN, but not a date either: no RangeError from the formatters.
    for (const bad of [Infinity, -Infinity, 9e15]) {
      expect(formatRelative(bad, NOW)).toBe("");
      expect(formatRelative(bad, NOW, "ko-KR", { threshold: D })).toBe("");
      expect(formatRelative(NOW, bad)).toBe("");
      expect(formatAbsolute(bad)).toBe("");
    }
  });

  it("an unknown time zone falls back to the runtime's instead of throwing", () => {
    expect(formatRelative(ago(D), NOW, "ko-KR", { timeZone: "Mars/Olympus" })).toMatch(/^(어제|1일 전)$/);
    expect(formatAbsolute(NOW, "ko-KR", { dateStyle: "medium" }, "Mars/Olympus")).toMatch(/^2026\. 11\. 29\.$/);
  });

  it("says a calendar word (어제, 지난주, 작년, 다음 달) only when the calendar agrees, else the number", () => {
    const at = (iso: string) => Date.parse(`${iso}+09:00`);
    const seoul = { timeZone: "Asia/Seoul" };
    const say = (date: string, now: string) => formatRelative(at(date), at(now), "ko-KR", seoul);
    // Same year, day, month: not 작년, 어제, 다음 달, 내년.
    expect(say("2026-01-15T12:00:00", "2026-12-01T23:30:00")).toBe("1년 전"); // 320 days: years, but not 작년
    expect(say("2026-12-01T01:00:00", "2026-12-01T23:30:00")).toBe("1일 전");
    expect(say("2026-12-28T12:00:00", "2026-12-01T12:00:00")).toBe("1개월 후");
    expect(say("2026-12-31T12:00:00", "2026-01-20T12:00:00")).toBe("1년 후");
    // The Saturday of the week before last (now is Tuesday): 10 days, rounded to a week, but not 지난주.
    expect(say("2026-11-21T23:30:00", "2026-12-01T23:30:00")).toBe("1주 전");
    // The calendar does agree: the words stay.
    expect(say("2026-11-30T12:00:00", "2026-12-01T23:30:00")).toBe("어제");
    expect(say("2026-11-29T09:00:00", "2026-12-01T08:00:00")).toBe("그저께");
    expect(say("2026-11-23T09:00:00", "2026-12-01T08:00:00")).toBe("지난주");
    // Weeks start on Sunday: the Sunday eight days before a Monday is 지난주, the Saturday before it is not.
    expect(say("2026-11-22T09:00:00", "2026-11-30T08:00:00")).toBe("지난주");
    expect(say("2026-11-21T09:00:00", "2026-11-30T08:00:00")).toBe("1주 전");
    expect(say("2026-11-03T09:00:00", "2026-12-01T08:00:00")).toBe("지난달");
    expect(say("2025-02-01T09:00:00", "2026-01-05T08:00:00")).toBe("작년");
    expect(say("2027-01-02T09:00:00", "2026-12-01T08:00:00")).toBe("다음 달");
    expect(formatRelative(at("2026-11-21T23:30:00"), at("2026-12-01T23:30:00"), "en", seoul)).toBe("1 week ago");
    // Weeks start on the locale's first day, as Calendar's do (weekStart): Monday in de-DE and en-GB, so the Sunday
    // before a Monday is the week before last there; Sunday in ko-KR and en-US, where it stays last week.
    const in_ = (date: string, now: string, locale: string) => formatRelative(at(date), at(now), locale, seoul);
    expect(in_("2026-11-22T09:00:00", "2026-11-30T08:00:00", "de-DE")).toBe("vor 1 Woche");
    expect(in_("2026-11-22T09:00:00", "2026-11-30T08:00:00", "en-GB")).toBe("1 week ago");
    expect(in_("2026-11-23T07:00:00", "2026-11-30T08:00:00", "de-DE")).toBe("letzte Woche");
    expect(in_("2026-11-23T07:00:00", "2026-11-30T08:00:00", "en-GB")).toBe("last week");
    expect(in_("2026-11-22T09:00:00", "2026-11-30T08:00:00", "en-US")).toBe("last week");
    expect(in_("2026-11-21T09:00:00", "2026-11-30T08:00:00", "en-US")).toBe("1 week ago");
    // Next week too: from a Saturday, the Sunday eight days on is next week in de-DE (Monday weeks), not in en-US.
    expect(in_("2026-12-06T09:00:00", "2026-11-28T08:00:00", "de-DE")).toBe("nächste Woche");
    expect(in_("2026-12-06T09:00:00", "2026-11-28T08:00:00", "en-US")).toBe("in 1 week");
    // The tag's own week preference wins (as in Calendar), and a malformed tag formats and counts weeks in Korean.
    expect(in_("2026-11-22T09:00:00", "2026-11-30T08:00:00", "en-US-u-fw-mon")).toBe("1 week ago");
    expect(in_("2026-11-22T09:00:00", "2026-11-30T08:00:00", "ko_KR")).toBe("지난주");
    // The time zone decides the calendar: 08:00 and 09:30 the day before are the same UTC day.
    expect(formatRelative(at("2026-11-28T09:30:00"), at("2026-11-29T08:00:00"), "ko-KR", seoul)).toBe("어제");
    expect(formatRelative(at("2026-11-28T09:30:00"), at("2026-11-29T08:00:00"), "ko-KR", { timeZone: "UTC" })).toBe("1일 전");
  });
});

describe("RelativeTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.lang = "";
  });

  it("is a <time> with a machine date, relative text and the full date as its title", () => {
    render(<RelativeTime date={ago(3 * M)} timeZone="Asia/Seoul" data-testid="t" />);
    const t = screen.getByTestId("t");
    expect(t.tagName).toBe("TIME");
    expect(t).toHaveTextContent("3분 전");
    expect(t).toHaveAttribute("datetime", new Date(ago(3 * M)).toISOString());
    expect(t).toHaveAttribute("title", "2026년 11월 29일 일요일 오전 11:57");
    expect(t).toHaveClass("relative-time");
  });

  it("keeps itself current while mounted", () => {
    render(<RelativeTime date={NOW} data-testid="t" />);
    const t = screen.getByTestId("t");
    expect(t).toHaveTextContent("방금");
    act(() => vi.advanceTimersByTime(45 * S));
    expect(t).toHaveTextContent("1분 전");
    act(() => vi.advanceTimersByTime(3 * M));
    expect(t).toHaveTextContent("4분 전");
    act(() => vi.advanceTimersByTime(2 * H));
    expect(t).toHaveTextContent("2시간 전");
  });

  it("counts seconds down every second (and switches from 1분 후 on time)", () => {
    render(<RelativeTime date={NOW + 70 * S} data-testid="t" />);
    const t = screen.getByTestId("t");
    expect(t).toHaveTextContent("1분 후");
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      act(() => vi.advanceTimersByTime(S));
      seen.push(t.textContent!);
    }
    expect(seen.slice(24, 30)).toEqual(["1분 후", "44초 후", "43초 후", "42초 후", "41초 후", "40초 후"]);
    expect(seen.at(-1)).toBe("30초 후");
  });

  it("server HTML before hydration reads the calendar in `timeZone`, else UTC (the server's zone is not the browser's)", () => {
    const date = Date.parse("2026-11-28T09:30:00+09:00"), now = Date.parse("2026-11-29T08:00:00+09:00");
    expect(renderToString(<RelativeTime date={date} now={now} />)).toContain("1일 전");
    expect(renderToString(<RelativeTime date={date} now={now} timeZone="Asia/Seoul" />)).toContain("어제");
  });

  it("a date that isn't finite renders an empty <time> without a timer", () => {
    render(<RelativeTime date={Infinity} threshold={D} data-testid="t" />);
    const t = screen.getByTestId("t");
    expect(t).toHaveTextContent("");
    expect(t).not.toHaveAttribute("datetime");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("all instances share one timer, which stops when none is mounted", () => {
    const { unmount } = render(
      <>
        <RelativeTime date={ago(10 * S)} />
        <RelativeTime date={ago(5 * M)} />
        <RelativeTime date={ago(3 * D)} />
      </>,
    );
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(10 * M));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a days-old time wakes rarely; live={false} never", () => {
    const { unmount } = render(<RelativeTime date={ago(3 * D)} />);
    act(() => vi.advanceTimersByTime(59 * M));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    render(<RelativeTime date={Date.now() - 10 * S} live={false} data-testid="t" />);
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(5 * M));
    expect(screen.getByTestId("t")).toHaveTextContent("방금");
  });

  it("refreshes when the tab comes back into view", () => {
    render(<RelativeTime date={NOW} data-testid="t" />);
    vi.setSystemTime(NOW + 10 * M); // the clock moved while the tab slept; no timer fired yet
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByTestId("t")).toHaveTextContent("10분 전");
  });

  it("reads the page language; a locale prop wins", () => {
    document.documentElement.lang = "en";
    const { rerender } = render(<RelativeTime date={ago(3 * M)} data-testid="t" />);
    expect(screen.getByTestId("t")).toHaveTextContent("3 minutes ago");
    rerender(<RelativeTime date={ago(3 * M)} locale="ja" data-testid="t" />);
    expect(screen.getByTestId("t")).toHaveTextContent("3 分前");
  });

  it("server HTML depends only on props (absolute UTC date, or relative to `now`); hydration switches to the live text", async () => {
    const date = Date.parse("2026-11-28T23:30:00Z"); // 29일 08:30 in Seoul, 28일 in UTC
    vi.setSystemTime(date + 3 * M);
    const plain = renderToString(<RelativeTime date={date} />);
    expect(plain).toContain("2026. 11. 28.");
    expect(plain).not.toContain("title");
    expect(renderToString(<RelativeTime date={date} now={date + 2 * H} />)).toContain("2시간 전");

    const box = document.createElement("div");
    box.innerHTML = plain;
    document.body.append(box);
    const root = await act(async () => hydrateRoot(box, <RelativeTime date={date} />));
    expect(box.querySelector("time")).toHaveTextContent("3분 전");
    expect(box.querySelector("time")).toHaveAttribute("title");
    act(() => root.unmount());
    box.remove();
  });

  it("past the threshold shows the date; a given title wins; an invalid date renders an empty <time>", () => {
    const { rerender } = render(<RelativeTime date="2025-03-01T00:00:00Z" threshold={30 * D} format={{ year: "numeric", month: "long" }} title="작성일" data-testid="t" />);
    const t = screen.getByTestId("t");
    expect(t).toHaveTextContent("2025년 3월");
    expect(t).toHaveAttribute("title", "작성일");
    rerender(<RelativeTime date="언젠가" data-testid="t" />);
    expect(t).toHaveTextContent("");
    expect(t).not.toHaveAttribute("datetime");
    expect(vi.getTimerCount()).toBe(0);
  });
});
