import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState, type FocusEventHandler, type Ref } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field, Fieldset, FormSection, Input, NumberInput, PasswordInput, SaveBar, SearchInput, Select, Textarea, useFormDirty } from ".";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const plans = [
  { value: "free", label: "무료" },
  { value: "team", label: "팀" },
  { value: "pro", label: "프로", disabled: true },
  { value: "enterprise", label: "엔터프라이즈" },
  { value: "custom", label: "직접 설정" },
];

describe("Field", () => {
  it("wires label, hint, required and error to its control", () => {
    const { rerender } = render(
      <Field label="표시 이름" description="팀원에게 보이는 이름입니다." required>
        <Input defaultValue="지민" />
      </Field>,
    );
    const input = screen.getByRole("textbox", { name: "표시 이름" });
    expect(input).toBeRequired();
    expect(input).toHaveAccessibleDescription("팀원에게 보이는 이름입니다.");
    expect(input).not.toHaveAttribute("aria-invalid");
    rerender(
      <Field label="표시 이름" description="팀원에게 보이는 이름입니다." error="이미 쓰는 이름입니다." required>
        <Input defaultValue="지민" />
      </Field>,
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("이미 쓰는 이름입니다. 팀원에게 보이는 이름입니다.");
    expect(screen.getByRole("alert")).toHaveTextContent("이미 쓰는 이름입니다.");
  });

  it("an invalid submit shows the native message, cancels the bubble and focuses the first bad control", () => {
    render(
      <form data-testid="f">
        <Field label="이메일" required><Input type="email" name="email" /></Field>
        <Field label="연락처" required><Input name="phone" /></Field>
      </form>,
    );
    const form = screen.getByTestId("f") as HTMLFormElement;
    let ev: Event | null = null;
    form.addEventListener("invalid", (e) => (ev = e), true);
    act(() => expect(form.checkValidity()).toBe(false));
    expect(ev!.defaultPrevented).toBe(true);
    expect(screen.getByRole("textbox", { name: "이메일" })).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "이메일" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("textbox", { name: "연락처" })).toHaveAttribute("aria-invalid", "true");
  });

  it("a shown native message clears as soon as the value is fixed", async () => {
    render(<form><Field label="팀 이름" required><Input name="team" /></Field></form>);
    const input = screen.getByRole("textbox", { name: "팀 이름" });
    act(() => void (input as HTMLInputElement).form!.checkValidity());
    expect(input).toHaveAttribute("aria-invalid", "true");
    await userEvent.type(input, "디자인");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("Fieldset and FormSection name their groups", () => {
    render(
      <FormSection title="알림" description="새 소식을 받을 방법입니다.">
        <Fieldset legend="이메일 알림"><Input aria-label="받는 주소" /></Fieldset>
      </FormSection>,
    );
    expect(screen.getByRole("region", { name: "알림" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "이메일 알림" })).toBeInTheDocument();
  });
});

describe("Input family", () => {
  it("Input with adornments keeps the label on the inner input", () => {
    render(<Field label="웹훅 주소"><Input prefix="https://" suffix=".com" defaultValue="hooks.example" /></Field>);
    const input = screen.getByRole("textbox", { name: "웹훅 주소" });
    expect(input).toHaveClass("field-input");
    expect(input.closest(".field-box")).toHaveTextContent("https://");
  });

  it("Textarea counts toward the limit, warns near it and is invalid past it", async () => {
    render(<Field label="소개"><Textarea limit={10} defaultValue="12345678" /></Field>);
    const t = screen.getByRole("textbox", { name: "소개" }) as HTMLTextAreaElement;
    const count = document.querySelector(".field-count")!;
    expect(count).toHaveTextContent("8 / 10");
    expect(count).toHaveAttribute("data-tone", "warning");
    expect(t.validity.valid).toBe(true);
    await userEvent.type(t, "abc");
    expect(count).toHaveTextContent("11 / 10");
    expect(count).toHaveAttribute("data-tone", "danger");
    expect(t.validity.valid).toBe(false);
    expect(t.validationMessage).toContain("1자를 줄이세요");
  });

  it("SearchInput: the clear button and Escape empty it; a second Escape leaves", async () => {
    const onChange = vi.fn();
    render(<SearchInput aria-label="파일 검색" onChange={(e) => onChange(e.target.value)} />);
    const input = screen.getByRole("searchbox", { name: "파일 검색" });
    await userEvent.type(input, "견적");
    expect(input.closest(".field-search")).toHaveAttribute("data-filled");
    await userEvent.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(input).not.toHaveFocus();
    await userEvent.type(input, "계약");
    await userEvent.click(screen.getByRole("button", { name: "검색어 지우기", hidden: true }));
    expect(input).toHaveValue("");
  });

  it("SearchInput shortcut: / outside fields and Ctrl+K focus it", async () => {
    render(<><input aria-label="다른 칸" /><SearchInput aria-label="설정 검색" shortcut /></>);
    const search = screen.getByRole("searchbox", { name: "설정 검색" });
    fireEvent.keyDown(document.body, { key: "/" });
    expect(search).toHaveFocus();
    screen.getByRole("textbox", { name: "다른 칸" }).focus();
    fireEvent.keyDown(screen.getByRole("textbox", { name: "다른 칸" }), { key: "/" });
    expect(search).not.toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "k", ctrlKey: true });
    expect(search).toHaveFocus();
  });

  it("PasswordInput reveals and hides, and warns about Caps Lock", async () => {
    render(<Field label="서명 키"><PasswordInput defaultValue="s3cret-key" /></Field>);
    const input = screen.getByLabelText("서명 키") as HTMLInputElement;
    const toggle = screen.getByRole("button", { name: "비밀번호 보기" });
    expect(input.type).toBe("password");
    input.focus();
    input.setSelectionRange(2, 4);
    await userEvent.click(toggle);
    expect(input.type).toBe("text");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 4]);
    const caps = screen.getByRole("status").closest(".field-reveal")!;
    expect(caps).not.toHaveAttribute("data-open");
    // jsdom's KeyboardEvent ignores init getModifierState; stub it on the instance instead.
    const e = new KeyboardEvent("keydown", { key: "A", bubbles: true });
    Object.defineProperty(e, "getModifierState", { value: (k: string) => k === "CapsLock" });
    act(() => void input.dispatchEvent(e));
    expect(caps).toHaveAttribute("data-open");
    fireEvent.blur(input);
    expect(caps).not.toHaveAttribute("data-open");
  });

  it("NumberInput steps with arrows, clamps, jumps with Home/End and flags out-of-range typing", async () => {
    const onValue = vi.fn();
    render(<Field label="페이지당 항목"><NumberInput name="per" defaultValue={95} min={5} max={100} step={5} onValueChange={onValue} /></Field>);
    const spin = screen.getByRole("spinbutton", { name: "페이지당 항목" }) as HTMLInputElement;
    spin.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(spin).toHaveValue("100");
    expect(onValue).toHaveBeenLastCalledWith(100);
    await userEvent.keyboard("{ArrowUp}");
    expect(spin).toHaveValue("100");
    expect(screen.getByRole("button", { name: "늘리기" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Home}");
    expect(spin).toHaveValue("5");
    await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(spin).toHaveValue("55");
    await userEvent.clear(spin);
    await userEvent.type(spin, "2x00");
    expect(spin).toHaveValue("200");
    expect(spin.validity.valid).toBe(false);
    expect(spin.validationMessage).toBe("5에서 100 사이로 입력하세요.");
  });
});

describe("Select", () => {
  function Plan(props: { onChange?: (v: string) => void; required?: boolean; initial?: string }) {
    const [v, setV] = useState(props.initial ?? "team");
    return (
      <form data-testid="f">
        <Field label="요금제" required={props.required}>
          <Select name="plan" options={plans} value={v} onValueChange={(x) => { setV(x); props.onChange?.(x); }} />
        </Field>
      </form>
    );
  }

  it("is a labelled combobox whose hidden input submits the value", () => {
    render(<Plan />);
    const box = screen.getByRole("combobox", { name: /요금제/ });
    expect(box).toHaveAttribute("aria-haspopup", "listbox");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box).toHaveTextContent("팀");
    expect(new FormData(screen.getByTestId("f") as HTMLFormElement).get("plan")).toBe("team");
  });

  it("keyboard: arrows open and move (skipping disabled), Home/End, Enter chooses, Escape closes", async () => {
    const onChange = vi.fn();
    render(<Plan onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: /요금제/ });
    box.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(box).toHaveAttribute("aria-expanded", "true");
    const active = () => document.getElementById(box.getAttribute("aria-activedescendant") ?? "")?.textContent;
    expect(active()).toBe("팀");
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("엔터프라이즈");
    await userEvent.keyboard("{End}");
    expect(active()).toBe("직접 설정");
    await userEvent.keyboard("{Home}");
    expect(active()).toBe("무료");
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("free");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box).toHaveFocus();
    expect(new FormData(screen.getByTestId("f") as HTMLFormElement).get("plan")).toBe("free");
    await userEvent.keyboard("{ArrowUp}");
    expect(box).toHaveAttribute("aria-expanded", "true");
    act(() => screen.getByRole("listbox", { hidden: true }).hidePopover());
    expect(box).toHaveAttribute("aria-expanded", "false");
  });

  it("typeahead: closed it changes the value; a lone Hangul initial matches the first syllable", () => {
    const onChange = vi.fn();
    render(<Plan onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: /요금제/ });
    fireEvent.keyDown(box, { key: "ㅈ" });
    expect(onChange).toHaveBeenLastCalledWith("custom");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "ㅁ" });
    expect(document.getElementById(box.getAttribute("aria-activedescendant")!)).toHaveTextContent("무료");
  });

  it("clicking an option chooses it; a choice is an input event on the form", async () => {
    const onInput = vi.fn();
    render(<Plan />);
    screen.getByTestId("f").addEventListener("input", () => onInput((screen.getByTestId("f") as HTMLFormElement).elements.namedItem("plan") && new FormData(screen.getByTestId("f") as HTMLFormElement).get("plan")));
    await userEvent.click(screen.getByRole("combobox", { name: /요금제/ }));
    await userEvent.click(screen.getByRole("option", { name: "엔터프라이즈" }));
    expect(screen.getByRole("combobox", { name: /요금제/ })).toHaveTextContent("엔터프라이즈");
    expect(onInput).toHaveBeenLastCalledWith("enterprise");
  });

  it("required with nothing chosen is invalid and focuses the trigger", () => {
    render(<Plan required initial="" />);
    const form = screen.getByTestId("f") as HTMLFormElement;
    act(() => expect(form.checkValidity()).toBe(false));
    expect(screen.getByRole("combobox", { name: /요금제/ })).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("항목을 선택하세요.");
  });
});

describe("SaveBar", () => {
  function Settings({ onSave, guardOn, barRef, fieldRef, onBarFocus }: {
    onSave: (v: Record<string, string>) => Promise<void>; guardOn?: boolean; barRef?: Ref<HTMLDivElement>; fieldRef?: Ref<HTMLDivElement>; onBarFocus?: FocusEventHandler;
  }) {
    const f = useFormDirty({ name: "디자인팀", city: "서울" });
    const [guard, setGuard] = useState(0);
    const [left, setLeft] = useState(false);
    return (
      <form>
        <Field ref={fieldRef} label="팀 이름" required><Input name="name" value={f.values.name} onChange={(e) => f.set("name", e.target.value)} /></Field>
        <Field label="도시"><Input name="city" value={f.values.city} onChange={(e) => f.set("city", e.target.value)} /></Field>
        {guardOn && <button type="button" onClick={() => (f.count ? setGuard((g) => g + 1) : setLeft(true))}>나가기</button>}
        {left && <output>이동함</output>}
        <SaveBar
          ref={barRef}
          onFocus={onBarFocus}
          count={f.count}
          guard={guard}
          onDiscard={() => { f.revert(); setLeft(true); }}
          onRevert={f.revert}
          onSave={async () => { const snap = f.values; await onSave(snap); f.commit(snap); }}
        />
      </form>
    );
  }
  const bar = () => screen.getByRole("region", { name: "저장", hidden: true });

  it("rises when something changed and hides again when it is undone", async () => {
    render(<Settings onSave={async () => {}} />);
    expect(bar()).toHaveAttribute("data-state", "hidden");
    expect(bar()).toHaveAttribute("inert");
    await userEvent.type(screen.getByRole("textbox", { name: "도시" }), "시");
    expect(bar()).toHaveAttribute("data-state", "dirty");
    expect(bar()).toHaveTextContent("저장하지 않은 변경 1건");
    await userEvent.type(screen.getByRole("textbox", { name: "팀 이름" }), "!");
    expect(bar()).toHaveTextContent("변경 2건");
    await userEvent.click(screen.getByRole("button", { name: "되돌리기" }));
    expect(screen.getByRole("textbox", { name: "도시" })).toHaveValue("서울");
    expect(bar()).toHaveAttribute("data-state", "hidden");
  });

  it("Ctrl+S saves: saving → saved → hidden", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let done!: () => void;
    const onSave = vi.fn(() => new Promise<void>((r) => (done = r)));
    render(<Settings onSave={onSave} />);
    fireEvent.change(screen.getByRole("textbox", { name: "도시" }), { target: { value: "부산" } });
    fireEvent.keyDown(document.body, { key: "s", ctrlKey: true });
    await act(async () => {});
    expect(onSave).toHaveBeenCalledWith({ name: "디자인팀", city: "부산" });
    expect(bar()).toHaveAttribute("data-state", "saving");
    await act(async () => done());
    expect(bar()).toHaveAttribute("data-state", "saved");
    await act(async () => void vi.advanceTimersByTime(1500));
    expect(bar()).toHaveAttribute("data-state", "hidden");
    vi.useRealTimers();
  });

  it("an edit while the saved tick shows brings the count back at once", async () => {
    render(<Settings onSave={async () => {}} />);
    fireEvent.change(screen.getByRole("textbox", { name: "도시" }), { target: { value: "부산" } });
    await userEvent.click(screen.getByRole("button", { name: /저장/ }));
    await act(async () => {});
    expect(bar()).toHaveAttribute("data-state", "saved");
    fireEvent.change(screen.getByRole("textbox", { name: "도시" }), { target: { value: "대구" } });
    expect(bar()).toHaveAttribute("data-state", "dirty");
    expect(bar()).toHaveTextContent("저장하지 않은 변경 1건");
  });

  it("Ctrl+S never opens the browser's save dialog, even with nothing to save", () => {
    const onSave = vi.fn();
    render(<Settings onSave={onSave} />);
    expect(fireEvent.keyDown(document.body, { key: "s", ctrlKey: true })).toBe(false);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("an invalid form doesn't save; a failed save keeps the bar in the error tone", async () => {
    const onSave = vi.fn(async () => { throw new Error("503"); });
    render(<Settings onSave={onSave} />);
    fireEvent.change(screen.getByRole("textbox", { name: "팀 이름" }), { target: { value: "" } });
    await userEvent.click(screen.getByRole("button", { name: /저장/ }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "팀 이름" })).toHaveFocus();
    fireEvent.change(screen.getByRole("textbox", { name: "팀 이름" }), { target: { value: "제품팀" } });
    await userEvent.click(screen.getByRole("button", { name: /저장/ }));
    await act(async () => {});
    expect(bar()).toHaveAttribute("data-state", "error");
    expect(bar()).toHaveTextContent("저장하지 못했습니다 (503)");
    expect(screen.getByRole("button", { name: /다시 시도/ })).toBeInTheDocument();
  });

  it("guard: a blocked leave says so and offers 버리고 이동", async () => {
    render(<Settings onSave={async () => {}} guardOn />);
    await userEvent.type(screen.getByRole("textbox", { name: "도시" }), "시");
    await userEvent.click(screen.getByRole("button", { name: "나가기" }));
    expect(bar()).toHaveTextContent("이동하지 않았습니다");
    await userEvent.click(screen.getByRole("button", { name: "버리고 이동" }));
    expect(screen.getByText("이동함")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "도시" })).toHaveValue("서울");
  });

  it("Field and SaveBar take a ref (and SaveBar an onFocus) and keep validating, saving and tracking focus", async () => {
    const barRef = createRef<HTMLDivElement>(), fieldRef = createRef<HTMLDivElement>();
    const onBarFocus = vi.fn();
    let done!: () => void;
    render(<Settings barRef={barRef} fieldRef={fieldRef} onBarFocus={onBarFocus} onSave={() => new Promise<void>((r) => (done = r))} />);
    expect(barRef.current).toBe(bar());
    expect(fieldRef.current).toHaveClass("field");
    const name = screen.getByRole("textbox", { name: "팀 이름" });
    fireEvent.change(name, { target: { value: "" } });
    await userEvent.click(screen.getByRole("button", { name: /저장/ }));
    expect(onBarFocus).toHaveBeenCalled();
    // The Field's listeners are attached: the native message shows under the box and the form isn't submitted.
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: "제품팀" } });
    await userEvent.click(screen.getByRole("button", { name: /저장/ }));
    expect(bar()).toHaveAttribute("data-state", "saving");
    await act(async () => done());
    expect(bar()).toHaveAttribute("data-state", "saved");
  });
});

describe("NumberInput decimal separator", () => {
  it("a fractional step takes a comma as the decimal point; a whole step marks 1,5 invalid instead of reading 15", () => {
    const onValueChange = vi.fn();
    const { unmount } = render(<NumberInput aria-label="할인율" step={0.5} onValueChange={onValueChange} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "1,5" } });
    expect(onValueChange).toHaveBeenLastCalledWith(1.5);
    expect(screen.getByRole("spinbutton")).toHaveValue("1.5");
    unmount();
    render(<NumberInput aria-label="좌석 수" onValueChange={onValueChange} />);
    const seats = screen.getByRole("spinbutton") as HTMLInputElement;
    fireEvent.change(seats, { target: { value: "1,5" } });
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(seats.validity.valid).toBe(false);
    expect(seats.validationMessage).toBe("숫자를 입력하세요.");
  });
});

describe("shortcut hints hydrate", () => {
  const platform = (p: string) => Object.defineProperty(navigator, "platform", { value: p, configurable: true });
  afterEach(() => platform(""));

  it("server HTML says Ctrl; a Mac client hydrates it without a mismatch and then shows ⌘", async () => {
    const ui = <form><SearchInput aria-label="검색" shortcut /><SaveBar count={1} onSave={() => {}} onRevert={() => {}} docked={false} warnOnUnload={false} /></form>;
    platform("Win32");
    const html = renderToString(ui);
    expect(html).toContain("Ctrl K");
    expect(html).toContain("Ctrl S");
    platform("MacIntel");
    const el = document.createElement("div");
    el.innerHTML = html;
    document.body.append(el);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const recoverable = vi.fn();
    const root = await act(async () => hydrateRoot(el, ui, { onRecoverableError: recoverable }));
    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect([...el.querySelectorAll("kbd")].map((k) => k.textContent)).toEqual(["⌘K", "⌘S"]);
    act(() => root.unmount());
    el.remove();
    errors.mockRestore();
  });
});

describe("passthrough on every control", () => {
  it("each control takes a ref, an id and a handler on its native element", async () => {
    const parts = ["input", "textarea", "search", "password", "number", "select", "fieldset", "section"] as const;
    const refs = Object.fromEntries(parts.map((p) => [p, createRef<HTMLElement>()])) as Record<(typeof parts)[number], ReturnType<typeof createRef<HTMLElement>>>;
    const onFocus = vi.fn();
    const props = (p: (typeof parts)[number]) => ({ ref: refs[p] as never, id: `x-${p}`, onFocus: () => onFocus(p) });
    render(
      <FormSection title="결제" {...props("section")}>
        <Fieldset legend="카드" {...props("fieldset")}>
          <Input aria-label="이름" {...props("input")} />
          <Textarea aria-label="메모" {...props("textarea")} />
          <SearchInput aria-label="검색" {...props("search")} />
          <PasswordInput aria-label="비밀번호" {...props("password")} />
          <NumberInput aria-label="좌석" {...props("number")} />
          <Select aria-label="요금제" options={plans} {...props("select")} />
        </Fieldset>
      </FormSection>,
    );
    for (const p of parts) {
      expect(refs[p].current).toHaveAttribute("id", `x-${p}`);
      onFocus.mockClear();
      fireEvent.focus(refs[p].current!);
      expect(onFocus).toHaveBeenCalledWith(p);
    }
    expect(refs.textarea.current).toHaveClass("field-textarea");
  });
});
