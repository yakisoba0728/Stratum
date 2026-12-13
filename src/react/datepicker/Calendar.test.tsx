import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { Calendar, type DateRange } from "./Calendar.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const day = (description: RegExp | string) => screen.getByRole("button", { description });
const title = () => document.querySelector(".calendar-title")!.textContent;
const focusedDay = () => (document.activeElement as HTMLElement).dataset.day;

describe("Calendar", () => {
  it("mirrors ← and → in right-to-left text (→ is the day before)", async () => {
    render(<div dir="rtl"><Calendar defaultValue="2026-11-23" /></div>);
    day("2026년 11월 23일 월요일").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedDay()).toBe("2026-11-22");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(focusedDay()).toBe("2026-11-24");
    await userEvent.keyboard("{ArrowDown}");
    expect(focusedDay()).toBe("2026-12-01");
  });

  it("is a grid named by its month, weekday headers in the locale's order", () => {
    render(<Calendar defaultValue="2026-11-23" />);
    const grid = screen.getByRole("grid", { name: "2026년 11월" });
    const heads = within(grid).getAllByRole("columnheader").map((h) => h.textContent);
    expect(heads).toEqual(["일", "월", "화", "수", "목", "금", "토"]);
    expect(day("2026년 11월 23일 월요일").closest("td")).toHaveAttribute("aria-selected", "true");
    expect(within(grid).getAllByRole("row")).toHaveLength(7); // header + six weeks
  });

  it("treats a value, min or max that isn't a YYYY-MM-DD day as unset instead of throwing", () => {
    // A timestamp from an API, a typo: Intl.DateTimeFormat threw a RangeError mid-render and took the tree down.
    const { unmount } = render(<Calendar defaultValue="2026-11-23T10:00:00Z" defaultMonth="2026-11-01" />);
    expect(screen.getByRole("grid", { name: "2026년 11월" })).toBeInTheDocument();
    expect(document.querySelector("[aria-selected=true]")).toBeNull();
    unmount();
    render(<Calendar mode="range" defaultValue={{ start: "nope", end: "2026-11-25" }} min="soon" max="2026-11-30" />);
    expect(screen.getByRole("grid", { name: "2026년 11월" })).toBeInTheDocument(); // the end's month
    expect(day("2026년 11월 2일 월요일")).not.toHaveAttribute("aria-disabled"); // min="soon" sets no limit
    expect(screen.getByRole("button", { name: "다음 달" })).toHaveAttribute("aria-disabled", "true"); // max still holds
  });

  it("falls back to Korean for a malformed locale tag instead of throwing", () => {
    render(<Calendar locale="ko_KR" defaultValue="2026-11-23" />);
    expect(screen.getByRole("grid", { name: "2026년 11월" })).toBeInTheDocument();
    expect(day("2026년 11월 23일 월요일")).toBeInTheDocument();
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

  it("a key that ends where it started (→ at max, Home on the week's first day) doesn't pull focus back on a later render", async () => {
    function Host(props: { value: string; max?: string }) {
      const [n, setN] = useState(0);
      return (
        <>
          <Calendar aria-label="날짜" defaultValue={props.value} max={props.max} weekStartsOn={0} />
          <input aria-label="메모" onChange={() => setN(n + 1)} />
        </>
      );
    }
    for (const [props, key] of [[{ value: "2026-11-30", max: "2026-11-30" }, "{ArrowRight}"], [{ value: "2026-11-01" }, "{Home}"]] as const) {
      const { unmount } = render(<Host {...props} />);
      document.querySelector<HTMLElement>(`[data-day="${props.value}"]`)!.focus();
      await userEvent.keyboard(key);
      expect(focusedDay()).toBe(props.value);
      const memo = screen.getByRole("textbox", { name: "메모" });
      await userEvent.click(memo);
      await userEvent.keyboard("ab"); // each key re-renders the host, the Calendar with it
      expect(memo).toHaveFocus();
      expect(memo).toHaveValue("ab");
      unmount();
    }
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

  it("has a name by default: 날짜 선택, or 기간 선택 for a range; aria-labelledby replaces it", () => {
    render(
      <>
        <Calendar defaultValue="2026-11-23" data-testid="one" />
        <Calendar mode="range" data-testid="range" />
        <h3 id="trip">여행 기간</h3>
        <Calendar mode="range" aria-labelledby="trip" data-testid="by" />
      </>,
    );
    expect(screen.getByRole("group", { name: "날짜 선택" })).toBe(screen.getByTestId("one"));
    expect(screen.getByRole("group", { name: "기간 선택" })).toBe(screen.getByTestId("range"));
    expect(screen.getByTestId("by")).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("group", { name: "여행 기간" })).toBe(screen.getByTestId("by"));
  });
});

describe("Calendar months={2}", () => {
  const titles = () => [...document.querySelectorAll(".calendar-title")].map((t) => t.textContent);
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("two grids, each named by its own month, one tab stop; arrows cross between them without paging", async () => {
    render(<Calendar months={2} defaultValue="2026-11-27" />);
    expect(screen.getByRole("grid", { name: "2026년 11월" })).toBeInTheDocument();
    expect(screen.getByRole("grid", { name: "2026년 12월" })).toBeInTheDocument();
    expect(document.querySelectorAll(".calendar-day[tabindex='0']")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "이전 달" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "다음 달" })).toHaveLength(1);
    const user = userEvent.setup();
    await user.click(day("2026년 11월 27일 금요일"));
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(focusedDay()).toBe("2026-12-01");
    expect(titles()).toEqual(["2026년 11월", "2026년 12월"]); // still the same two months
    await user.keyboard("{ArrowLeft}");
    expect(focusedDay()).toBe("2026-11-30");
    await user.keyboard("{PageDown}{PageDown}"); // Dec 30, then Jan 30: one month past the view pages it once
    expect(focusedDay()).toBe("2027-01-30");
    expect(titles()).toEqual(["2026년 12월", "2027년 1월"]);
    await user.keyboard("{PageUp}");
    expect(titles()).toEqual(["2026년 12월", "2027년 1월"]);
    await user.keyboard("{PageUp}");
    expect(focusedDay()).toBe("2026-11-30");
    expect(titles()).toEqual(["2026년 11월", "2026년 12월"]);
    expect(document.querySelectorAll(".calendar-day[tabindex='0']")).toHaveLength(1);
  });

  it("the arrow buttons page the whole view; min/max disable them at the view's outer edges", async () => {
    render(<Calendar months={2} defaultValue="2026-11-10" min="2026-10-15" max="2027-01-20" />);
    const user = userEvent.setup();
    const prev = screen.getByRole("button", { name: "이전 달" });
    const next = screen.getByRole("button", { name: "다음 달" });
    expect(prev).not.toHaveAttribute("aria-disabled");
    await user.click(next);
    expect(titles()).toEqual(["2026년 12월", "2027년 1월"]);
    expect(document.querySelector(".calendar-day[tabindex='0']")).toHaveAttribute("data-day", "2026-12-10");
    expect(next).toHaveAttribute("aria-disabled", "true");
    await user.click(next);
    expect(titles()).toEqual(["2026년 12월", "2027년 1월"]);
    await user.click(prev);
    await user.click(prev);
    expect(titles()).toEqual(["2026년 10월", "2026년 11월"]);
    expect(document.querySelector(".calendar-day[tabindex='0']")).toHaveAttribute("data-day", "2026-10-15"); // clamped to min
    expect(prev).toHaveAttribute("aria-disabled", "true");
  });

  it("keeps the view inside min/max: a max in the first month shows the month before it instead", () => {
    const { unmount } = render(<Calendar months={2} defaultValue="2026-11-10" max="2026-11-24" />);
    expect(titles()).toEqual(["2026년 10월", "2026년 11월"]);
    expect(screen.getByRole("button", { name: "다음 달" })).toHaveAttribute("aria-disabled", "true");
    unmount();
    render(<Calendar months={3} defaultMonth="2026-10-01" min="2026-11-03" />);
    expect(titles()).toEqual(["2026년 11월", "2026년 12월", "2027년 1월"]);
    expect(screen.getByRole("button", { name: "이전 달" })).toHaveAttribute("aria-disabled", "true");
  });

  it("a range opens on its start's month, so both ends show; the band crosses the months", async () => {
    const change = vi.fn();
    render(<Calendar mode="range" months={2} defaultValue={{ start: "2026-11-28", end: "2026-12-03" }} onValueChange={change} />);
    expect(titles()).toEqual(["2026년 11월", "2026년 12월"]);
    expect(document.querySelectorAll('td[aria-selected="true"]')).toHaveLength(6);
    const user = userEvent.setup();
    await user.click(day("2026년 11월 24일 화요일"));
    await user.hover(day("2026년 12월 2일 수요일"));
    expect(document.querySelectorAll("td[data-preview]")).toHaveLength(9);
    await user.click(day("2026년 12월 2일 수요일"));
    expect(change).toHaveBeenLastCalledWith({ start: "2026-11-24", end: "2026-12-02" });
    expect(titles()).toEqual(["2026년 11월", "2026년 12월"]);
  });

  it("a phone shows one month", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("520"), addEventListener() {}, removeEventListener() {} }));
    render(<Calendar months={2} defaultValue="2026-11-27" />);
    expect(screen.getAllByRole("grid")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /달$/ })).toHaveLength(2);
  });

  it("hydrates on a different day than the server, and on a phone, without a mismatch", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    for (const el of [<Calendar months={2} aria-label="일정" />, <Calendar mode="range" months={2} aria-label="일정" defaultValue={{ start: "2026-11-28", end: "" }} />]) {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 10, 30, 23));
      vi.stubGlobal("window", undefined);
      vi.stubGlobal("document", undefined);
      let html: string;
      try {
        html = renderToString(el);
      } finally {
        vi.unstubAllGlobals();
      }
      vi.setSystemTime(new Date(2026, 11, 1, 1));
      vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
      const box = document.createElement("div");
      box.innerHTML = html;
      document.body.append(box);
      const problems: string[] = [];
      const error = vi.spyOn(console, "error").mockImplementation((...a) => void problems.push(a.map(String).join(" ")));
      const root = await act(async () => hydrateRoot(box, el, { onRecoverableError: (e) => void problems.push(String(e)) }));
      error.mockRestore();
      expect(problems).toEqual([]);
      expect(box.querySelectorAll(".calendar-grid")).toHaveLength(1); // the phone, after hydration
      await act(async () => root.unmount());
      box.remove();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
