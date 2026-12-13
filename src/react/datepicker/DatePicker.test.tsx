import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Field } from "../form/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { DatePicker, DateRangePicker } from "./DatePicker.js";
import type { DateRange } from "./Calendar.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const panel = () => document.querySelector<HTMLElement>(".datepicker-panel")!;
const isOpen = () => panel().matches(":popover-open");
// The shim fires toggle synchronously but React state follows in a task.
const settle = () => act(() => new Promise((r) => setTimeout(r)));

describe("DatePicker", () => {
  it("shows a value that isn't a day as text with the format error, and its calendar still opens", async () => {
    render(<DatePicker aria-label="Due" defaultValue="23/11/2026" />);
    const input = screen.getByRole("textbox", { name: "Due" });
    expect(input).toHaveValue("23/11/2026");
    expect((input as HTMLInputElement).validationMessage).toBe("YYYY-MM-DD 형식의 날짜를 입력하세요.");
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    expect(screen.getByRole("grid")).toBeInTheDocument();
  });

  it("is a text input labelled by its Field, with a calendar button", () => {
    render(<Field label="결제 마감일"><DatePicker defaultValue="2026-11-23" /></Field>);
    const input = screen.getByRole("textbox", { name: "결제 마감일" });
    expect(input).toHaveValue("2026-11-23");
    expect(screen.getByRole("button", { name: "달력 열기" })).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("commits typed days and reports them", async () => {
    const onValueChange = vi.fn();
    render(<DatePicker aria-label="날짜" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox", { name: "날짜" });
    await userEvent.type(input, "2026-12-0");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.type(input, "5");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-05");
    await userEvent.clear(input);
    expect(onValueChange).toHaveBeenLastCalledWith("");
  });

  it("shows an error for text that isn't an allowed day, through its Field", async () => {
    render(<Field label="출발일"><DatePicker min="2026-11-23" /></Field>);
    const input = screen.getByRole("textbox", { name: "출발일" });
    await userEvent.type(input, "2026-02-30");
    expect((input as HTMLInputElement).validationMessage).toBe("YYYY-MM-DD 형식의 날짜를 입력하세요.");
    await userEvent.tab(); // to the calendar button, still in the Field
    expect(input).not.toHaveAttribute("aria-invalid");
    await userEvent.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("YYYY-MM-DD 형식의 날짜를 입력하세요.");
    await userEvent.clear(input);
    expect(input).not.toHaveAttribute("aria-invalid"); // cleared, so the shown error goes
    await userEvent.type(input, "2026-11-01");
    input.blur();
    expect(await screen.findByRole("alert")).toHaveTextContent("선택할 수 없는 날짜입니다.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    await userEvent.clear(input);
    await userEvent.type(input, "2026-11-30");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect((input as HTMLInputElement).validity.valid).toBe(true);
  });

  it("marks itself invalid after blur without a Field", async () => {
    render(<DatePicker aria-label="날짜" />);
    const input = screen.getByRole("textbox");
    await userEvent.type(input, "내일");
    expect(input).not.toHaveAttribute("aria-invalid");
    await userEvent.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("opens the calendar on the value's day, picks, closes and fills the input", async () => {
    const onInput = vi.fn();
    render(<form onInput={onInput}><DatePicker aria-label="날짜" name="when" defaultValue="2026-11-23" /></form>);
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    expect(isOpen()).toBe(true);
    expect(screen.getByRole("dialog", { name: "날짜 선택" })).toBe(panel());
    expect(document.activeElement).toHaveAttribute("data-day", "2026-11-23");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("textbox")).toHaveValue("2026-11-24");
    expect(onInput).toHaveBeenCalled();
  });

  it("eight digits typed without hyphens (a phone's number pad) become the day, hyphens put in", async () => {
    const onValueChange = vi.fn();
    render(<form data-testid="f"><DatePicker aria-label="날짜" name="when" onValueChange={onValueChange} /></form>);
    const input = screen.getByRole("textbox", { name: "날짜" });
    expect(input).toHaveAttribute("inputmode", "numeric");
    await userEvent.type(input, "2026112");
    expect(input).toHaveValue("2026112");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.type(input, "3");
    expect(input).toHaveValue("2026-11-23");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-23");
    expect(new FormData(screen.getByTestId<HTMLFormElement>("f")).get("when")).toBe("2026-11-23");
    // Not a real day: formatted all the same, and refused.
    await userEvent.clear(input);
    await userEvent.type(input, "20261332");
    expect(input).toHaveValue("2026-13-32");
    expect((input as HTMLInputElement).validity.valid).toBe(false);
  });

  it("picking the day that already is the value closes the panel and puts back the text being edited", async () => {
    const onValueChange = vi.fn();
    render(<DatePicker aria-label="날짜" defaultValue="2026-11-23" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox");
    // Enter on the day it opens on.
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    expect(document.activeElement).toHaveAttribute("data-day", "2026-11-23");
    await userEvent.keyboard("{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    // A click on it, with the text half-edited ("2026-11-2": the value stays).
    await userEvent.type(input, "{Backspace}");
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    expect(isOpen()).toBe(true);
    await userEvent.click(document.querySelector<HTMLElement>('[data-day="2026-11-23"]')!);
    await settle();
    expect(isOpen()).toBe(false);
    expect(input).toHaveValue("2026-11-23");
    expect(input).toHaveProperty("validity.valid", true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("a native form reset puts back the day it mounted with; a controlled one hears it through onValueChange", async () => {
    function Controlled() {
      const [v, setV] = useState("2026-01-02");
      return <DatePicker aria-label="마감" name="due" value={v} onValueChange={setV} />;
    }
    render(<form data-testid="f"><DatePicker aria-label="날짜" name="when" defaultValue="2026-11-23" /><Controlled /></form>);
    const form = screen.getByTestId<HTMLFormElement>("f");
    const when = screen.getByRole("textbox", { name: "날짜" });
    const due = screen.getByRole("textbox", { name: "마감" });
    await userEvent.clear(when);
    await userEvent.type(when, "2026-12-25");
    await userEvent.clear(due);
    await userEvent.type(due, "2026-0"); // half-typed: an error, shown once it is left, that goes with the reset
    await userEvent.click(when);
    expect(new FormData(form).get("when")).toBe("2026-12-25");
    expect(due).toHaveAttribute("aria-invalid", "true");
    act(() => form.reset());
    await settle();
    expect(new FormData(form).get("when")).toBe("2026-11-23");
    expect(new FormData(form).get("due")).toBe("2026-01-02");
    expect(due).not.toHaveAttribute("aria-invalid");
    expect(due).toHaveProperty("validity.valid", true);
  });

  it("opens with Alt+ArrowDown and starts a fresh month after browsing away", async () => {
    render(<DatePicker aria-label="날짜" defaultValue="2026-11-23" />);
    screen.getByRole("textbox").focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(true);
    await userEvent.keyboard("{PageDown}{PageDown}");
    expect(document.querySelector(".calendar-title")).toHaveTextContent("2027년 1월");
    await act(() => panel().hidePopover());
    await settle();
    // Nothing changes while it is closed (or still fading out); the next open starts on the value.
    expect(document.querySelector(".calendar-title")).toHaveTextContent("2027년 1월");
    screen.getByRole("textbox").focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(true);
    expect(document.querySelector(".calendar-title")).toHaveTextContent("2026년 11월");
  });

  it("is controlled and merges its ref", async () => {
    const ref = createRef<HTMLInputElement>();
    function Host() {
      const [v, setV] = useState("2026-01-05");
      return <><button onClick={() => setV("2026-07-07")}>바꾸기</button><DatePicker ref={ref} aria-label="날짜" value={v} onValueChange={setV} /></>;
    }
    render(<Host />);
    expect(ref.current).toBe(screen.getByRole("textbox"));
    await userEvent.click(screen.getByRole("button", { name: "바꾸기" }));
    expect(ref.current).toHaveValue("2026-07-07");
  });

  it("a day the controlled parent refuses goes back to the value, typed or picked, so it isn't submitted", async () => {
    const onValueChange = vi.fn();
    // Takes clearing, refuses every day but the 23rd.
    function Host() {
      const [v, setV] = useState("2026-11-23");
      return <form><DatePicker aria-label="날짜" name="when" value={v} onValueChange={(d) => (onValueChange(d), !d && setV(d))} /></form>;
    }
    const { container } = render(<Host />);
    const input = screen.getByRole("textbox") as HTMLInputElement;
    await userEvent.clear(input);
    await userEvent.type(input, "2026-12-05");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-05");
    expect(input).toHaveValue("");
    expect(new FormData(container.querySelector("form")!).get("when")).toBe("");
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    await userEvent.keyboard("{Enter}");
    await settle();
    expect(onValueChange.mock.lastCall![0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(input).toHaveValue("");
  });

  it("readOnly: Alt+ArrowDown doesn't open the calendar either", async () => {
    render(<DatePicker aria-label="날짜" defaultValue="2026-11-23" readOnly />);
    screen.getByRole("textbox").focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("button", { name: "달력 열기" })).toBeDisabled();
  });

  it("passes prevLabel and nextLabel to the calendar", async () => {
    render(<DatePicker aria-label="Date" defaultValue="2026-11-23" locale="en-US" prevLabel="Previous month" nextLabel="Next month" />);
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    expect(screen.getByRole("button", { name: "Previous month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next month" })).toBeInTheDocument();
  });
});

describe("DateRangePicker", () => {
  it("names both inputs after the Field and its own label", () => {
    render(<Field label="휴가"><DateRangePicker /></Field>);
    expect(screen.getByRole("textbox", { name: "휴가 시작 날짜" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "휴가 끝 날짜" })).toBeInTheDocument();
  });

  it("commits typed ends in order and flags an end before the start", async () => {
    const onValueChange = vi.fn();
    render(<Field label="휴가"><DateRangePicker onValueChange={onValueChange} /></Field>);
    const [start, end] = screen.getAllByRole("textbox") as HTMLInputElement[];
    await userEvent.type(start!, "2026-12-20");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-20", end: "" });
    await userEvent.type(end!, "2026-12-10");
    expect(end!.validationMessage).toBe("끝 날짜가 시작 날짜보다 빠릅니다.");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await userEvent.tab();
    expect(end).toHaveAttribute("aria-invalid", "true");
    expect(start).not.toHaveAttribute("aria-invalid");
    await userEvent.clear(end!);
    await userEvent.type(end!, "2026-12-24");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-20", end: "2026-12-24" });
  });

  it("a Field error about the whole range marks both inputs; one about an input marks only it", async () => {
    const { rerender } = render(<Field label="휴가" error="다른 일정과 겹칩니다."><DateRangePicker defaultValue={{ start: "2026-12-20", end: "2026-12-24" }} /></Field>);
    const [start, end] = screen.getAllByRole("textbox");
    expect(start).toHaveAttribute("aria-invalid", "true");
    expect(end).toHaveAttribute("aria-invalid", "true");
    rerender(<Field label="휴가"><DateRangePicker defaultValue={{ start: "2026-12-20", end: "2026-12-24" }} /></Field>);
    expect(start).not.toHaveAttribute("aria-invalid");
    await userEvent.clear(end!);
    await userEvent.type(end!, "2026-12-10");
    await userEvent.tab();
    await userEvent.tab();
    expect(end).toHaveAttribute("aria-invalid", "true");
    expect(start).not.toHaveAttribute("aria-invalid");
  });

  it("readOnly: Alt+ArrowDown doesn't open; a refused range goes back to the value", async () => {
    const { rerender } = render(<DateRangePicker defaultValue={{ start: "2026-12-20", end: "" }} readOnly />);
    screen.getAllByRole("textbox")[0]!.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(false);
    const onValueChange = vi.fn();
    rerender(<DateRangePicker key="controlled" value={{ start: "2026-12-20", end: "" }} onValueChange={onValueChange} />);
    const end = screen.getAllByRole("textbox")[1]!;
    await userEvent.type(end, "2026-12-24");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-20", end: "2026-12-24" });
    expect(end).toHaveValue("");
  });

  it("a native form reset puts back the range it mounted with", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <DateRangePicker startName="s" endName="e" defaultValue={{ start: "2026-11-01", end: "2026-11-05" }} onValueChange={onValueChange} />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>("f");
    const [start, end] = screen.getAllByRole("textbox");
    await userEvent.clear(start!);
    await userEvent.type(start!, "2026-11-03");
    await userEvent.clear(end!);
    await userEvent.type(end!, "20261110");
    expect(end).toHaveValue("2026-11-10");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-11-03", end: "2026-11-10" });
    act(() => form.reset());
    await settle();
    expect(new FormData(form).get("s")).toBe("2026-11-01");
    expect(new FormData(form).get("e")).toBe("2026-11-05");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-11-01", end: "2026-11-05" });
  });

  it("picks both ends in the calendar, then closes", async () => {
    function Host() {
      const [v, setV] = useState<DateRange>({ start: "", end: "" });
      return <DateRangePicker value={v} onValueChange={setV} startName="from" endName="to" />;
    }
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    // The day, not the button: a step into the next month re-renders the grid and reuses this button for another day.
    const first = (document.activeElement as HTMLElement).dataset.day;
    await userEvent.keyboard("{Enter}");
    await settle();
    expect(isOpen()).toBe(true);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    const [start, end] = screen.getAllByRole("textbox") as HTMLInputElement[];
    expect(start!.value).toBe(first);
    expect(end!.value > start!.value).toBe(true);
    expect(start).toHaveAttribute("name", "from");
  });

  it("presets: a list beside the calendar picks a whole range and closes; one out of bounds is disabled", async () => {
    const onValueChange = vi.fn();
    render(
      <DateRangePicker
        aria-label="기간"
        min="2026-11-01"
        months={2}
        onValueChange={onValueChange}
        presets={[
          { label: "이번 주", range: { start: "2026-11-22", end: "2026-11-28" } },
          { label: "지난달", range: { start: "2026-10-01", end: "2026-10-31" } },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "달력 열기" }));
    await settle();
    const list = screen.getByRole("list", { name: "빠른 선택" });
    expect(within(list).getByRole("button", { name: "지난달" })).toBeDisabled();
    expect(screen.getAllByRole("grid")).toHaveLength(2);
    await userEvent.click(within(list).getByRole("button", { name: "이번 주" }));
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-11-22", end: "2026-11-28" });
    expect(isOpen()).toBe(false);
    const [start, end] = screen.getAllByRole("textbox");
    expect(start).toHaveValue("2026-11-22");
    expect(end).toHaveValue("2026-11-28");
  });
});

describe("DatePicker open state", () => {
  const button = () => screen.getByRole("button", { name: "달력 열기" });

  it("uncontrolled: the button, a pick, Alt+ArrowDown and a dismiss each report once", async () => {
    const onOpenChange = vi.fn();
    render(<DatePicker aria-label="날짜" defaultValue="2026-11-23" onOpenChange={onOpenChange} />);
    await userEvent.click(button());
    await settle();
    expect(isOpen()).toBe(true);
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    screen.getByRole("textbox").focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(true);
    // Escape and a click outside are the browser's: the panel hides itself.
    await act(() => panel().hidePopover());
    await settle();
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false]]);
  });

  it("controlled: a parent that refuses keeps it closed; one that forces it keeps it open", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<DatePicker aria-label="날짜" defaultValue="2026-11-23" open={false} onOpenChange={onOpenChange} />);
    await userEvent.click(button());
    await settle();
    expect(isOpen()).toBe(false);
    screen.getByRole("textbox").focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [true]]);
    onOpenChange.mockClear();
    rerender(<DatePicker aria-label="날짜" defaultValue="2026-11-23" open onOpenChange={onOpenChange} />);
    await settle();
    expect(isOpen()).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
    await userEvent.click(document.querySelector<HTMLElement>('[data-day="2026-11-24"]')!);
    await settle();
    expect(screen.getByRole("textbox")).toHaveValue("2026-11-24");
    expect(isOpen()).toBe(true);
    await act(() => panel().hidePopover());
    await settle();
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it("a parent's open: shown, focus in the calendar; a pick closes it through the parent", async () => {
    const onOpenChange = vi.fn();
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>마감일 고르기</button>
          <DatePicker aria-label="날짜" defaultValue="2026-11-23" open={open} onOpenChange={(o) => { onOpenChange(o); setOpen(o); }} />
        </>
      );
    }
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "마감일 고르기" }));
    await settle();
    expect(isOpen()).toBe(true);
    expect(button()).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toHaveAttribute("data-day", "2026-11-23");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it("defaultOpen opens on mount without reporting it", async () => {
    const onOpenChange = vi.fn();
    render(<DatePicker aria-label="날짜" defaultValue="2026-11-23" defaultOpen onOpenChange={onOpenChange} />);
    await settle();
    expect(isOpen()).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("disabled or readOnly: `open` doesn't show it", async () => {
    const { rerender } = render(<DatePicker aria-label="날짜" open disabled />);
    await settle();
    expect(isOpen()).toBe(false);
    rerender(<DatePicker aria-label="날짜" open readOnly />);
    await settle();
    expect(isOpen()).toBe(false);
    rerender(<DateRangePicker aria-label="기간" open disabled />);
    await settle();
    expect(isOpen()).toBe(false);
    rerender(<DatePicker aria-label="날짜" open />);
    await settle();
    expect(isOpen()).toBe(true);
  });

  it("DateRangePicker: stays open after the start without a report; the end closes it once", async () => {
    const onOpenChange = vi.fn();
    render(<DateRangePicker onOpenChange={onOpenChange} />);
    await userEvent.click(button());
    await settle();
    await userEvent.keyboard("{Enter}");
    await settle();
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("DateRangePicker: controlled refusal keeps it closed", async () => {
    const onOpenChange = vi.fn();
    render(<DateRangePicker open={false} onOpenChange={onOpenChange} />);
    await userEvent.click(button());
    await settle();
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });
});

