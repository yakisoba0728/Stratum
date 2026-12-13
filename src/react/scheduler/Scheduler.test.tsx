import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { Scheduler, type SchedulerProps } from "./Scheduler.js";
import type { SchedulerEvent } from "./events.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

// Monday 2026-12-14, 10:20.
const NOW = "2026-12-14T10:20";
const EVENTS: SchedulerEvent[] = [
  { id: "standup", title: "스탠드업", start: "2026-12-14T09:00", end: "2026-12-14T09:30", tone: "success" },
  { id: "design", title: "디자인 리뷰", start: "2026-12-14T09:15", end: "2026-12-14T10:30" },
  { id: "trip", title: "부산 출장", start: "2026-12-16", end: "2026-12-18", tone: "warning" },
  { id: "payroll", title: "급여 지급", start: "2026-12-24", allDay: true, tone: "danger" },
];
const cell = (day: string) => document.querySelector<HTMLElement>(`[data-cell][data-day="${day}"]`)!;
const slot = (day: string, k: number) => document.querySelector<HTMLElement>(`.scheduler-time [data-day="${day}"][data-slot="${k}"]`)!;
const title = () => document.querySelector(".scheduler-title")!.textContent;
const settle = () => act(() => new Promise((r) => setTimeout(r)));

/** Keeps the events as an app would: changes come back in. */
function App(props: Partial<SchedulerProps> & { onChange?: (n: SchedulerEvent, p: SchedulerEvent) => void }) {
  const [events, setEvents] = useState(EVENTS);
  return (
    <Scheduler
      now={NOW}
      events={events}
      onEventChange={(next, prev) => {
        props.onChange?.(next, prev);
        setEvents((all) => all.map((e) => (e.id === next.id ? next : e)));
      }}
      {...props}
    />
  );
}

describe("Scheduler", () => {
  it("is a region with a toolbar: today, previous and next, the month's title and the view switch", () => {
    render(<Scheduler events={EVENTS} now={NOW} />);
    const region = screen.getByRole("region", { name: "일정표" });
    expect(region).toHaveClass("scheduler");
    expect(title()).toBe("2026년 12월");
    expect(screen.getByRole("button", { name: "오늘" })).toHaveAttribute("aria-current", "date");
    expect(screen.getByRole("button", { name: "이전 달" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "월" })).toHaveAttribute("aria-pressed", "true");
    for (const v of ["주", "일", "목록"]) expect(screen.getByRole("button", { name: v })).toHaveAttribute("aria-pressed", "false");
    const grid = screen.getByRole("grid", { name: "2026년 12월" });
    // ko-KR weeks start on Sunday (Calendar's rule): six of them, from Nov 29.
    expect(within(grid).getAllByRole("columnheader")[0]).toHaveAccessibleName("일요일");
    expect(within(grid).getAllByRole("gridcell")).toHaveLength(42);
    expect(within(grid).getAllByRole("gridcell")[0]).toHaveAttribute("data-day", "2026-11-29");
    expect(cell("2026-11-29")).toHaveAttribute("data-outside");
    expect(cell("2026-12-14")).toHaveAttribute("aria-current", "date");
    expect(cell("2026-12-14")).toHaveAttribute("tabindex", "0");
    expect(document.querySelectorAll("[data-cell][tabindex='0']")).toHaveLength(1);
  });

  it("month: timed events are a dot and time, multi-day ones one bar across their days; past maxEvents a '+N' popover", async () => {
    const onEventOpen = vi.fn();
    const many = [...EVENTS, ...[1, 2, 3].map((i) => ({ id: `x${i}`, title: `알림 ${i}`, start: `2026-12-14T1${i}:00` }))];
    render(<Scheduler events={many} now={NOW} onEventOpen={onEventOpen} />);
    const standup = screen.getByRole("button", { name: /스탠드업/ });
    expect(standup).toHaveClass("scheduler-event-dot");
    expect(standup).toHaveTextContent("오전 9:00");
    expect(standup).toHaveAttribute("data-tone", "success");
    const trip = screen.getByRole("button", { name: /부산 출장/ });
    expect(trip).toHaveClass("scheduler-event-bar");
    expect(trip.style.getPropertyValue("--span")).toBe("3");
    expect(cell("2026-12-16")).toContainElement(trip);
    // Five on the 14th, three lanes: "+2".
    const more = within(cell("2026-12-14")).getByRole("button", { name: "2026년 12월 14일 월요일 일정 2개 더 보기" });
    expect(more).toHaveTextContent("+2개");
    await userEvent.click(more);
    await settle();
    const panel = document.querySelector<HTMLElement>(".scheduler-more-panel")!;
    expect(panel).toHaveAccessibleName("2026년 12월 14일 월요일");
    expect(within(panel).getAllByRole("button", { name: /알림|스탠드업|디자인/ })).toHaveLength(5);
    await userEvent.click(within(panel).getByRole("button", { name: /알림 3/ }));
    expect(onEventOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "x3" }));
    expect(panel.matches(":popover-open")).toBe(false);
  });

  it("month keyboard: arrows by day and week, Home/End, PageDown by month, Enter and Shift+arrows pick days", async () => {
    const onSelect = vi.fn();
    const onDateChange = vi.fn();
    render(<Scheduler events={EVENTS} now={NOW} onSelect={onSelect} onDateChange={onDateChange} />);
    cell("2026-12-14").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(cell("2026-12-15")).toHaveFocus();
    // Inside the month the period stays: no new date.
    expect(onDateChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}{Home}");
    expect(cell("2026-12-20")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(cell("2026-12-26")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith({ start: "2026-12-26", end: "2026-12-26", allDay: true });
    await userEvent.keyboard("{ArrowLeft}{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}");
    expect(cell("2026-12-23")).toHaveAttribute("aria-selected", "true");
    expect(cell("2026-12-25")).toHaveAttribute("aria-selected", "true");
    expect(cell("2026-12-26")).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith({ start: "2026-12-23", end: "2026-12-25", allDay: true });
    await userEvent.keyboard("{PageDown}");
    expect(title()).toBe("2027년 1월");
    expect(cell("2027-01-23")).toHaveFocus();
    expect(onDateChange).toHaveBeenLastCalledWith("2027-01-23");
    // A click on a day of the next month shown in this one moves the focus there, not the month.
    act(() => cell("2027-02-01").focus());
    expect(title()).toBe("2027년 1월");
    expect(cell("2027-02-01")).toHaveAttribute("tabindex", "0");
    await userEvent.keyboard("{ArrowUp}");
    expect(title()).toBe("2027년 1월");
    expect(cell("2027-01-25")).toHaveAttribute("tabindex", "0");
  });

  it("Tab goes from the focused day to its events, then out of the grid; Enter opens one", async () => {
    const onEventOpen = vi.fn();
    render(<><Scheduler events={EVENTS} now={NOW} onEventOpen={onEventOpen} /><button>after</button></>);
    cell("2026-12-14").focus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: /스탠드업/ })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: /디자인 리뷰/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onEventOpen).toHaveBeenCalledWith(EVENTS[1]);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "after" })).toHaveFocus();
    await settle();
    expect(cell("2026-12-14")).toHaveAttribute("tabindex", "0");
    screen.getByRole("button", { name: /디자인 리뷰/ }).focus();
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    expect(cell("2026-12-14")).toHaveFocus();
    // A bar that started earlier in the week is reached from the days it covers too.
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await userEvent.tab();
    expect(screen.getByRole("button", { name: /부산 출장/ })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(cell("2026-12-17")).toHaveFocus();
  });

  it("Alt+arrows move an event (Alt+Shift its end), it is announced and the focus follows it", async () => {
    const onChange = vi.fn();
    render(<App onChange={onChange} />);
    cell("2026-12-16").focus();
    await userEvent.tab();
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: "trip", start: "2026-12-17", end: "2026-12-19" }), expect.objectContaining({ start: "2026-12-16" }));
    const trip = screen.getByRole("button", { name: /부산 출장/ });
    expect(cell("2026-12-17")).toContainElement(trip);
    expect(trip).toHaveFocus();
    expect(document.querySelector(".scheduler-live")).toHaveTextContent("부산 출장: 12월 17일~19일");
    await userEvent.keyboard("{Alt>}{Shift>}{ArrowLeft}{/Shift}{/Alt}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ start: "2026-12-17", end: "2026-12-18" }), expect.anything());
  });

  it("an event with editable: false, or a scheduler without onEventChange, can't be moved", async () => {
    const onEventChange = vi.fn();
    render(<Scheduler events={[{ ...EVENTS[2]!, editable: false }]} now={NOW} onEventChange={onEventChange} />);
    const trip = screen.getByRole("button", { name: /부산 출장/ });
    expect(trip).not.toHaveAttribute("data-editable");
    trip.focus();
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    expect(onEventChange).not.toHaveBeenCalled();
  });

  it("toolbar: previous, next and today move by the view's period", async () => {
    const onDateChange = vi.fn();
    render(<Scheduler events={EVENTS} now={NOW} onDateChange={onDateChange} />);
    await userEvent.click(screen.getByRole("button", { name: "다음 달" }));
    expect(title()).toBe("2027년 1월");
    expect(screen.getByRole("button", { name: "오늘" })).not.toHaveAttribute("aria-current");
    await userEvent.click(screen.getByRole("button", { name: "주" }));
    expect(title()).toBe("2027년 1월 10일~16일");
    await userEvent.click(screen.getByRole("button", { name: "이전 주" }));
    expect(title()).toBe("2027년 1월 3일~9일");
    await userEvent.click(screen.getByRole("button", { name: "오늘" }));
    expect(title()).toBe("2026년 12월 13일~19일");
    expect(onDateChange).toHaveBeenLastCalledWith("2026-12-14");
    await userEvent.click(screen.getByRole("button", { name: "일" }));
    expect(title()).toBe("2026년 12월 14일 월요일");
    await userEvent.click(screen.getByRole("button", { name: "다음 날" }));
    expect(title()).toBe("2026년 12월 15일 화요일");
  });

  it("week: an all-day row and a time grid; overlapping events side by side; the current time on today", () => {
    render(<Scheduler events={EVENTS} now={NOW} defaultView="week" />);
    const allDay = screen.getByRole("grid", { name: "하루 종일" });
    expect(within(allDay).getAllByRole("gridcell")).toHaveLength(7);
    expect(within(allDay).getByRole("button", { name: /부산 출장/ })).toHaveClass("scheduler-event-bar");
    const time = screen.getByRole("grid", { name: "2026년 12월 13일~19일" });
    expect(within(time).getAllByRole("row")).toHaveLength(49);
    expect(within(time).getAllByRole("rowheader")[18]).toHaveTextContent("오전 9시");
    // 9:00 Monday holds the standup; the review starts at 9:15 in the same cell, beside it.
    const standup = within(slot("2026-12-14", 18)).getByRole("button", { name: /스탠드업/ });
    const review = within(slot("2026-12-14", 18)).getByRole("button", { name: /디자인 리뷰/ });
    expect(standup).toHaveClass("scheduler-event-block");
    expect(review).toHaveTextContent("오전 9:15~10:30");
    expect([standup.style.getPropertyValue("--col"), standup.style.getPropertyValue("--cols")]).toEqual(["0", "2"]);
    expect([review.style.getPropertyValue("--col"), review.style.getPropertyValue("--top"), review.style.getPropertyValue("--len")]).toEqual(["1", "0.25", "1.25"]);
    expect(slot("2026-12-14", 20).querySelector(".scheduler-now")).not.toBeNull();
    expect(document.querySelectorAll(".scheduler-now")).toHaveLength(1);
    expect(slot("2026-12-14", 0)).toHaveAccessibleName("12월 14일 월요일 오전 12:00");
    // The focused slot opens at scrollTime (08:00).
    expect(slot("2026-12-14", 16)).toHaveAttribute("tabindex", "0");
  });

  it("week keyboard: ↑/↓ by slot, ←/→ by day, Shift+↓ and Enter pick a time; Alt+↓ moves an event 15 minutes", async () => {
    const onSelect = vi.fn();
    const onChange = vi.fn();
    render(<App defaultView="week" onSelect={onSelect} onChange={onChange} />);
    slot("2026-12-14", 16).focus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    expect(slot("2026-12-15", 17)).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith({ start: "2026-12-15T08:30", end: "2026-12-15T09:00", allDay: false });
    await userEvent.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    expect(slot("2026-12-15", 18)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith({ start: "2026-12-15T08:30", end: "2026-12-15T10:00", allDay: false });
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.tab();
    expect(screen.getByRole("button", { name: /스탠드업/ })).toHaveFocus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{ArrowDown}{/Alt}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: "standup", start: "2026-12-14T09:30", end: "2026-12-14T10:00" }), expect.anything());
    expect(screen.getByRole("button", { name: /스탠드업/ })).toHaveFocus();
    await userEvent.keyboard("{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ start: "2026-12-14T09:30", end: "2026-12-14T10:15" }), expect.anything());
  });

  it("a click on an empty cell picks it (a month's day, a week's slot)", () => {
    const onSelect = vi.fn();
    const { rerender } = render(<Scheduler events={EVENTS} now={NOW} onSelect={onSelect} />);
    fireEvent.pointerDown(cell("2026-12-21"), { button: 0, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });
    expect(onSelect).toHaveBeenLastCalledWith({ start: "2026-12-21", end: "2026-12-21", allDay: true });
    rerender(<Scheduler events={EVENTS} now={NOW} onSelect={onSelect} view="week" />);
    fireEvent.pointerDown(slot("2026-12-17", 28), { button: 0, pointerId: 2 });
    fireEvent.pointerUp(window, { pointerId: 2 });
    expect(onSelect).toHaveBeenLastCalledWith({ start: "2026-12-17T14:00", end: "2026-12-17T14:30", allDay: false });
  });

  it("list: the period's days with events, all-day first; an empty period says so", async () => {
    render(<Scheduler events={EVENTS} now={NOW} defaultView="list" />);
    const list = screen.getByRole("list", { name: "2026년 12월 13일~19일" });
    const days = within(list).getAllByRole("list");
    expect(days.map((d) => d.getAttribute("aria-labelledby") && document.getElementById(d.getAttribute("aria-labelledby")!)!.textContent)).toEqual([
      "12월 14일 월요일", "12월 16일 수요일", "12월 17일 목요일", "12월 18일 금요일",
    ]);
    expect(within(days[0]!).getAllByRole("button").map((b) => b.textContent)).toEqual(["오전 9:00~9:30스탠드업", "오전 9:15~10:30디자인 리뷰"]);
    expect(within(days[1]!).getByRole("button")).toHaveTextContent("하루 종일부산 출장");
    await userEvent.click(screen.getByRole("button", { name: "이전 주" }));
    expect(screen.getByText("이 기간에는 일정이 없습니다.")).toBeInTheDocument();
  });

  it("English: names, times and the week from the locale; views can be narrowed; renderEvent draws the content", () => {
    render(
      <LocaleProvider locale="en-US">
        <Scheduler events={EVENTS} now={NOW} views={["week", "day"]} defaultView="week" renderEvent={(e, { time }) => <b>{e.title.toUpperCase()} · {time}</b>} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("region", { name: "Schedule" })).toBeInTheDocument();
    expect(title()).toMatch(/^Dec 13\s–\s19, 2026$/);
    expect(screen.queryByRole("button", { name: "Month" })).toBeNull();
    expect(screen.getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Next week" })).toBeInTheDocument();
    expect(screen.getByRole("grid", { name: "All day" })).toBeInTheDocument();
    expect(within(slot("2026-12-14", 18)).getByRole("button", { name: /스탠드업/ })).toHaveTextContent(/^스탠드업 · 9:00\s–\s9:30\sAM$/);
  });

  it("controlled view and date; className, style, ref and attributes reach the root", async () => {
    const ref = createRef<HTMLDivElement>();
    const onViewChange = vi.fn();
    render(<Scheduler events={[]} view="day" date="2027-03-02" onViewChange={onViewChange} className="mine" style={{ maxWidth: 900 }} data-testid="s" ref={ref} />);
    expect(ref.current).toBe(screen.getByTestId("s"));
    expect(ref.current).toHaveClass("scheduler", "mine");
    expect(ref.current).toHaveStyle({ maxWidth: "900px" });
    expect(title()).toBe("2027년 3월 2일 화요일");
    await userEvent.click(screen.getByRole("button", { name: "월" }));
    expect(onViewChange).toHaveBeenCalledWith("month");
    expect(title()).toBe("2027년 3월 2일 화요일");
  });
});
