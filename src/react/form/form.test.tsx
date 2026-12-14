import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState, type FocusEventHandler, type Ref } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field, Fieldset, FormSection, Input, NumberInput, PasswordInput, SaveBar, SearchInput, Select, Textarea, useFormDirty } from ".";
import { LocaleProvider } from "../locale/index.js";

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

  it("SearchInput is named 검색 on its own, and by its label, Field or aria-* otherwise", () => {
    const { unmount } = render(<SearchInput placeholder="파일 이름" />);
    expect(screen.getByRole("searchbox", { name: "검색" })).toBeInTheDocument();
    unmount();
    render(
      <>
        <Field label="팀원 찾기"><SearchInput data-testid="field" /></Field>
        <label htmlFor="q">일정 검색</label><SearchInput id="q" data-testid="for" />
        <label>메모 검색 <SearchInput data-testid="wrap" /></label>
        <span id="lb">결제 검색</span><SearchInput aria-labelledby="lb" data-testid="lb" />
        <SearchInput aria-label="알림 검색" data-testid="own" />
      </>,
    );
    for (const id of ["field", "for", "wrap", "lb"]) expect(screen.getByTestId(id)).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("searchbox", { name: "팀원 찾기" })).toBe(screen.getByTestId("field"));
    expect(screen.getByRole("searchbox", { name: "일정 검색" })).toBe(screen.getByTestId("for"));
    expect(screen.getByRole("searchbox", { name: /메모 검색/ })).toBe(screen.getByTestId("wrap"));
    expect(screen.getByRole("searchbox", { name: "결제 검색" })).toBe(screen.getByTestId("lb"));
    expect(screen.getByRole("searchbox", { name: "알림 검색" })).toBe(screen.getByTestId("own"));
  });

  it("SearchInput shortcut leaves a ⌘K another listener handled alone", () => {
    const first = (e: KeyboardEvent) => e.preventDefault();
    document.addEventListener("keydown", first);
    try {
      render(<SearchInput aria-label="설정 검색" shortcut />);
      fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
      expect(screen.getByRole("searchbox")).not.toHaveFocus();
    } finally {
      document.removeEventListener("keydown", first);
    }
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

describe("Select open state", () => {
  const list = () => screen.getByRole("listbox", { hidden: true });
  const isOpen = () => list().matches(":popover-open");
  const box = () => screen.getByRole("combobox");

  it("uncontrolled: reports each open and close once, from the pointer, the keys, a choice and a dismiss", async () => {
    const onOpenChange = vi.fn();
    render(<Select aria-label="요금제" options={plans} defaultValue="team" onOpenChange={onOpenChange} />);
    await userEvent.click(box());
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
    await userEvent.click(screen.getByRole("option", { name: "무료" }));
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen()).toBe(true);
    await userEvent.keyboard("{Enter}");
    expect(isOpen()).toBe(false);
    await userEvent.keyboard("{Enter}");
    // Light dismiss and Escape are the browser's: the panel hides itself.
    act(() => list().hidePopover());
    expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false], [true], [false]]);
    expect(box()).toHaveAttribute("aria-expanded", "false");
  });

  it("defaultOpen shows the list on mount without reporting it, focus on the button", () => {
    const onOpenChange = vi.fn();
    render(<Select aria-label="요금제" options={plans} defaultValue="team" defaultOpen onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(true);
    expect(box()).toHaveAttribute("aria-expanded", "true");
    expect(box()).toHaveFocus();
    expect(document.getElementById(box().getAttribute("aria-activedescendant")!)).toHaveTextContent("팀");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("controlled: follows `open`; a parent that refuses keeps it closed (or open)", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Select aria-label="요금제" options={plans} open={false} onOpenChange={onOpenChange} />);
    await userEvent.click(box());
    expect(isOpen()).toBe(false);
    expect(box()).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [true]]);
    onOpenChange.mockClear();
    rerender(<Select aria-label="요금제" options={plans} open onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(true);
    expect(box()).toHaveAttribute("aria-expanded", "true");
    expect(onOpenChange).not.toHaveBeenCalled();
    // A choice still asks to close; a dismiss the parent refuses is put back.
    await userEvent.click(screen.getByRole("option", { name: "엔터프라이즈" }));
    expect(box()).toHaveTextContent("엔터프라이즈");
    expect(isOpen()).toBe(true);
    act(() => list().hidePopover());
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it("controlled by a parent that takes the change: opened from outside, closed by a choice", async () => {
    const onOpenChange = vi.fn();
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>요금제 고르기</button>
          <Select aria-label="요금제" options={plans} open={open} onOpenChange={(o) => { onOpenChange(o); setOpen(o); }} />
        </>
      );
    }
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "요금제 고르기" }));
    expect(isOpen()).toBe(true);
    // The parent's open focuses the button, where the keys work; not the list.
    expect(box()).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(isOpen()).toBe(false);
    expect(box()).toHaveTextContent("무료");
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    await userEvent.click(box());
    expect(isOpen()).toBe(true);
    await userEvent.keyboard("{Tab}");
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[false], [true], [false]]);
  });

  it("disabled: `open` doesn't show it, and it shows again once enabled", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Select aria-label="요금제" options={plans} open disabled onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(false);
    rerender(<Select aria-label="요금제" options={plans} open onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(true);
    // Uncontrolled: disabling closes it for good, without a report.
    rerender(<Select aria-label="요금제" options={plans} disabled onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(false);
    rerender(<Select aria-label="요금제" options={plans} onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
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

  it("an inline bar (docked={false}) leaves ⌘S and unload alone unless it opts in", () => {
    const onSave = vi.fn();
    const unload = () => {
      const e = new Event("beforeunload", { cancelable: true });
      dispatchEvent(e);
      return e.defaultPrevented;
    };
    const { rerender } = render(<form><SaveBar count={2} onSave={onSave} onRevert={() => {}} docked={false} /></form>);
    expect(fireEvent.keyDown(document.body, { key: "s", ctrlKey: true })).toBe(true); // the browser's
    expect(onSave).not.toHaveBeenCalled();
    expect(unload()).toBe(false);
    expect(screen.getByRole("button", { name: /저장/ })).not.toHaveAttribute("aria-keyshortcuts");
    expect(screen.getByRole("region", { name: "저장" }).querySelector("kbd")).toBeNull();
    rerender(<form><SaveBar count={2} onSave={onSave} onRevert={() => {}} docked={false} shortcut warnOnUnload /></form>);
    expect(fireEvent.keyDown(document.body, { key: "s", ctrlKey: true })).toBe(false);
    expect(unload()).toBe(true);
  });

  it("a docked bar claims ⌘S and asks before unload by default", () => {
    render(<form><SaveBar count={1} onSave={() => {}} onRevert={() => {}} /></form>);
    expect(fireEvent.keyDown(document.body, { key: "s", ctrlKey: true })).toBe(false);
    const e = new Event("beforeunload", { cancelable: true });
    dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it("two docked bars share --savebar-space: the taller one counts, and one going doesn't clear the other's", () => {
    document.documentElement.dataset.motion = "reduce";
    vi.useFakeTimers();
    try {
      const space = () => document.documentElement.style.getPropertyValue("--savebar-space");
      const heights = new Map<string, number>([["a", 56], ["b", 80]]);
      const spy = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return heights.get(this.dataset.testid ?? "") ?? 0;
      });
      const Bars = ({ a, b }: { a: number; b: number }) => (
        <>
          <SaveBar data-testid="a" count={a} onSave={() => {}} onRevert={() => {}} shortcut={false} warnOnUnload={false} />
          <SaveBar data-testid="b" count={b} onSave={() => {}} onRevert={() => {}} shortcut={false} warnOnUnload={false} />
        </>
      );
      const { rerender, unmount } = render(<Bars a={1} b={0} />);
      expect(space()).toBe("56px");
      rerender(<Bars a={1} b={3} />);
      expect(space()).toBe("80px");
      rerender(<Bars a={1} b={0} />);
      act(() => void vi.runAllTimers());
      expect(space()).toBe("56px"); // b slid away; a still holds its space
      rerender(<Bars a={0} b={0} />);
      act(() => void vi.runAllTimers());
      expect(space()).toBe("");
      rerender(<Bars a={2} b={0} />);
      expect(space()).toBe("56px");
      unmount();
      expect(space()).toBe("");
      spy.mockRestore();
    } finally {
      vi.useRealTimers();
      delete document.documentElement.dataset.motion;
    }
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

describe("read-only and disabled values stay", () => {
  it("SearchInput readOnly: Escape only leaves, the clear button is disabled and hidden", () => {
    const onChange = vi.fn(), onClear = vi.fn();
    render(<SearchInput aria-label="검색" readOnly defaultValue="고정 검색어" onChange={onChange} onClear={onClear} />);
    const el = screen.getByRole("searchbox") as HTMLInputElement;
    el.focus();
    expect(fireEvent.keyDown(el, { key: "Escape" })).toBe(true);
    expect(el).not.toHaveFocus();
    const btn = document.querySelector<HTMLButtonElement>(".field-clear")!;
    expect(btn.disabled).toBe(true);
    expect(btn).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(btn);
    expect({ value: el.value, change: onChange.mock.calls.length, clear: onClear.mock.calls.length }).toEqual({ value: "고정 검색어", change: 0, clear: 0 });
  });

  it("SearchInput disabled through its Field: the clear button can't empty it", () => {
    const onChange = vi.fn(), onClear = vi.fn();
    render(<Field label="검색" disabled><SearchInput defaultValue="abc" onClear={onClear} onChange={onChange} /></Field>);
    const el = screen.getByRole("searchbox") as HTMLInputElement;
    fireEvent.click(document.querySelector(".field-clear")!);
    expect({ disabled: el.disabled, value: el.value, clear: onClear.mock.calls.length, change: onChange.mock.calls.length }).toEqual({ disabled: true, value: "abc", clear: 0, change: 0 });
  });

  it("NumberInput readOnly: Home/End don't jump to min/max", () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="수량" readOnly defaultValue={5} min={0} max={10} onValueChange={onValueChange} />);
    const el = screen.getByRole("spinbutton") as HTMLInputElement;
    el.focus();
    fireEvent.keyDown(el, { key: "End" });
    fireEvent.keyDown(el, { key: "Home" });
    fireEvent.keyDown(el, { key: "ArrowUp" });
    expect({ value: el.value, calls: onValueChange.mock.calls }).toEqual({ value: "5", calls: [] });
  });
});

describe("NumberInput decimal separator", () => {
  it("a fractional step takes a comma as the decimal point; a whole step marks 1,5 invalid instead of reading 15", () => {
    const onValueChange = vi.fn();
    const { unmount } = render(<NumberInput aria-label="할인율" step={0.5} onValueChange={onValueChange} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "1,5" } });
    expect(onValueChange).toHaveBeenLastCalledWith(1.5);
    // The text stays as typed ("1,5" may be on its way to "1,500") and reads as a plain number on leaving the field.
    expect(screen.getByRole("spinbutton")).toHaveValue("1,5");
    fireEvent.blur(screen.getByRole("spinbutton"));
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

describe("NumberInput digit grouping", () => {
  // jsdom doesn't fire `formdata` when a FormData is built, as browsers do; send it the way they would.
  const submitted = (form: HTMLFormElement) => {
    const formData = new FormData(form);
    form.dispatchEvent(Object.assign(new Event("formdata"), { formData }));
    return [...formData.entries()];
  };

  it("takes the locale's grouping and decimal sign: 1,234.5 in ko and en, 1.234,5 in de", () => {
    const onValueChange = vi.fn();
    const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
    render(
      <>
        <NumberInput aria-label="ko" onValueChange={onValueChange} />
        <LocaleProvider locale="en-US"><NumberInput aria-label="en" onValueChange={onValueChange} /></LocaleProvider>
        <LocaleProvider locale="de-DE"><NumberInput aria-label="de" onValueChange={onValueChange} /></LocaleProvider>
        <LocaleProvider locale="en-IN"><NumberInput aria-label="in" onValueChange={onValueChange} /></LocaleProvider>
      </>,
    );
    const [ko, en, de, india] = screen.getAllByRole("spinbutton") as HTMLInputElement[];
    for (const [el, text, value] of [
      [ko, "1,234.5", 1234.5], [ko, "-12,345,678", -12345678], [en, "1,234.5", 1234.5], [en, "1,234", 1234],
      [de, "1.234,5", 1234.5], [de, "1.234.567", 1234567], [de, "1,5", 1.5], [india, "12,34,567.5", 1234567.5],
      // What read before still does: a dot is the decimal point everywhere, de's lone "1.234" included.
      [ko, "1234.5", 1234.5], [de, "1.234", 1.234], [de, "1.5", 1.5],
    ] as const) {
      type(el, text);
      expect(onValueChange).toHaveBeenLastCalledWith(value);
      expect(el.validity.valid).toBe(true);
      expect(el).toHaveAttribute("aria-valuenow", String(value));
    }
    // Ambiguous text stays invalid rather than guessed: groups of the wrong size, the other locale's signs, a whole
    // step's lone comma.
    for (const [el, text] of [[en, "1,23"], [en, "12,34.5"], [en, "1.234,5"], [de, "1,234.5"], [de, "1.23,4"], [ko, "1,5"]] as const) {
      type(el, text);
      expect(onValueChange).toHaveBeenLastCalledWith(null);
      expect(el.validity.valid).toBe(false);
    }
  });

  it("reads as a plain number on blur and submits the plain number, before blur too", () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <LocaleProvider locale="de-DE"><NumberInput aria-label="Betrag" name="amount" step={0.01} onValueChange={onValueChange} /></LocaleProvider>
        <input name="amount" defaultValue="other" />
      </form>,
    );
    const el = screen.getByRole("spinbutton") as HTMLInputElement;
    fireEvent.change(el, { target: { value: "1.234,56" } });
    expect(el).toHaveValue("1.234,56");
    expect(submitted(screen.getByTestId("f") as HTMLFormElement)).toEqual([["amount", "1234.56"], ["amount", "other"]]);
    fireEvent.blur(el);
    expect(el).toHaveValue("1234.56");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    // Steps go on from the number.
    fireEvent.keyDown(el, { key: "ArrowUp" });
    expect(el).toHaveValue("1234.57");
  });

  it("a fractional step still takes a comma as the decimal point where the grouping doesn't read it", () => {
    const onValueChange = vi.fn();
    render(<LocaleProvider locale="en-US"><NumberInput aria-label="Rate" step={0.5} onValueChange={onValueChange} /></LocaleProvider>);
    const el = screen.getByRole("spinbutton") as HTMLInputElement;
    fireEvent.change(el, { target: { value: "1,23" } });
    expect(onValueChange).toHaveBeenLastCalledWith(1.23);
    fireEvent.change(el, { target: { value: "1,234.5" } });
    expect(onValueChange).toHaveBeenLastCalledWith(1234.5);
    fireEvent.blur(el);
    expect(el).toHaveValue("1234.5");
  });
});

describe("shortcut hints hydrate", () => {
  const platform = (p: string) => Object.defineProperty(navigator, "platform", { value: p, configurable: true });
  afterEach(() => platform(""));

  it("server HTML says Ctrl; a Mac client hydrates it without a mismatch and then shows ⌘", async () => {
    const ui = <form><SearchInput aria-label="검색" shortcut /><SaveBar count={1} onSave={() => {}} onRevert={() => {}} docked={false} shortcut /></form>;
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

describe("form reset", () => {
  const reset = async (form: HTMLFormElement) => {
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
  };

  it("Textarea: the count and the limit follow the restored text, so the form can submit again", async () => {
    const { container } = render(<form><Field label="소개"><Textarea limit={10} defaultValue="12345" /></Field></form>);
    const t = screen.getByRole("textbox", { name: "소개" }) as HTMLTextAreaElement;
    await userEvent.type(t, "abcdefgh");
    expect(t.validity.valid).toBe(false);
    await reset(container.querySelector("form")!);
    expect(t).toHaveValue("12345");
    expect(document.querySelector(".field-count")).toHaveTextContent("5 / 10");
    expect(t.validity.valid).toBe(true);
  });

  it("SearchInput: the clear button follows the restored text", async () => {
    const { container } = render(<form><SearchInput aria-label="파일 검색" /></form>);
    const input = screen.getByRole("searchbox");
    await userEvent.type(input, "견적");
    expect(input.closest(".field-search")).toHaveAttribute("data-filled");
    await reset(container.querySelector("form")!);
    expect(input).toHaveValue("");
    expect(input.closest(".field-search")).not.toHaveAttribute("data-filled");
  });

  it("NumberInput and Select go back to their first value (uncontrolled and controlled)", async () => {
    const onSeats = vi.fn();
    const onPlan = vi.fn();
    const Controlled = () => {
      const [v, setV] = useState("team");
      return <Select aria-label="요금제" name="plan" options={plans} value={v} onValueChange={(x) => { onPlan(x); setV(x); }} />;
    };
    const { container } = render(
      <form>
        <NumberInput aria-label="좌석" name="seats" defaultValue={3} onValueChange={onSeats} />
        <Controlled />
      </form>,
    );
    const form = container.querySelector("form")!;
    const seats = screen.getByRole("spinbutton");
    seats.focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    const plan = screen.getByRole("combobox");
    plan.focus();
    await userEvent.keyboard("ㅇ"); // closed, typeahead changes the value: 엔터프라이즈
    expect(new FormData(form).get("plan")).toBe("enterprise");
    expect(new FormData(form).get("seats")).toBe("5");
    await reset(form);
    expect(seats).toHaveValue("3");
    expect(onSeats).toHaveBeenLastCalledWith(3);
    expect(plan).toHaveTextContent("팀");
    expect(onPlan).toHaveBeenLastCalledWith("team");
    expect(new FormData(form).get("plan")).toBe("team");
    // A prevented reset keeps them.
    form.addEventListener("reset", (e) => e.preventDefault(), { once: true });
    seats.focus();
    await userEvent.keyboard("{ArrowUp}");
    await reset(form);
    expect(seats).toHaveValue("4");
  });
});

describe("NumberInput values", () => {
  it("steps keep the current value's decimals: step 1 from 2.5 is 3.5", async () => {
    render(<NumberInput aria-label="시간" defaultValue={2.5} />);
    const spin = screen.getByRole("spinbutton");
    spin.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(spin).toHaveValue("3.5");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(spin).toHaveValue("1.5");
  });

  it("a controlled value the owner refuses puts its own text back (and that is what the form submits)", async () => {
    const Kept = () => {
      const [v, setV] = useState<number | null>(10);
      // The owner takes nothing over 10 and keeps its value instead.
      return <form data-testid="f"><NumberInput aria-label="인원" name="n" value={v} onValueChange={(x) => { if (x == null || x <= 10) setV(x); }} /></form>;
    };
    render(<Kept />);
    const spin = screen.getByRole("spinbutton");
    await userEvent.type(spin, "0"); // 100: refused
    expect(spin).toHaveValue("10");
    expect(new FormData(screen.getByTestId("f") as HTMLFormElement).get("n")).toBe("10");
    await userEvent.keyboard("{ArrowUp}"); // 11: refused
    expect(spin).toHaveValue("10");
    await userEvent.keyboard("{ArrowDown}"); // 9: taken
    expect(spin).toHaveValue("9");
  });
});

describe("Field announcements and focus", () => {
  it("submit focuses the control that failed, not the first one in the Field", () => {
    render(
      <form data-testid="f">
        <Field label="숙박 기간">
          <Input aria-label="체크인" name="in" defaultValue="2030-12-24" required />
          <Input aria-label="체크아웃" name="out" required />
        </Field>
      </form>,
    );
    act(() => void (screen.getByTestId("f") as HTMLFormElement).checkValidity());
    expect(screen.getByRole("textbox", { name: "체크아웃" })).toHaveFocus();
  });

  it("the error is an alert when a submit or blur reveals it; while typing it doesn't interrupt for each new wording", async () => {
    render(
      <form data-testid="f">
        <Field label="소개"><Textarea limit={5} defaultValue="1234567" /></Field>
        <Field label="이메일" required><Input onChange={(e) => e.target.setCustomValidity(e.target.value.includes("@") ? "" : "@가 빠졌습니다.")} /></Field>
      </form>,
    );
    act(() => void (screen.getByTestId("f") as HTMLFormElement).checkValidity());
    const [about, mail] = screen.getAllByRole("alert");
    expect(about).toHaveTextContent("2자를 줄이세요");
    expect(about).not.toHaveAttribute("aria-live");
    await userEvent.type(screen.getByRole("textbox", { name: "소개" }), "8");
    await act(() => new Promise((r) => setTimeout(r)));
    expect(about).toHaveTextContent("3자를 줄이세요");
    expect(about).toHaveAttribute("aria-live", "off"); // the same flaw, worded anew
    // Another flaw (missing → wrong format) is said, politely.
    await userEvent.type(screen.getByRole("textbox", { name: "이메일" }), "a");
    await act(() => new Promise((r) => setTimeout(r)));
    expect(mail).toHaveAttribute("aria-live", "polite");
    // Leaving reveals it again as an alert.
    await userEvent.tab();
    expect(mail).not.toHaveAttribute("aria-live");
  });
});

describe("Select keyboard highlight", () => {
  it("a highlight moved by the keyboard marks the list for the accent ring; the pointer takes it off", async () => {
    render(<Select aria-label="요금제" options={plans} defaultValue="team" />);
    const box = screen.getByRole("combobox");
    const list = screen.getByRole("listbox", { hidden: true });
    box.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(list).toHaveAttribute("data-kbd");
    fireEvent.pointerMove(screen.getByRole("option", { name: "무료", hidden: true }));
    expect(list).not.toHaveAttribute("data-kbd");
  });
});

describe("SearchInput IME", () => {
  it("Escape that ends an IME composition leaves the text alone", () => {
    render(<SearchInput aria-label="검색" defaultValue="한" />);
    const input = screen.getByRole("searchbox");
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    fireEvent.keyDown(input, { key: "Escape", keyCode: 229 });
    expect(input).toHaveValue("한");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("");
  });
});

describe("SaveBar count", () => {
  it("is read whole: the live line is atomic", () => {
    render(<form><SaveBar count={2} onSave={() => {}} onRevert={() => []} /></form>);
    expect(document.querySelector(".savebar-text")).toHaveAttribute("aria-atomic", "true");
  });
});

describe("shortcuts in a Hangul layout", () => {
  // A Hangul layout reports the jamo on the key (ㄴ on S, ㅏ on K); the physical key still counts.
  it("SaveBar: Ctrl+S (key ㄴ) saves and keeps the browser's save dialog shut", async () => {
    const onSave = vi.fn();
    render(<SaveBar count={1} onSave={onSave} onRevert={() => {}} />);
    const ev = new KeyboardEvent("keydown", { key: "ㄴ", code: "KeyS", ctrlKey: true, bubbles: true, cancelable: true });
    act(() => void document.dispatchEvent(ev));
    await act(() => new Promise((r) => setTimeout(r)));
    expect(ev.defaultPrevented).toBe(true);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("SearchInput: Ctrl+K (key ㅏ) focuses it", () => {
    render(<SearchInput shortcut aria-label="검색" />);
    act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "ㅏ", code: "KeyK", ctrlKey: true, bubbles: true, cancelable: true })));
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });
});

describe("NumberInput edge values", () => {
  it("value={NaN} is an empty box, not a render loop", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(<NumberInput aria-label="수량" value={NaN} onValueChange={() => {}} />);
      expect(screen.getByRole("spinbutton")).toHaveValue("");
    } finally {
      err.mockRestore();
    }
  });

  it("reads full-width digits (a Korean IME in full-width mode) as digits", () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="수량" onValueChange={onValueChange} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "１２" } });
    expect(onValueChange).toHaveBeenLastCalledWith(12);
    expect(screen.getByRole("spinbutton")).toHaveValue("12");
  });

  it("↑ or ↓ in an empty box with 0 out of range lands on the nearest limit; without limits it steps from 0", async () => {
    render(<><NumberInput aria-label="인원" min={5} max={10} /><NumberInput aria-label="보정" /></>);
    const seats = screen.getByRole("spinbutton", { name: "인원" });
    seats.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(seats).toHaveValue("5");
    await userEvent.clear(seats);
    await userEvent.keyboard("{ArrowDown}");
    expect(seats).toHaveValue("5");
    const shift = screen.getByRole("spinbutton", { name: "보정" });
    shift.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(shift).toHaveValue("-1");
  });

  it("a field that takes negatives offers a minus key: decimal, and the full keyboard on an iPhone", () => {
    const mode = (name: string) => screen.getByRole("spinbutton", { name }).getAttribute("inputmode");
    const { unmount } = render(
      <>
        <NumberInput aria-label="보정" />
        <NumberInput aria-label="온도" min={-20} />
        <NumberInput aria-label="수량" min={0} />
        <NumberInput aria-label="무게" min={0} step={0.5} />
      </>,
    );
    expect(mode("보정")).toBe("decimal");
    expect(mode("온도")).toBe("decimal");
    expect(mode("수량")).toBe("numeric");
    expect(mode("무게")).toBe("decimal");
    unmount();
    const ua = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    try {
      render(<><NumberInput aria-label="보정" /><NumberInput aria-label="수량" min={0} /></>);
      expect(mode("보정")).toBe("text");
      expect(mode("수량")).toBe("numeric");
    } finally {
      ua.mockRestore();
    }
  });
});

describe("Select value outside its options", () => {
  it("shows the placeholder, submits nothing and leaves required unfilled, like a native select", () => {
    const a = [{ value: "seoul", label: "서울" }];
    const b = [{ value: "busan", label: "부산" }];
    const { container, rerender } = render(<form><Select aria-label="도시" name="city" required options={a} defaultValue="seoul" /></form>);
    const form = container.querySelector("form")!;
    expect(new FormData(form).get("city")).toBe("seoul");
    expect(form.checkValidity()).toBe(true);
    rerender(<form><Select aria-label="도시" name="city" required options={b} defaultValue="seoul" /></form>);
    expect(screen.getByRole("combobox")).toHaveTextContent("선택하세요");
    expect(new FormData(form).get("city")).toBe("");
    expect(form.checkValidity()).toBe(false);
    // The options coming back bring the value back with them.
    rerender(<form><Select aria-label="도시" name="city" required options={[...a, ...b]} defaultValue="seoul" /></form>);
    expect(new FormData(form).get("city")).toBe("seoul");
  });
});

describe("Select typeahead with a space", () => {
  const ways = [
    { value: "a", label: "직접 입력" },
    { value: "b", label: "직접 설정" },
    { value: "c", label: "자동" },
  ];
  it("a space that continues the typed text is part of it, not a choice", () => {
    const onValueChange = vi.fn();
    render(<Select aria-label="방식" options={ways} defaultValue="c" onValueChange={onValueChange} />);
    const box = screen.getByRole("combobox");
    box.focus();
    for (const key of ["직", "접", " ", "설"]) fireEvent.keyDown(box, { key });
    expect(box).toHaveAttribute("aria-expanded", "false"); // the space didn't open the list
    expect(onValueChange).toHaveBeenLastCalledWith("b");
    expect(box).toHaveTextContent("직접 설정");
  });

  it("a space on its own still opens the list", () => {
    render(<Select aria-label="방식" options={ways} />);
    const box = screen.getByRole("combobox");
    box.focus();
    fireEvent.keyDown(box, { key: " " });
    expect(box).toHaveAttribute("aria-expanded", "true");
  });
});
