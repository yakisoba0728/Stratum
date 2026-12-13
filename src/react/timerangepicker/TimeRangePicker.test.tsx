import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Field } from "../form/index.js";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { TimeRangePicker } from "./TimeRangePicker.js";
import type { TimeRange } from "./ranges.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const panel = () => document.querySelector<HTMLElement>(".timerange-panel")!;
const isOpen = () => panel().matches(":popover-open");
const settle = () => act(() => new Promise((r) => setTimeout(r)));
// Monday 2026-12-14 15:00 UTC.
const NOW = () => new Date(Date.UTC(2026, 11, 14, 15));
const trigger = () => document.querySelector<HTMLButtonElement>(".timerange-trigger")!;
const openPanel = async () => {
  await userEvent.click(trigger());
  await settle();
  expect(isOpen()).toBe(true);
};

describe("TimeRangePicker", () => {
  it("is a group with a trigger showing the range's label, and step and zoom buttons", () => {
    render(<TimeRangePicker />);
    expect(screen.getByRole("group", { name: "시간 범위" })).toHaveClass("timerange");
    expect(trigger()).toHaveTextContent("지난 1시간");
    expect(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    for (const name of ["이전 구간", "다음 구간", "범위 넓히기"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });

  it("speaks English under LocaleProvider; a Field's label names the trigger with the range", () => {
    render(
      <LocaleProvider locale="en-US">
        <Field label="Period"><TimeRangePicker defaultValue={{ from: "now/d", to: "now/d" }} /></Field>
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: "Period Today" })).toBe(trigger());
    expect(screen.getByRole("group", { name: "Period" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Earlier" })).toBeInTheDocument();
  });

  it("a preset applies at once and closes; the panel's quick list is one Tab stop with arrows", async () => {
    const onValueChange = vi.fn();
    render(<TimeRangePicker onValueChange={onValueChange} now={NOW} />);
    await openPanel();
    const dialog = screen.getByRole("dialog", { name: "시간 범위 선택" });
    // Focus starts on the current range's item.
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "지난 1시간" }));
    expect(document.activeElement).toHaveAttribute("aria-current", "true");
    const quick = dialog.querySelector(".timerange-quick")!;
    expect(quick.querySelectorAll(".timerange-option[tabindex='0']")).toHaveLength(1);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toHaveTextContent("지난 24시간");
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toHaveTextContent("이번 주");
    await userEvent.keyboard("{Home}{Enter}");
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "now-5m", to: "now" });
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveTextContent("지난 5분");
  });

  it("From/To take expressions, shorthands and moments; Enter or Apply applies and remembers it as recent", async () => {
    const onValueChange = vi.fn();
    const onRecent = vi.fn();
    render(<TimeRangePicker onValueChange={onValueChange} onRecentRangesChange={onRecent} now={NOW} timeZone="UTC" />);
    await openPanel();
    const from = screen.getByRole("textbox", { name: "시작" });
    const to = screen.getByRole("textbox", { name: "끝" });
    expect(from).toHaveValue("now-1h");
    expect(to).toHaveValue("now");
    await userEvent.clear(from);
    await userEvent.type(from, "15m{Enter}");
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "now-15m", to: "now" });
    expect(onRecent).toHaveBeenLastCalledWith([{ from: "now-15m", to: "now" }]);
    await openPanel();
    const from2 = screen.getByRole("textbox", { name: "시작" });
    const to2 = screen.getByRole("textbox", { name: "끝" });
    await userEvent.clear(from2);
    await userEvent.type(from2, "2026-12-14 09:00");
    await userEvent.clear(to2);
    await userEvent.type(to2, "2026-12-14 12:30");
    await userEvent.click(screen.getByRole("button", { name: "적용" }));
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "2026-12-14T09:00:00Z", to: "2026-12-14T12:30:00Z" });
    expect(onRecent).toHaveBeenLastCalledWith([{ from: "2026-12-14T09:00:00Z", to: "2026-12-14T12:30:00Z" }, { from: "now-15m", to: "now" }]);
    expect(trigger()).toHaveTextContent("UTC");
  });

  it("a backwards or unreadable or out-of-bounds range is an error in the panel and isn't applied", async () => {
    const onValueChange = vi.fn();
    render(<TimeRangePicker onValueChange={onValueChange} now={NOW} min="now-30d" max="now" timeZone="UTC" />);
    await openPanel();
    const from = screen.getByRole("textbox", { name: "시작" });
    const to = screen.getByRole("textbox", { name: "끝" });
    await userEvent.clear(from);
    await userEvent.type(from, "어제");
    await userEvent.click(screen.getByRole("button", { name: "적용" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(from).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(from);
    expect(from).toHaveAccessibleDescription(expect.stringContaining("now-1h, 15m, 2026-12-14 09:00처럼 입력하세요."));
    await userEvent.clear(from);
    await userEvent.type(from, "now-1h");
    await userEvent.clear(to);
    await userEvent.type(to, "now-2h{Enter}");
    expect(to).toHaveAttribute("aria-invalid", "true");
    expect(to).toHaveAccessibleDescription(expect.stringContaining("끝이 시작보다 빠릅니다."));
    await userEvent.clear(to);
    await userEvent.type(to, "now+1d{Enter}");
    expect(to).toHaveAccessibleDescription(expect.stringContaining("고를 수 있는 기간을 벗어났습니다."));
    expect(onValueChange).not.toHaveBeenCalled();
    // Presets outside the bounds are disabled.
    expect(screen.getByRole("button", { name: "지난 1시간" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "오늘" })).toBeDisabled(); // ends tonight, after max ("now")
  });

  it("a field's message waits for a press in the panel to end, so Apply stays under the pointer and is clicked", async () => {
    render(<TimeRangePicker now={NOW} timeZone="UTC" />);
    await openPanel();
    const from = screen.getByRole("textbox", { name: "시작" });
    const apply = screen.getByRole("button", { name: "적용" });
    await userEvent.clear(from);
    await userEvent.type(from, "어제");
    fireEvent.pointerDown(apply);
    act(() => apply.focus()); // the press moves focus: the field is left
    expect(from).not.toHaveAttribute("aria-invalid");
    fireEvent.pointerUp(apply);
    await settle();
    expect(from).toHaveAttribute("aria-invalid", "true");
    // Left without a press (Tab), it shows at once.
    await userEvent.clear(from);
    await userEvent.type(from, "그제");
    await userEvent.tab();
    expect(from).toHaveAttribute("aria-invalid", "true");
  });

  it("◀ stops at min on a whole minute and then turns off, also when now has seconds", async () => {
    const onValueChange = vi.fn();
    const now = () => new Date(Date.UTC(2026, 11, 14, 15, 0, 30, 500));
    render(<TimeRangePicker defaultValue={{ from: "now/d", to: "now" }} onValueChange={onValueChange} now={now} min="now-3d" max="now" timeZone="UTC" />);
    const prev = screen.getByRole("button", { name: "이전 구간" });
    for (let i = 0; i < 10 && !prev.hasAttribute("disabled"); i++) await userEvent.click(prev);
    expect(prev).toBeDisabled();
    // The bound is 15:00:30.5 three days back: the range starts on the next whole minute.
    expect(onValueChange.mock.lastCall![0].from).toBe("2026-12-11T15:01:00Z");
    expect(screen.getByRole("button", { name: "다음 구간" })).toBeEnabled();
  });

  it("the range calendar fills whole days", async () => {
    const onValueChange = vi.fn();
    render(<TimeRangePicker defaultValue={{ from: "2026-12-07T00:00:00Z", to: "2026-12-07T23:59:59Z" }} onValueChange={onValueChange} now={NOW} timeZone="UTC" />);
    await openPanel();
    await userEvent.click(document.querySelector<HTMLElement>('.timerange-panel [data-day="2026-12-08"]')!);
    expect(screen.getByRole("textbox", { name: "시작" })).toHaveValue("2026-12-08 00:00");
    expect(screen.getByRole("textbox", { name: "끝" })).toHaveValue("2026-12-08 23:59:59");
    await userEvent.click(document.querySelector<HTMLElement>('.timerange-panel [data-day="2026-12-10"]')!);
    expect(screen.getByRole("textbox", { name: "끝" })).toHaveValue("2026-12-10 23:59:59");
    await userEvent.click(screen.getByRole("button", { name: "적용" }));
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "2026-12-08T00:00:00Z", to: "2026-12-10T23:59:59Z" });
  });

  it("◀ ▶ move by the range's length as absolute moments, zoom out doubles it, and the change is announced", async () => {
    const onValueChange = vi.fn();
    render(<TimeRangePicker onValueChange={onValueChange} now={NOW} timeZone="UTC" locale="en-US" />);
    await userEvent.click(screen.getByRole("button", { name: "이전 구간" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "2026-12-14T13:00:00Z", to: "2026-12-14T14:00:00Z" });
    expect(document.querySelector(".timerange-live")!.textContent!.replace(/\s/g, " ")).toMatch(/^Dec 14, 2026, 1:00( PM)? – 2:00 PM$/);
    await userEvent.click(screen.getByRole("button", { name: "다음 구간" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "2026-12-14T14:00:00Z", to: "2026-12-14T15:00:00Z" });
    await userEvent.click(screen.getByRole("button", { name: "범위 넓히기" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "2026-12-14T13:00:00Z", to: "2026-12-14T15:00:00Z" });
  });

  it("zoom out keeps a trailing range relative; ▶ stops at max", async () => {
    const onValueChange = vi.fn();
    render(<TimeRangePicker onValueChange={onValueChange} now={NOW} max="now" timeZone="UTC" />);
    expect(screen.getByRole("button", { name: "다음 구간" })).toBeDisabled(); // already ends now
    await userEvent.click(screen.getByRole("button", { name: "범위 넓히기" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "now-2h", to: "now" });
  });

  it("takes an absolute ISO range as a chart's drag-to-zoom reports it", () => {
    function Chart() {
      const [range, setRange] = useState<TimeRange>({ from: "now-6h", to: "now" });
      return (
        <>
          <TimeRangePicker value={range} onValueChange={setRange} timeZone="UTC" locale="en-US" />
          <button type="button" onClick={() => setRange({ from: new Date(Date.UTC(2026, 11, 14, 9)).toISOString(), to: new Date(Date.UTC(2026, 11, 14, 10, 30)).toISOString() })}>zoom</button>
        </>
      );
    }
    render(<Chart />);
    act(() => screen.getByRole("button", { name: "zoom" }).click());
    expect(screen.getByRole("button", { name: /Dec 14, 2026/ }).textContent!.replace(/\s/g, " ")).toMatch(/^Dec 14, 2026, 9:00( AM)? – 10:30 AM \(UTC\)UTC$/);
  });

  it("a value that can't be a range is a constraint error on the group, shown by a Field", async () => {
    render(<Field label="조회 기간"><TimeRangePicker value={{ from: "now", to: "now-1h" }} onValueChange={() => {}} /></Field>);
    const carrier = document.querySelector<HTMLInputElement>(".timerange > .field-validity")!;
    expect(carrier.validationMessage).toBe("끝이 시작보다 빠릅니다.");
  });

  it("name submits both ends; fromName/toName each; a form reset puts back the first range", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <TimeRangePicker name="range" fromName="from" toName="to" onValueChange={onValueChange} now={NOW} />
      </form>,
    );
    const f = screen.getByTestId<HTMLFormElement>("f");
    expect(new FormData(f).getAll("range")).toEqual(["now-1h", "now"]);
    await openPanel();
    await userEvent.click(screen.getByRole("button", { name: "지난 7일" }));
    await settle();
    expect(new FormData(f).getAll("range")).toEqual(["now-7d", "now"]);
    expect(new FormData(f).get("from")).toBe("now-7d");
    expect(new FormData(f).get("to")).toBe("now");
    act(() => f.reset());
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ from: "now-1h", to: "now" });
    expect(trigger()).toHaveTextContent("지난 1시간");
  });

  it("recent ranges come from the app and show above the presets; custom presets and labels", async () => {
    render(
      <TimeRangePicker
        now={NOW}
        recentRanges={[{ from: "now-2d", to: "now-1d" }]}
        presets={[{ label: "근무 시간", range: { from: "now/d+9h", to: "now/d+18h" } }, { from: "now-3h", to: "now" }]}
      />,
    );
    await openPanel();
    const lists = screen.getAllByRole("list");
    expect(within(lists[0]!).getByRole("button")).toHaveTextContent("now-2d ~ now-1d");
    expect(within(lists[1]!).getAllByRole("button").map((b) => b.textContent)).toEqual(["근무 시간", "지난 3시간"]);
    expect(screen.getByText("최근 사용")).toBeInTheDocument();
  });

  it("the time zone switch moves absolute ends to the other zone and reports it", async () => {
    const onTimeZoneChange = vi.fn();
    function Zoned() {
      const [tz, setTz] = useState<"local" | "UTC">("UTC");
      return <TimeRangePicker timeZone={tz} onTimeZoneChange={(z) => { onTimeZoneChange(z); setTz(z); }} timeZoneSwitch defaultValue={{ from: "2026-12-14T09:00:00Z", to: "2026-12-14T10:00:00Z" }} now={NOW} />;
    }
    render(<Zoned />);
    await openPanel();
    expect(screen.getByRole("textbox", { name: "시작" })).toHaveValue("2026-12-14 09:00");
    await userEvent.click(screen.getByRole("button", { name: "로컬" }));
    expect(onTimeZoneChange).toHaveBeenLastCalledWith("local");
    const local = new Date(Date.UTC(2026, 11, 14, 9));
    const hh = String(local.getHours()).padStart(2, "0");
    expect(screen.getByRole("textbox", { name: "시작" })).toHaveValue(`2026-12-${String(local.getDate()).padStart(2, "0")} ${hh}:00`);
  });

  it("disabled keeps everything shut; className, native props and ref reach the group", async () => {
    const ref = createRef<HTMLDivElement>();
    render(<TimeRangePicker disabled ref={ref} className="w-full" data-testid="g" addon={<span>자동 새로 고침</span>} defaultOpen />);
    expect(ref.current).toBe(screen.getByTestId("g"));
    expect(ref.current).toHaveClass("timerange", "w-full");
    for (const b of document.querySelectorAll<HTMLButtonElement>(".timerange-bar > button")) expect(b).toBeDisabled();
    expect(screen.getByText("자동 새로 고침")).toBeInTheDocument();
    await settle();
    expect(isOpen()).toBe(false);
  });

  it("navigation={false} leaves the trigger alone", () => {
    render(<TimeRangePicker navigation={false} />);
    expect(document.querySelectorAll(".timerange-bar > button")).toHaveLength(1);
  });
});
