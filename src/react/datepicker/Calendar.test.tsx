import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Calendar, type DateRange } from "./Calendar.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const day = (description: RegExp | string) => screen.getByRole("button", { description });
const title = () => document.querySelector(".calendar-title")!.textContent;
const focusedDay = () => (document.activeElement as HTMLElement).dataset.day;

describe("Calendar", () => {
  it("is a grid named by its month, weekday headers in the locale's order", () => {
    render(<Calendar defaultValue="2026-11-23" />);
    const grid = screen.getByRole("grid", { name: "2026년 11월" });
    const heads = within(grid).getAllByRole("columnheader").map((h) => h.textContent);
    expect(heads).toEqual(["일", "월", "화", "수", "목", "금", "토"]);
    expect(day("2026년 11월 23일 월요일").closest("td")).toHaveAttribute("aria-selected", "true");
    expect(within(grid).getAllByRole("row")).toHaveLength(7); // header + six weeks
  });

  it("uses the locale's names and week start, or weekStartsOn", () => {
    const { unmount } = render(<Calendar locale="en-GB" defaultValue="2026-11-23" />);
    expect(screen.getByRole("grid", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("Mon");
    unmount();
    render(<Calendar weekStartsOn={1} defaultValue="2026-11-23" />);
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("월");
  });

  it("has one tab stop and moves it with the keyboard, across months", async () => {
    render(<Calendar defaultValue="2026-11-23" />);
    const cells = screen.getAllByRole("button").filter((b) => b.dataset.day);
    expect(cells.filter((b) => b.tabIndex === 0).map((b) => b.dataset.day)).toEqual(["2026-11-23"]);
    await userEvent.tab(); // previous month button
    await userEvent.tab(); // next month button
    await userEvent.tab();
    expect(focusedDay()).toBe("2026-11-23");
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedDay()).toBe("2026-11-24");
    await userEvent.keyboard("{ArrowDown}");
    expect(focusedDay()).toBe("2026-12-01");
    expect(title()).toBe("2026년 12월");
    await userEvent.keyboard("{ArrowUp}{ArrowLeft}");
    expect(focusedDay()).toBe("2026-11-23");
    await userEvent.keyboard("{Home}");
    expect(focusedDay()).toBe("2026-11-22"); // Sunday
    await userEvent.keyboard("{End}");
    expect(focusedDay()).toBe("2026-11-28");
    await userEvent.keyboard("{PageDown}");
    expect(focusedDay()).toBe("2026-12-28");
    await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
    expect(focusedDay()).toBe("2025-12-28");
    await userEvent.keyboard("{PageUp}");
    expect(focusedDay()).toBe("2025-11-28");
  });

  it("clamps month steps to the end of the month", async () => {
    render(<Calendar defaultValue="2026-01-31" />);
    day(/1월 31일/).focus();
    await userEvent.keyboard("{PageDown}");
    expect(focusedDay()).toBe("2026-02-28");
  });

  it("selects with click, Enter and Space, and reports it", async () => {
    const onValueChange = vi.fn();
    render(<Calendar defaultValue="2026-11-23" onValueChange={onValueChange} />);
    await userEvent.click(day(/11월 5일/));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-05");
    expect(day(/11월 5일/).closest("td")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-06");
    await userEvent.keyboard("{ArrowRight} ");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-07");
  });

  it("is controlled: a value from outside brings its month into view", async () => {
    function Host() {
      const [v, setV] = useState("2026-11-23");
      return (
        <>
          <button onClick={() => setV("2027-03-02")}>내년 3월</button>
          <Calendar value={v} onValueChange={setV} />
        </>
      );
    }
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "내년 3월" }));
    expect(title()).toBe("2027년 3월");
    expect(day(/2027년 3월 2일/).closest("td")).toHaveAttribute("aria-selected", "true");
  });

  it("keeps min, max and disabled days out of reach but focusable", async () => {
    const onValueChange = vi.fn();
    render(<Calendar defaultMonth="2026-11-10" min="2026-11-05" max="2026-12-10" isDateDisabled={(d) => d === "2026-11-12"} onValueChange={onValueChange} />);
    expect(screen.getByRole("button", { name: "이전 달" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByRole("button", { name: "이전 달" }));
    expect(title()).toBe("2026년 11월");
    expect(day(/11월 4일/)).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(day(/11월 4일/));
    await userEvent.click(day(/11월 12일/));
    expect(onValueChange).not.toHaveBeenCalled();
    day(/11월 12일/).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedDay()).toBe("2026-11-13");
    await userEvent.keyboard("{PageUp}");
    expect(focusedDay()).toBe("2026-11-05"); // clamped to min
    const next = screen.getByRole("button", { name: "다음 달" });
    await userEvent.click(next);
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(next).toHaveFocus(); // still focusable at the limit
    await userEvent.click(next);
    expect(title()).toBe("2026년 12월");
  });

  it("marks today", () => {
    render(<Calendar />);
    const now = new Date();
    const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    expect(document.querySelector(`[data-day="${iso}"]`)).toHaveAttribute("aria-current", "date");
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it("picks a range in two steps, in either order", async () => {
    const onValueChange = vi.fn();
    function Host() {
      const [v, setV] = useState<DateRange>({ start: "", end: "" });
      return <Calendar mode="range" defaultMonth="2026-11-01" value={v} onValueChange={(r) => { setV(r); onValueChange(r); }} />;
    }
    render(<Host />);
    expect(screen.getByRole("grid")).toHaveAttribute("aria-multiselectable", "true");
    await userEvent.click(day(/11월 20일/));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-11-20", end: "" });
    await userEvent.hover(day(/11월 24일/));
    expect(day(/11월 22일/).closest("td")).toHaveAttribute("data-preview");
    await userEvent.click(day(/11월 10일/));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-11-10", end: "2026-11-20" });
    const selected = [...document.querySelectorAll('td[aria-selected="true"] [data-day]')].map((b) => (b as HTMLElement).dataset.day);
    expect(selected).toHaveLength(11);
    expect(day(/11월 10일/).closest("td")).toHaveAttribute("data-range", "start");
    expect(day(/11월 15일/).closest("td")).toHaveAttribute("data-range", "middle");
    await userEvent.click(day(/11월 25일/));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-11-25", end: "" });
  });

  it("passes ref, className and native props to its root", () => {
    const ref = createRef<HTMLDivElement>();
    render(<Calendar ref={ref} className="mine" aria-label="일정" data-x="1" />);
    expect(ref.current).toHaveClass("calendar", "mine");
    expect(screen.getByRole("group", { name: "일정" })).toBe(ref.current);
  });
});
