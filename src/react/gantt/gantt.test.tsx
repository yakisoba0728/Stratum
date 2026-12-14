import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { calendarRange, startOfWeek, weekStartOf } from "../chart/scale.js";
import { Gantt, type GanttItem } from "./Gantt.js";
import { expandRecurrence } from "./recurrence.js";

// Monday 14 December 2026, UTC. The ko-KR week starts on Sunday the 13th.
const MON = Date.UTC(2026, 11, 14);
const H = 36e5, D = 864e5;
const rows = [{ key: "db", label: "db-primary", description: "PostgreSQL" }, { key: "api", label: "api" }, { key: "web", label: "web" }];
const items: GanttItem[] = [
  { id: "m1", row: "db", start: MON + 2 * H, end: MON + 4 * H, label: "정기 점검", kind: "maintenance" },
  { id: "t1", row: "api", start: MON + 9 * H, end: MON + D + 18 * H, label: "v2.4 배포", progress: 0.6 },
  { id: "t2", row: "api", start: MON + 12 * H, end: MON + 2 * D, label: "부하 시험", tone: "neutral" },
  { id: "ms", row: "web", start: MON + 3 * D + 10 * H, label: "출시" },
  { id: "late", row: "web", start: MON + 2 * D, end: MON + 2 * D + 6 * H, label: "캐시 교체" },
];
const gantt = (props: Partial<Parameters<typeof Gantt>[0]> = {}) =>
  render(<Gantt label="주간 점검 일정" rows={rows} items={items} utc now={MON + 15 * H} date={MON} {...props} />);
const body = () => screen.getByRole("group", { name: "주간 점검 일정" });
const item = (name: RegExp | string) => screen.getByRole("button", { name });

describe("time scale: weeks", () => {
  it("without the runtime's week info (Firefox) it still follows the region, as Calendar does: de-AT on Monday", () => {
    const proto = Intl.Locale.prototype;
    const keys = ["getWeekInfo", "weekInfo"] as const;
    const was = keys.map((k) => [k, Object.getOwnPropertyDescriptor(proto, k)] as const);
    for (const k of keys) Reflect.deleteProperty(proto, k);
    try {
      expect(weekStartOf("de-AT")).toBe(1);
      expect(weekStartOf("en-CA")).toBe(0);
    } finally {
      for (const [k, d] of was) if (d) Object.defineProperty(proto, k, d);
    }
  });

  it("the week starts on the locale's day (a malformed tag's is Korean)", () => {
    expect(weekStartOf("ko-KR")).toBe(0);
    expect(weekStartOf("en-GB")).toBe(1);
    expect(weekStartOf("not a locale!")).toBe(0);
    expect(startOfWeek(MON + 5 * H, { locale: "ko-KR", utc: true })).toBe(MON - D);
    expect(startOfWeek(MON + 5 * H, { weekStartsOn: 1, utc: true })).toBe(MON);
    expect(calendarRange("day", MON + 5 * H, { utc: true })).toEqual({ start: MON, end: MON + D });
    expect(calendarRange("week", MON, { locale: "en-GB", utc: true })).toEqual({ start: MON, end: MON + 7 * D });
  });
});

describe("expandRecurrence", () => {
  const item = { row: "db", label: "백업" };
  it("weekly on the first occurrence's weekday, clipped to the range", () => {
    const out = expandRecurrence({ id: "b", start: Date.UTC(2026, 10, 1, 2), duration: 2 * H, utc: true, item }, { start: MON - D, end: MON + 13 * D });
    expect(out.map((o) => new Date(o.start).toISOString())).toEqual(["2026-12-13T02:00:00.000Z", "2026-12-20T02:00:00.000Z"]);
    expect(out[0]).toMatchObject({ row: "db", label: "백업", id: "b@2026-12-13T02:00:00.000Z", end: Date.UTC(2026, 11, 13, 4) });
  });
  it("weekdays, every other week, every n days, until and count", () => {
    const weekdays = expandRecurrence({ id: "s", start: MON + 9 * H, duration: 30 * 6e4, every: "week", weekdays: [1, 2, 3, 4, 5], utc: true, item }, { start: MON, end: MON + 7 * D });
    expect(weekdays).toHaveLength(5);
    const biweekly = expandRecurrence({ id: "x", start: MON, duration: H, every: { weeks: 2 }, utc: true, item }, { start: MON, end: MON + 35 * D });
    expect(biweekly.map((o) => (o.start - MON) / D)).toEqual([0, 14, 28]);
    const third = expandRecurrence({ id: "d", start: MON, duration: H, every: { days: 3 }, until: MON + 9 * D, utc: true, item }, { start: MON, end: MON + 30 * D });
    expect(third.map((o) => (o.start - MON) / D)).toEqual([0, 3, 6, 9]);
    const counted = expandRecurrence({ id: "c", start: MON, duration: H, every: "day", count: 3, utc: true, item }, { start: MON + D, end: MON + 30 * D });
    expect(counted.map((o) => (o.start - MON) / D)).toEqual([1, 2]);
  });
  it("an occurrence that started before the range but runs into it is kept", () => {
    const out = expandRecurrence({ id: "n", start: MON - D + 22 * H, duration: 4 * H, every: "day", utc: true, item }, { start: MON, end: MON + D });
    expect(out.map((o) => o.start)).toEqual([MON - 2 * H, MON + 22 * H]);
  });
  it("local days keep their time of day across a DST change", () => {
    const prev = process.env.TZ;
    // Node reads TZ when formatting/parsing; this worker runs in the forks pool.
    process.env.TZ = "America/New_York";
    try {
      const first = new Date(2026, 2, 1, 2, 30).getTime(); // Sunday 1 March, 02:30 EST
      const out = expandRecurrence({ id: "z", start: first, duration: H, item }, { start: first, end: new Date(2026, 2, 23).getTime() });
      expect(out.map((o) => new Date(o.start).getHours())).toEqual([2, 3, 2, 2]); // 8 March 02:30 doesn't exist: 03:30
    } finally {
      process.env.TZ = prev;
    }
  });
});

describe("Gantt", () => {
  it("a week from the locale's first day, named, with a hint and the windows read out", () => {
    gantt({ windows: [{ start: MON - D + 2 * H, end: MON - D + 4 * H, label: "DB 정기 점검" }] });
    const g = body();
    expect(g).toHaveAttribute("aria-roledescription", "일정표");
    expect(g).toHaveAccessibleDescription(/화살표 키로 일정 사이를 옮기고.*점검: DB 정기 점검, 12월 13일 02:00–04:00/);
    expect(screen.getByText("2026년 12월 13일~19일")).toBeInTheDocument();
    const cells = [...document.querySelectorAll(".gantt-cell-label")].map((c) => c.textContent);
    expect(cells).toHaveLength(7);
    expect(cells[0]).toBe("12월 13일 (일)");
    expect(cells[1]).toBe("14일 (월)");
    // Rows are groups named by the row; items are buttons with their time, kind and progress.
    expect(within(screen.getByRole("group", { name: "db-primary" })).getByRole("button")).toHaveAccessibleName("정기 점검, 12월 14일 02:00–04:00, 점검");
    expect(item(/^v2.4 배포/)).toHaveAccessibleName("v2.4 배포, 12월 14일 09:00부터 12월 15일 18:00까지, 진행 60%");
    expect(item(/^출시/)).toHaveAccessibleName("출시, 이정표, 12월 17일 10:00");
    // Overlapping items in a row take a lane each.
    expect(item(/^v2.4/).style.getPropertyValue("--lane")).toBe("0");
    expect(item(/^부하/).style.getPropertyValue("--lane")).toBe("1");
    expect(screen.getByRole("group", { name: "api" }).style.getPropertyValue("--gantt-lanes")).toBe("2");
  });

  it("places items in percentages of the span, so RTL and the server need no measuring", () => {
    gantt();
    const m = item(/^정기 점검/);
    // Sunday 00:00 → Monday 02:00 is 26h of 168h.
    expect(parseFloat(m.style.insetInlineStart)).toBeCloseTo((26 / 168) * 100, 3);
    expect(parseFloat(m.style.width)).toBeCloseTo((2 / 168) * 100, 3);
    expect(m).toHaveAttribute("data-kind", "maintenance");
    expect(m).toHaveAttribute("data-tone", "warning");
    expect(m.querySelector(".gantt-icon")).not.toBeNull();
    // The now line and its label.
    expect(document.querySelector<HTMLElement>(".gantt-now")!.style.insetInlineStart).toMatch(/^23\.21/);
    expect(document.querySelector(".gantt-now-label")).toHaveTextContent("지금");
  });

  it("one tab stop; arrows move between items in a row and across rows, Home/End to the ends", async () => {
    const user = userEvent.setup();
    const onActive = vi.fn();
    gantt({ onActiveItemChange: onActive });
    const buttons = screen.getAllByRole("button").filter((b) => b.classList.contains("gantt-item"));
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    act(() => item(/^정기 점검/).focus());
    await user.keyboard("{ArrowDown}");
    expect(item(/^v2.4/)).toHaveFocus();
    expect(onActive).toHaveBeenLastCalledWith(expect.objectContaining({ id: "t1" }));
    await user.keyboard("{ArrowRight}");
    expect(item(/^부하/)).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(item(/^캐시/)).toHaveFocus(); // nearest in time in the next row
    await user.keyboard("{End}");
    expect(item(/^출시/)).toHaveFocus();
    await user.keyboard("{Home}");
    expect(item(/^캐시/)).toHaveFocus();
    await user.keyboard("{Control>}{Home}{/Control}");
    expect(item(/^정기 점검/)).toHaveFocus();
    expect(item(/^정기 점검/).tabIndex).toBe(0);
    expect(item(/^캐시/).tabIndex).toBe(-1);
    // The tooltip follows focus and Escape hides it.
    expect(document.querySelector(".gantt-tooltip")).toHaveTextContent("정기 점검");
    await user.keyboard("{Escape}");
    expect(document.querySelector(".gantt-tooltip")).toBeNull();
  });

  it("Enter and click call onItemClick", async () => {
    const user = userEvent.setup();
    const onItemClick = vi.fn();
    gantt({ onItemClick });
    await user.click(item(/^출시/));
    expect(onItemClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: "ms" }));
    act(() => item(/^v2.4/).focus());
    await user.keyboard("{Enter}");
    expect(onItemClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: "t1" }));
  });

  it("previous / next / today and PageUp/PageDown move by the period; zoom halves and doubles it", async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    gantt({ onRangeChange });
    await user.click(screen.getByRole("button", { name: "다음 기간" }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: new Date(MON + 6 * D), end: new Date(MON + 13 * D) });
    expect(screen.getByText("2026년 12월 20일~26일")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^정기 점검/ })).toBeNull();
    expect(body()).toHaveAttribute("tabindex", "0"); // nothing in the span: the body takes the tab stop
    expect(screen.getByText("이 기간에는 일정이 없습니다")).toBeInTheDocument();
    expect(document.querySelector(".gantt-sr[aria-live]")).toHaveTextContent("표시 기간: 2026년 12월 20일~26일");
    await user.click(screen.getByRole("button", { name: "오늘" }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: new Date(MON - D), end: new Date(MON + 6 * D) });
    act(() => item(/^정기 점검/).focus());
    await user.keyboard("{PageUp}");
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: new Date(MON - 8 * D), end: new Date(MON - D) });
    await user.keyboard("{PageDown}");
    await user.click(screen.getByRole("button", { name: "확대" }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: new Date(MON + 0.75 * D), end: new Date(MON + 4.25 * D) });
    await user.click(screen.getByRole("button", { name: "축소" }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: new Date(MON - D), end: new Date(MON + 6 * D) });
  });

  it("a day view: hour ticks and the date in the title; Ctrl+wheel zooms around the pointer", () => {
    const onRangeChange = vi.fn();
    gantt({ view: "day", onRangeChange });
    expect(screen.getByText("2026년 12월 14일")).toBeInTheDocument();
    expect([...document.querySelectorAll(".gantt-tick")].map((t) => t.textContent)).toEqual(["02:00", "04:00", "06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"]);
    const scale = document.querySelector(".gantt-scale")!;
    scale.getBoundingClientRect = () => ({ left: 0, right: 720, width: 720, top: 0, bottom: 40, height: 40, x: 0, y: 0, toJSON() {} });
    fireEvent.wheel(body(), { ctrlKey: true, deltaY: -277, clientX: 180 });
    const [{ start, end }] = onRangeChange.mock.lastCall!;
    // Halved (1.0025^-277 ≈ 0.5) around 06:00, which stays a quarter of the way in.
    expect((+end - +start) / H).toBeCloseTo(12, 0);
    expect((MON + 6 * H - +start) / (+end - +start)).toBeCloseTo(0.25, 2);
  });

  it("controlled range; maintenance windows on some rows only; clipped bars", () => {
    const { rerender } = gantt({ range: { start: MON + 3 * H, end: MON + D }, windows: [{ start: MON + 20 * H, end: MON + 22 * H, label: "API 점검", rows: ["api"] }] });
    expect(item(/^v2.4/)).toHaveAttribute("data-clip-end");
    expect(item(/^정기 점검/)).toHaveAttribute("data-clip-start");
    expect(within(screen.getByRole("group", { name: "api" })).getByText("API 점검")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "db-primary" }).querySelector(".gantt-window")).toBeNull();
    rerender(<Gantt label="주간 점검 일정" rows={rows} items={items} utc now={null} range={{ start: MON + 3 * D, end: MON + 4 * D }} />);
    expect(screen.getAllByRole("button").filter((b) => b.classList.contains("gantt-item")).map((b) => b.dataset.id)).toEqual(["ms"]);
    expect(document.querySelector(".gantt-now")).toBeNull();
  });

  it("English: words, week start and formats from LocaleProvider; Monday for en-GB", () => {
    render(<LocaleProvider locale="en-US"><Gantt label="Maintenance" rows={rows} items={items} utc now={MON} date={MON} /></LocaleProvider>);
    expect(screen.getByRole("button", { name: "Next period" })).toBeInTheDocument();
    expect(screen.getByText("Dec 13 – 19, 2026")).toBeInTheDocument();
    expect(item(/^정기 점검/)).toHaveAccessibleName("정기 점검, Dec 14, 02:00–04:00, Maintenance");
    document.body.innerHTML = "";
    render(<LocaleProvider locale="en-GB"><Gantt label="Maintenance" rows={rows} items={[]} utc now={MON} date={MON} /></LocaleProvider>);
    expect(screen.getByText("14 – 20 Dec 2026")).toBeInTheDocument();
  });

  it("passes className, style, native attributes and ref to the root", () => {
    const ref = { current: null as HTMLDivElement | null };
    gantt({ className: "mine", style: { marginTop: 3 }, id: "g", ref } as never);
    expect(ref.current).toHaveClass("gantt", "mine");
    expect(ref.current).toHaveAttribute("id", "g");
    expect(ref.current!.style.marginTop).toBe("3px");
  });
});
