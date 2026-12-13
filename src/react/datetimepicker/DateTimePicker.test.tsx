import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Field } from "../form/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { DateTimePicker } from "./DateTimePicker.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const settle = () => act(() => new Promise((r) => setTimeout(r)));

describe("DateTimePicker", () => {
  it("is a group of a date and a time input, each named after the Field's label", () => {
    render(<Field label="출발"><DateTimePicker defaultValue="2026-12-24T18:30" /></Field>);
    expect(screen.getByRole("group", { name: "출발" })).toHaveClass("datetimepicker");
    expect(screen.getByRole("textbox", { name: "출발 날짜" })).toHaveValue("2026-12-24");
    expect(screen.getByRole("textbox", { name: "출발 시간" })).toHaveValue("오후 6:30");
    expect(screen.getByRole("button", { name: "달력 열기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "시간 목록 열기" })).toBeInTheDocument();
    // The Field's label points at the date input.
    expect(screen.getByText("출발").closest("label")).toHaveAttribute("for", screen.getByRole("textbox", { name: "출발 날짜" }).id);
  });

  it("reports one value once both halves are filled, and \"\" when one is cleared", async () => {
    const onValueChange = vi.fn();
    render(<DateTimePicker aria-label="알림 예약" onValueChange={onValueChange} />);
    const date = screen.getByRole("textbox", { name: "날짜" });
    const time = screen.getByRole("textbox", { name: "시간" });
    await userEvent.type(date, "2026-12-01");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.type(time, "1415");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-01T14:15");
    await userEvent.clear(time);
    expect(onValueChange).toHaveBeenLastCalledWith("");
    await userEvent.type(time, "9");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-01T09:00");
  });

  it("a half-filled pair is an error, shown by the Field, until the other half comes", async () => {
    render(<Field label="회의"><DateTimePicker /></Field>);
    const date = screen.getByRole("textbox", { name: "회의 날짜" });
    const time = screen.getByRole("textbox", { name: "회의 시간" }) as HTMLInputElement;
    const carrier = document.querySelector<HTMLInputElement>(".datetimepicker > .field-validity")!;
    expect(carrier.validity.valid).toBe(true);
    await userEvent.type(date, "2026-12-02");
    // A missing time is the time input's error; a missing date the group's.
    expect(time.validationMessage).toBe("시간도 입력하세요.");
    await userEvent.clear(date);
    expect(time.validity.valid).toBe(true);
    await userEvent.type(time, "10:00");
    expect(carrier.validationMessage).toBe("날짜도 입력하세요.");
    await userEvent.type(date, "2026-12-02");
    expect(carrier.validity.valid).toBe(true);
    expect(time.validity.valid).toBe(true);
  });

  it("defaultTime fills the time when a day is chosen first", async () => {
    const onValueChange = vi.fn();
    render(<DateTimePicker aria-label="마감" defaultTime="09:00" onValueChange={onValueChange} />);
    await userEvent.type(screen.getByRole("textbox", { name: "날짜" }), "2026-12-03");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-03T09:00");
    expect(screen.getByRole("textbox", { name: "시간" })).toHaveValue("오전 9:00");
  });

  it("min/max bound the days, and on their own days the times", async () => {
    const onValueChange = vi.fn();
    render(<DateTimePicker aria-label="배송" min="2026-12-10T09:00" max="2026-12-12T18:00" step={60} defaultValue="2026-12-11T08:00" onValueChange={onValueChange} />);
    const date = screen.getByRole("textbox", { name: "날짜" });
    const time = screen.getByRole("textbox", { name: "시간" }) as HTMLInputElement;
    expect(time.validity.valid).toBe(true); // 08:00 is fine on the 11th
    await userEvent.clear(date);
    await userEvent.type(date, "2026-12-10");
    // 08:00 is before the first moment on the 10th: the time says so and the value stays.
    expect(time.validationMessage).toBe("선택할 수 없는 시간입니다.");
    expect(onValueChange).not.toHaveBeenCalledWith("2026-12-10T08:00");
    await userEvent.clear(time);
    await userEvent.type(time, "0930");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-10T09:30");
    await userEvent.click(screen.getByRole("button", { name: "시간 목록 열기" }));
    await settle();
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("data-time", "09:00");
  });

  it("controlled: follows value from outside; submits it under name; reset reports the first value once", async () => {
    const onValueChange = vi.fn();
    function Controlled() {
      const [v, setV] = useState("2026-12-24T19:00");
      return (
        <form data-testid="f">
          <DateTimePicker aria-label="저녁 예약" name="at" value={v} onValueChange={(x) => { onValueChange(x); setV(x); }} />
          <button type="button" onClick={() => setV("2026-12-31T23:30")}>연말</button>
        </form>
      );
    }
    render(<Controlled />);
    const f = screen.getByTestId<HTMLFormElement>("f");
    await userEvent.click(screen.getByRole("button", { name: "연말" }));
    expect(screen.getByRole("textbox", { name: "날짜" })).toHaveValue("2026-12-31");
    expect(screen.getByRole("textbox", { name: "시간" })).toHaveValue("오후 11:30");
    expect(new FormData(f).get("at")).toBe("2026-12-31T23:30");
    const time = screen.getByRole("textbox", { name: "시간" });
    await userEvent.clear(time);
    await userEvent.type(time, "2000");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-31T20:00");
    onValueChange.mockClear();
    act(() => f.reset());
    await settle();
    await settle();
    expect(onValueChange.mock.calls).toEqual([["2026-12-24T19:00"]]);
    expect(screen.getByRole("textbox", { name: "날짜" })).toHaveValue("2026-12-24");
    expect(screen.getByRole("textbox", { name: "시간" })).toHaveValue("오후 7:00");
    expect(new FormData(f).get("at")).toBe("2026-12-24T19:00");
  });

  it("uncontrolled reset puts back the default; a parent refusing a value puts the halves back", async () => {
    function Refusing() {
      const [v, setV] = useState("2026-12-05T10:00");
      return <DateTimePicker aria-label="수업" value={v} onValueChange={(x) => x.endsWith(":00") && setV(x)} />;
    }
    render(
      <>
        <form data-testid="f"><DateTimePicker aria-label="점검" name="maint" defaultValue="2026-12-20T02:00" hourCycle={24} /></form>
        <Refusing />
      </>,
    );
    const f = screen.getByTestId<HTMLFormElement>("f");
    const [, maintTime, , classTime] = screen.getAllByRole("textbox");
    await userEvent.clear(maintTime!);
    await userEvent.type(maintTime!, "0300");
    expect(new FormData(f).get("maint")).toBe("2026-12-20T03:00");
    act(() => f.reset());
    await settle();
    expect(maintTime).toHaveValue("02:00");
    expect(new FormData(f).get("maint")).toBe("2026-12-20T02:00");

    // A refused time (pasted whole: typed, each step would be offered on its own) puts the time back.
    (classTime as HTMLInputElement).select();
    await userEvent.paste("10:45");
    expect(classTime).toHaveValue("오전 10:00");
  });

  it("passes className, native props and ref to the group; disabled reaches both halves", () => {
    const ref = createRef<HTMLDivElement>();
    render(<DateTimePicker aria-label="일정" ref={ref} className="w-full" data-testid="g" disabled />);
    expect(ref.current).toBe(screen.getByTestId("g"));
    expect(ref.current).toHaveClass("datetimepicker", "w-full");
    for (const t of screen.getAllByRole("textbox")) expect(t).toBeDisabled();
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
  });
});
