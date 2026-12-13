import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Field } from "../form/index.js";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { TimePicker } from "./TimePicker.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const panel = () => document.querySelector<HTMLElement>(".timepicker-panel")!;
const isOpen = () => panel().matches(":popover-open");
const settle = () => act(() => new Promise((r) => setTimeout(r)));
const focusedTime = () => (document.activeElement as HTMLElement | null)?.dataset.time;

describe("TimePicker", () => {
  it("is a text input labelled by its Field, written in the locale's clock, with a list button", () => {
    render(<Field label="회의 시작"><TimePicker defaultValue="14:30" /></Field>);
    const input = screen.getByRole("textbox", { name: "회의 시작" });
    expect(input).toHaveValue("오후 2:30");
    expect(input).toHaveAttribute("placeholder", "오전 h:mm");
    expect(screen.getByRole("button", { name: "시간 목록 열기" })).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("hourCycle and the locale choose 12 or 24 hours; LocaleProvider gives English text", () => {
    const { rerender } = render(<TimePicker aria-label="알림" defaultValue="09:05" hourCycle={24} />);
    expect(screen.getByRole("textbox")).toHaveValue("09:05");
    rerender(<TimePicker aria-label="알림" defaultValue="09:05" locale="de-DE" />);
    expect(screen.getByRole("textbox")).toHaveValue("09:05");
    rerender(<LocaleProvider locale="en-US"><TimePicker aria-label="Reminder" defaultValue="21:05" /></LocaleProvider>);
    expect((screen.getByRole("textbox") as HTMLInputElement).value.replace(/\s/g, " ")).toBe("9:05 PM");
    expect(screen.getByRole("button", { name: "Show times" })).toBeInTheDocument();
  });

  it("commits typed times as they become times, and tidies the text on blur", async () => {
    const onValueChange = vi.fn();
    render(<TimePicker aria-label="시간" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox");
    await userEvent.type(input, "93");
    expect(onValueChange).toHaveBeenLastCalledWith("09:00"); // "9" already is a time
    await userEvent.type(input, "0");
    expect(onValueChange).toHaveBeenLastCalledWith("09:30");
    await userEvent.tab();
    expect(input).toHaveValue("오전 9:30");
    await userEvent.clear(input);
    expect(onValueChange).toHaveBeenLastCalledWith("");
    await userEvent.type(input, "오후 9:15");
    expect(onValueChange).toHaveBeenLastCalledWith("21:15");
    await userEvent.clear(input);
    await userEvent.type(input, "9:45 pm");
    expect(onValueChange).toHaveBeenLastCalledWith("21:45");
  });

  it("text that isn't an allowed time is an error, shown by its Field after blur", async () => {
    render(<Field label="배송 시간"><TimePicker min="09:00" max="18:00" /></Field>);
    const input = screen.getByRole("textbox", { name: "배송 시간" });
    await userEvent.type(input, "25:00");
    expect((input as HTMLInputElement).validationMessage).toBe("9:30, 오후 2:15처럼 시간을 입력하세요.");
    await userEvent.tab(); // the list button, still in the Field
    await userEvent.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("9:30, 오후 2:15처럼 시간을 입력하세요.");
    await userEvent.clear(input);
    await userEvent.type(input, "20:00");
    expect((input as HTMLInputElement).validationMessage).toBe("선택할 수 없는 시간입니다.");
    await userEvent.clear(input);
    await userEvent.type(input, "1730");
    expect((input as HTMLInputElement).validity.valid).toBe(true);
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks itself invalid after blur without a Field; messages can be replaced", async () => {
    render(<TimePicker aria-label="시간" invalidMessage="시간 형식이 아닙니다" />);
    const input = screen.getByRole("textbox");
    await userEvent.type(input, "점심");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect((input as HTMLInputElement).validationMessage).toBe("시간 형식이 아닙니다");
    await userEvent.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("opens the list on the value, moves with the keyboard, picks, closes and fills the input", async () => {
    const onInput = vi.fn();
    render(<form onInput={onInput}><TimePicker aria-label="시간" name="at" defaultValue="10:00" step={30} /></form>);
    await userEvent.click(screen.getByRole("button", { name: "시간 목록 열기" }));
    await settle();
    expect(isOpen()).toBe(true);
    expect(screen.getByRole("dialog", { name: "시간 선택" })).toBe(panel());
    const list = screen.getByRole("listbox", { name: "시간 선택" });
    expect(list.querySelectorAll("[role=option]")).toHaveLength(48);
    expect(focusedTime()).toBe("10:00");
    expect(screen.getByRole("option", { name: "오전 10:00" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(focusedTime()).toBe("11:00");
    await userEvent.keyboard("{PageDown}");
    expect(focusedTime()).toBe("12:00");
    await userEvent.keyboard("{ArrowUp}");
    expect(focusedTime()).toBe("11:30");
    expect(list.querySelectorAll("[tabindex='0']")).toHaveLength(1);
    await userEvent.keyboard("{Enter}");
    await settle();
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("textbox")).toHaveValue("오전 11:30");
    expect(onInput).toHaveBeenCalled();
    expect(new FormData(document.querySelector("form")!).get("at")).toBe("11:30");
  });

  it("Home/End, typed digits jump, Space picks; min/max bound the list and disabled times are skipped", async () => {
    const onValueChange = vi.fn();
    render(<TimePicker aria-label="시간" min="09:00" max="18:00" step={60} isTimeDisabled={(t) => t === "12:00"} onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox");
    input.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await settle();
    expect(isOpen()).toBe(true);
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.dataset.time)).toEqual(["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);
    expect(screen.getByRole("option", { name: "오후 12:00" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{End}");
    expect(focusedTime()).toBe("18:00");
    await userEvent.keyboard("{Home}");
    expect(focusedTime()).toBe("09:00");
    await userEvent.keyboard("{ArrowDown}1");
    expect(focusedTime()).toBe("09:00"); // "1" → 01:00: the first time from it
    await userEvent.keyboard("4");
    expect(focusedTime()).toBe("14:00"); // "14"
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(focusedTime()).toBe("11:00"); // 12:00 is skipped
    await userEvent.keyboard(" ");
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith("11:00");
    expect(isOpen()).toBe(false);
  });

  it("a click on a time picks it; on the time that already is the value it closes and puts the text back", async () => {
    const onValueChange = vi.fn();
    render(<TimePicker aria-label="시간" defaultValue="08:00" step={60} onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox");
    await userEvent.type(input, "{Backspace}");
    await userEvent.click(screen.getByRole("button", { name: "시간 목록 열기" }));
    await settle();
    await userEvent.click(screen.getByRole("option", { name: "오전 8:00" }));
    await settle();
    expect(isOpen()).toBe(false);
    expect(input).toHaveValue("오전 8:00");
    await userEvent.click(screen.getByRole("button", { name: "시간 목록 열기" }));
    await settle();
    await userEvent.click(screen.getByRole("option", { name: "오후 3:00" }));
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith("15:00");
    expect(input).toHaveValue("오후 3:00");
  });

  it("seconds: the value and the text carry them", async () => {
    const onValueChange = vi.fn();
    render(<TimePicker aria-label="시간" seconds hourCycle={24} onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("placeholder", "HH:mm:ss");
    await userEvent.type(input, "21:30:15");
    expect(onValueChange).toHaveBeenLastCalledWith("21:30:15");
    await userEvent.tab();
    expect(input).toHaveValue("21:30:15");
  });

  it("controlled: follows value, and a refused time goes back to the value's text", async () => {
    function Refusing() {
      const [v, setV] = useState("09:00");
      return (
        <>
          <TimePicker aria-label="시간" value={v} onValueChange={(t) => t < "12:00" && setV(t)} />
          <button type="button" onClick={() => setV("17:45")}>저녁</button>
          <output>{v}</output>
        </>
      );
    }
    render(<Refusing />);
    const input = screen.getByRole("textbox", { name: "시간" });
    await userEvent.click(screen.getByRole("button", { name: "저녁" }));
    expect(input).toHaveValue("오후 5:45");
    await userEvent.clear(input);
    await userEvent.type(input, "10:15");
    expect(screen.getByRole("status")).toHaveTextContent("10:15");
    await userEvent.click(screen.getByRole("button", { name: "시간 목록 열기" }));
    await settle();
    await userEvent.click(screen.getByRole("option", { name: "오후 2:00" }));
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("10:15");
    expect(input).toHaveValue("오전 10:15");
  });

  it("a form reset puts back the first time (uncontrolled and controlled)", async () => {
    const onValueChange = vi.fn();
    function Controlled() {
      const [v, setV] = useState("07:30");
      return <TimePicker aria-label="기상" name="wake" value={v} onValueChange={(t) => { onValueChange(t); setV(t); }} />;
    }
    render(
      <form data-testid="f">
        <TimePicker aria-label="출근" name="work" defaultValue="09:00" />
        <Controlled />
      </form>,
    );
    const [work, wake] = screen.getAllByRole("textbox");
    await userEvent.clear(work!);
    await userEvent.type(work!, "1000");
    await userEvent.clear(wake!);
    await userEvent.type(wake!, "0615");
    const f = screen.getByTestId<HTMLFormElement>("f");
    expect(Object.fromEntries(new FormData(f))).toEqual({ work: "10:00", wake: "06:15" });
    act(() => f.reset());
    await settle();
    expect(work).toHaveValue("오전 9:00");
    expect(wake).toHaveValue("오전 7:30");
    expect(onValueChange).toHaveBeenLastCalledWith("07:30");
    expect(Object.fromEntries(new FormData(f))).toEqual({ work: "09:00", wake: "07:30" });
  });

  it("disabled and readOnly keep the list closed; native props and ref reach the input", async () => {
    const ref = createRef<HTMLInputElement>();
    const { rerender } = render(<TimePicker aria-label="시간" disabled defaultOpen ref={ref} data-testid="t" className="w-full" />);
    expect(ref.current).toBe(screen.getByTestId("t"));
    expect(screen.getByRole("button", { name: "시간 목록 열기" })).toBeDisabled();
    expect(document.querySelector(".timepicker")).toHaveClass("w-full");
    await settle();
    expect(isOpen()).toBe(false);
    rerender(<TimePicker aria-label="시간" readOnly ref={ref} data-testid="t" />);
    fireEvent.keyDown(ref.current!, { key: "ArrowDown", altKey: true });
    await settle();
    expect(isOpen()).toBe(false);
  });

  it("open/onOpenChange control the list", async () => {
    const onOpenChange = vi.fn();
    function Controlled() {
      const [open, setOpen] = useState(false);
      return <TimePicker aria-label="시간" open={open} onOpenChange={(o) => { onOpenChange(o); setOpen(o); }} />;
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole("button", { name: "시간 목록 열기" }));
    await settle();
    expect(isOpen()).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    // Escape and a click outside are the browser's: the panel hides itself.
    await act(() => panel().hidePopover());
    await settle();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});
