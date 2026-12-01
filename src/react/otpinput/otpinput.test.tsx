import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Field } from "../form/index.js";
import { OtpInput, cleanOtp } from "./index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const slots = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".otp-slot")];
const shown = (c: HTMLElement) => slots(c).map((s) => s.textContent).join("");
const active = (c: HTMLElement) => slots(c).flatMap((s, i) => (s.hasAttribute("data-active") ? [i] : []));
const caret = (c: HTMLElement) => slots(c).findIndex((s) => s.querySelector(".otp-caret"));

/** jsdom has no layout: lay the boxes out 44px wide with 8px gaps from x=0. */
const layout = (c: HTMLElement) =>
  slots(c).forEach((s, i) => (s.getBoundingClientRect = () => ({ left: i * 52, right: i * 52 + 44, top: 0, bottom: 52, width: 44, height: 52, x: i * 52, y: 0, toJSON() {} })));

describe("OtpInput", () => {
  it("is one native text input for one-time codes, drawn as boxes", () => {
    const { container } = render(<OtpInput />);
    const input = screen.getByRole("textbox", { name: "인증 코드" });
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("maxlength", "6");
    expect(input).toHaveAttribute("pattern", "[0-9]{6}");
    expect(container.querySelectorAll("input")).toHaveLength(1);
    expect(slots(container)).toHaveLength(6);
    expect(container.querySelector(".otp-slots")).toHaveAttribute("aria-hidden", "true");
  });

  it("types into the boxes, refuses letters, and reports the whole code once", async () => {
    const change = vi.fn(), complete = vi.fn();
    const { container } = render(<OtpInput onValueChange={change} onComplete={complete} />);
    const input = screen.getByRole("textbox");
    const user = userEvent.setup();
    await user.click(input);
    expect(caret(container)).toBe(0);
    await user.keyboard("12a3");
    expect(input).toHaveValue("123");
    expect(shown(container)).toBe("123");
    expect(caret(container)).toBe(3);
    await user.keyboard("456");
    expect(shown(container)).toBe("123456");
    expect(active(container)).toEqual([5]);
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenLastCalledWith("123456");
    expect(change.mock.calls.map((c) => c[0])).toEqual(["1", "12", "123", "1234", "12345", "123456"]);
    // Full: the last box stays active, so another digit replaces it (and completes again).
    await user.keyboard("7");
    expect(input).toHaveValue("123457");
    expect(complete).toHaveBeenLastCalledWith("123457");
  });

  it("Backspace deletes back; ←/→/Home/End move between boxes; typing over a box replaces it", async () => {
    const { container } = render(<OtpInput defaultValue="1234" />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    const user = userEvent.setup();
    act(() => input.focus());
    expect(caret(container)).toBe(4); // focus starts in the first empty box
    await user.keyboard("{Backspace}");
    expect(input).toHaveValue("123");
    expect(caret(container)).toBe(3);
    await user.keyboard("{ArrowLeft}");
    expect(active(container)).toEqual([2]);
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
    await user.keyboard("{ArrowLeft}");
    expect(active(container)).toEqual([1]);
    await user.keyboard("{ArrowRight}");
    expect(active(container)).toEqual([2]);
    await user.keyboard("{Home}");
    expect(active(container)).toEqual([0]);
    await user.keyboard("9");
    expect(input).toHaveValue("923");
    expect(active(container)).toEqual([1]);
    await user.keyboard("{End}");
    expect(caret(container)).toBe(3);
  });

  it("pastes a code with separators or full-width digits; a piece goes in at the caret", async () => {
    const complete = vi.fn();
    const { container } = render(<OtpInput onComplete={complete} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    const user = userEvent.setup();
    await user.click(input);
    await user.paste("123-456");
    expect(input).toHaveValue("123456");
    expect(complete).toHaveBeenCalledWith("123456");
    expect(active(container)).toEqual([5]);
    // A longer text (an SMS) keeps the first code-length digits.
    await user.paste("인증번호 [987 654]");
    expect(input).toHaveValue("987654");
    // A piece: in at the caret.
    await user.keyboard("{Backspace}{Backspace}{Backspace}");
    expect(input).toHaveValue("987");
    await user.paste("１２");
    expect(input).toHaveValue("98712");
    expect(caret(container)).toBe(5);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("IME: composed text is drawn as is, then cleaned when the composition ends", () => {
    const change = vi.fn();
    const { container } = render(<OtpInput onValueChange={change} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    act(() => input.focus());
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: "１２ㄱ" } });
    expect(shown(container)).toBe("１２ㄱ");
    expect(change).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    expect(input).toHaveValue("12");
    expect(change).toHaveBeenLastCalledWith("12");
    expect(caret(container)).toBe(2);
  });

  it("IME over a filled box that leaves nothing valid puts the box back", () => {
    render(<OtpInput defaultValue="123456" />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    act(() => input.focus());
    act(() => input.setSelectionRange(2, 3));
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: "12ㄱ456" } });
    fireEvent.compositionEnd(input);
    expect(input).toHaveValue("123456");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
  });

  it("onComplete runs once per code, even when one insertion arrives as two events before a re-render", () => {
    const complete = vi.fn();
    render(<OtpInput onComplete={complete} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    act(() => input.focus());
    act(() => {
      fireEvent.compositionStart(input);
      fireEvent.change(input, { target: { value: "１２３４５６" } });
      fireEvent.compositionEnd(input);
      fireEvent.change(input, { target: { value: "123456" } });
    });
    expect(input).toHaveValue("123456");
    expect(complete).toHaveBeenCalledTimes(1);
    // Incomplete again, then the same code: it completes again.
    fireEvent.change(input, { target: { value: "12345" } });
    fireEvent.change(input, { target: { value: "123456" } });
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("alphanumeric codes take letters; mask draws dots", async () => {
    const { container } = render(<OtpInput type="alphanumeric" length={4} mask aria-label="복구 코드" />);
    const input = screen.getByRole("textbox", { name: "복구 코드" });
    expect(input).toHaveAttribute("inputmode", "text");
    expect(input).toHaveAttribute("pattern", "[0-9A-Za-z]{4}");
    await userEvent.setup().type(input, "ab-1Ｃ");
    expect(input).toHaveValue("ab1C");
    expect(shown(container)).toBe("••••");
  });

  it("controlled: follows the value it is given", async () => {
    function Demo() {
      const [v, setV] = useState("");
      return (
        <>
          <OtpInput length={4} value={v} onValueChange={setV} />
          <button onClick={() => setV("")}>다시</button>
          <output>{v}</output>
        </>
      );
    }
    render(<Demo />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox"), "4321");
    expect(screen.getByRole("status")).toHaveTextContent("4321");
    await user.click(screen.getByRole("button", { name: "다시" }));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("a value cleared from outside while focused puts the caret back in the first box", async () => {
    function Demo() {
      const [v, setV] = useState("");
      return <OtpInput length={4} value={v} onValueChange={setV} onComplete={() => setTimeout(() => setV(""))} />;
    }
    const { container } = render(<Demo />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox"));
    await user.keyboard("1234");
    await act(() => new Promise((r) => setTimeout(r)));
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(caret(container)).toBe(0);
  });

  it("a click puts the caret in the box under the pointer (never past the first empty one)", async () => {
    const { container } = render(<OtpInput defaultValue="1234" />);
    layout(container);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    const user = userEvent.setup();
    await user.pointer({ keys: "[MouseLeft]", target: input, coords: { clientX: 52 + 20, clientY: 20 } });
    expect(input).toHaveFocus();
    expect(active(container)).toEqual([1]);
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2]);
    await user.pointer({ keys: "[MouseLeft]", target: input, coords: { clientX: 5 * 52 + 20, clientY: 20 } });
    expect(caret(container)).toBe(4);
  });

  it("in a Field: named by the label, described, required and incomplete-invalid; submits under its name", async () => {
    const submit = vi.fn((e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return new FormData(e.currentTarget).get("code"); });
    render(
      <form onSubmit={submit} noValidate>
        <Field label="휴대폰 인증번호" description="문자로 받은 6자리" required>
          <OtpInput name="code" />
        </Field>
        <button>확인</button>
      </form>,
    );
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "휴대폰 인증번호" });
    expect(input).not.toHaveAttribute("aria-label");
    expect(input).toHaveAccessibleDescription("문자로 받은 6자리");
    expect(input).toBeRequired();
    expect(input.validity.valueMissing).toBe(true);
    const user = userEvent.setup();
    act(() => input.focus());
    await user.keyboard("12");
    expect(input.validity.customError).toBe(true);
    expect(input.validationMessage).toBe("6자리를 모두 입력하세요. 4자리가 남았습니다.");
    await user.keyboard("3456");
    expect(input.validity.valid).toBe(true);
    await user.click(screen.getByRole("button", { name: "확인" }));
    expect(submit).toHaveReturnedWith("123456");
  });

  it("disabled and read-only come from the input; invalid marks the boxes", async () => {
    const { container, rerender } = render(<OtpInput defaultValue="12" disabled />);
    expect(screen.getByRole("textbox")).toBeDisabled();
    expect(container.querySelector(".otp")).toHaveAttribute("data-disabled");
    rerender(<OtpInput defaultValue="12" readOnly invalid />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(container.querySelector(".otp")).toHaveAttribute("data-invalid");
    await userEvent.setup().type(input, "34");
    expect(input).toHaveValue("12");
  });

  it("a native form reset puts back defaultValue, and a code typed again completes again", async () => {
    const complete = vi.fn();
    const { container } = render(<form><OtpInput aria-label="코드" length={4} onComplete={complete} /></form>);
    const form = container.querySelector("form")!;
    const input = screen.getByRole("textbox", { name: "코드" });
    await userEvent.type(input, "1234");
    expect(complete).toHaveBeenCalledTimes(1);
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(input).toHaveValue("");
    expect(container.querySelectorAll(".otp-slot[data-filled]")).toHaveLength(0);
    await userEvent.type(input, "1234");
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("a native reset reaches a controlled one through onValueChange", async () => {
    function Controlled() {
      const [code, setCode] = useState("12");
      return <form data-testid="f"><OtpInput aria-label="코드" name="code" length={4} defaultValue="12" value={code} onValueChange={setCode} /></form>;
    }
    render(<Controlled />);
    const input = screen.getByRole("textbox", { name: "코드" });
    await userEvent.type(input, "34", { initialSelectionStart: 2, initialSelectionEnd: 2 });
    expect(input).toHaveValue("1234");
    act(() => screen.getByTestId<HTMLFormElement>("f").reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(input).toHaveValue("12");
  });

  it("cleanOtp keeps ASCII digits (and letters for alphanumeric)", () => {
    expect(cleanOtp("１２３-４５６")).toBe("123456");
    expect(cleanOtp("A1 b2", "alphanumeric")).toBe("A1b2");
    expect(cleanOtp("가1나2")).toBe("12");
  });
});

describe("OtpInput reset and drop", () => {
  it("a native reset brings back the code a controlled field mounted with", async () => {
    const onValueChange = vi.fn();
    function Demo() {
      const [v, setV] = useState("1234");
      return <form data-testid="f"><OtpInput length={4} aria-label="코드" value={v} onValueChange={(n) => { onValueChange(n); setV(n); }} /></form>;
    }
    render(<Demo />);
    const input = screen.getByRole("textbox", { name: "코드" });
    await userEvent.click(input);
    await userEvent.keyboard("{End}{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith("123");
    act(() => (screen.getByTestId("f") as HTMLFormElement).reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(onValueChange).toHaveBeenLastCalledWith("1234");
    expect(input).toHaveValue("1234");
  });

  it("dropped text is cleaned before the length cut, like a paste: 123-456 is the whole code", () => {
    const onComplete = vi.fn();
    const { container } = render(<OtpInput onComplete={onComplete} />);
    layout(container);
    const input = screen.getByRole("textbox");
    const dataTransfer = { getData: () => "123-456" };
    expect(fireEvent.drop(input, { dataTransfer, clientX: 10 })).toBe(false); // the browser's own insert is stopped
    expect(input).toHaveValue("123456");
    expect(onComplete).toHaveBeenCalledWith("123456");
  });

  it("a dropped piece goes in at the box it lands on", () => {
    const { container } = render(<OtpInput defaultValue="12" />);
    layout(container);
    const input = screen.getByRole("textbox");
    fireEvent.drop(input, { dataTransfer: { getData: () => "9-9" }, clientX: 22 }); // over the first box
    expect(input).toHaveValue("9912");
  });
});
