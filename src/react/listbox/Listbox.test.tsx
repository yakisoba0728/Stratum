import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { Field } from "../form/Field.js";
import { Listbox, type ListboxOption } from "./index.js";

const people: ListboxOption[] = [
  { value: "haneul", label: "김하늘", description: "디자이너" },
  { value: "jun", label: "이준" },
  { value: "seoyeon", label: "박서연", disabled: true },
  { value: "min", label: "최민" },
  { value: "daeun", label: "정다은" },
];
const opt = (name: string | RegExp) => screen.getByRole("option", { name });
const chosen = () => screen.getAllByRole("option").filter((o) => o.getAttribute("aria-selected") === "true").map((o) => o.dataset.value);

describe("Listbox (single)", () => {
  it("is a named listbox of options with one Tab stop on the selection", async () => {
    render(<><button type="button">앞</button><Listbox label="담당자" options={people} defaultValue={["min"]} /></>);
    const list = screen.getByRole("listbox", { name: "담당자" });
    expect(list).not.toHaveAttribute("aria-multiselectable");
    expect(opt("최민")).toHaveAttribute("aria-selected", "true");
    expect(opt("이준")).toHaveAttribute("aria-selected", "false");
    expect(list.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(opt("최민")).toHaveFocus();
  });

  it("the arrows move focus and the selection with it, skipping disabled options, without wrapping; Home/End", async () => {
    const onValueChange = vi.fn();
    render(<Listbox label="담당자" options={people} onValueChange={onValueChange} />);
    await userEvent.tab();
    expect(opt(/김하늘/)).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled(); // focusing alone selects nothing
    await userEvent.keyboard("{ArrowDown}");
    expect(opt("이준")).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith(["jun"]);
    await userEvent.keyboard("{ArrowDown}");
    expect(opt("최민")).toHaveFocus();
    await userEvent.keyboard("{End}{ArrowDown}");
    expect(opt("정다은")).toHaveFocus();
    expect(chosen()).toEqual(["daeun"]);
    await userEvent.keyboard("{Home}{ArrowUp}");
    expect(opt(/김하늘/)).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith(["haneul"]);
  });

  it("a click selects; a disabled option is not chosen or focused", async () => {
    const onValueChange = vi.fn();
    render(<Listbox label="담당자" options={people} defaultValue={["jun"]} onValueChange={onValueChange} />);
    await userEvent.click(opt("정다은"));
    expect(onValueChange).toHaveBeenLastCalledWith(["daeun"]);
    expect(opt("정다은")).toHaveFocus();
    expect(opt("정다은")).toHaveAttribute("tabindex", "0");
    await userEvent.click(opt("박서연"));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(opt("박서연")).not.toHaveFocus();
    // Clicking the chosen one again keeps it (single mode never empties itself).
    await userEvent.click(opt("정다은"));
    expect(chosen()).toEqual(["daeun"]);
  });

  it("typeahead jumps from the focused option; a lone Hangul initial matches the first syllable", async () => {
    render(<Listbox label="담당자" options={people} />);
    await userEvent.tab();
    await userEvent.keyboard("ㅈ");
    expect(opt("정다은")).toHaveFocus();
    expect(chosen()).toEqual(["daeun"]);
    await userEvent.keyboard("ㅂ"); // 박서연 is disabled
    expect(opt("정다은")).toHaveFocus();
  });

  it("typeahead: more letters refine the option it is on ('ba' stays on Banana); the same letter again moves to the next", async () => {
    const fruit = ["Apple", "Banana", "Bamboo", "Blueberry", "Cherry"].map((v) => ({ value: v, label: v }));
    const onValueChange = vi.fn();
    render(<Listbox label="과일" options={fruit} defaultValue={["Apple"]} onValueChange={onValueChange} />);
    await userEvent.tab();
    await userEvent.keyboard("ba");
    expect(opt("Banana")).toHaveFocus();
    expect(onValueChange.mock.calls).toEqual([[["Banana"]]]);
    await userEvent.keyboard("m");
    expect(opt("Bamboo")).toHaveFocus();
  });

  it("typeahead: one letter typed again cycles through the options that start with it", async () => {
    const fruit = ["Apple", "Banana", "Bamboo", "Blueberry", "Cherry"].map((v) => ({ value: v, label: v }));
    render(<Listbox label="과일" options={fruit} />);
    await userEvent.tab();
    await userEvent.keyboard("bb");
    expect(opt("Bamboo")).toHaveFocus();
    await userEvent.keyboard("b");
    expect(opt("Blueberry")).toHaveFocus();
    await userEvent.keyboard("b");
    expect(opt("Banana")).toHaveFocus(); // round again
  });

  it("an option is named by all it shows, its description too (WCAG 2.5.3)", () => {
    render(<Listbox label="담당자" options={people} />);
    expect(opt("김하늘 디자이너").querySelector(".listbox-option-description")).toHaveTextContent("디자이너");
  });

  it("controlled: follows value", async () => {
    function C() {
      const [v, setV] = useState<string[]>(["jun"]);
      return <><Listbox label="담당자" options={people} value={v} onValueChange={setV} /><output>{v.join(",")}</output></>;
    }
    render(<C />);
    await userEvent.click(opt("최민"));
    expect(screen.getByText("min")).toBeInTheDocument();
    expect(chosen()).toEqual(["min"]);
  });

  it("a user's onClick and onMouseDown run alongside picking; preventDefault in onClick skips the pick; role and name stay", async () => {
    const onClick = vi.fn(), onMouseDown = vi.fn();
    const { rerender } = render(<Listbox label="담당자" options={people} onClick={onClick} onMouseDown={onMouseDown} role="presentation" aria-label="덮어쓴 이름" />);
    const list = screen.getByRole("listbox", { name: "덮어쓴 이름" });
    await userEvent.click(opt("이준"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onMouseDown).toHaveBeenCalledTimes(1);
    expect(chosen()).toEqual(["jun"]);
    rerender(<Listbox label="담당자" options={people} onClick={(e) => e.preventDefault()} />);
    await userEvent.click(opt("최민"));
    expect(chosen()).toEqual(["jun"]);
    expect(list).toHaveAttribute("aria-label", "담당자");
  });
});

describe("Listbox (multiple)", () => {
  it("is multiselectable; Space toggles, the arrows only move focus, Shift+arrow adds", async () => {
    const onValueChange = vi.fn();
    render(<Listbox label="알림 받을 팀원" selectionMode="multiple" options={people} onValueChange={onValueChange} />);
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith(["haneul"]);
    await userEvent.keyboard("{ArrowDown}");
    expect(opt("이준")).toHaveFocus();
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(opt("최민")).toHaveFocus();
    expect(chosen()).toEqual(["haneul", "min"]);
    await userEvent.keyboard("{ArrowUp} ");
    expect(chosen()).toEqual(["haneul", "jun", "min"]); // in listed order
    await userEvent.keyboard(" ");
    expect(chosen()).toEqual(["haneul", "min"]);
  });

  it("Ctrl+A selects every enabled option, then none; clicks toggle", async () => {
    render(<Listbox label="팀원" selectionMode="multiple" options={people} />);
    await userEvent.click(opt("이준"));
    expect(chosen()).toEqual(["jun"]);
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(chosen()).toEqual(["haneul", "jun", "min", "daeun"]);
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(chosen()).toEqual([]);
    await userEvent.click(opt("최민"));
    await userEvent.click(opt("정다은"));
    await userEvent.click(opt("최민"));
    expect(chosen()).toEqual(["daeun"]);
  });

  it("submits one hidden input per value, and a form reset brings back the first value", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      render(<form data-testid="f"><Listbox label="팀원" name="who" selectionMode="multiple" options={people} defaultValue={["jun"]} /></form>);
      const form = screen.getByTestId("f") as HTMLFormElement;
      fireEvent.click(opt("최민"));
      expect(new FormData(form).getAll("who")).toEqual(["jun", "min"]);
      fireEvent.reset(form);
      await act(() => vi.runAllTimersAsync());
      expect(new FormData(form).getAll("who")).toEqual(["jun"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Listbox in a form", () => {
  it("tied to a form outside it by `form`, controlled: a reset goes back to the value it mounted with; disabled submits nothing", async () => {
    function Controlled({ disabled }: { disabled?: boolean }) {
      const [v, setV] = useState(["jun"]);
      return <Listbox label="팀원" name="who" form="f2" options={people} value={v} onValueChange={setV} disabled={disabled} />;
    }
    const { rerender } = render(<><form id="f2" data-testid="f2" /><Controlled /></>);
    const form = screen.getByTestId<HTMLFormElement>("f2");
    await userEvent.click(opt("최민"));
    expect(new FormData(form).getAll("who")).toEqual(["min"]);
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(new FormData(form).getAll("who")).toEqual(["jun"]);
    rerender(<><form id="f2" data-testid="f2" /><Controlled disabled /></>);
    expect(new FormData(form).getAll("who")).toEqual([]);
  });
});

describe("Listbox layout options", () => {
  const files: ListboxOption[] = [
    { value: "a", label: "보고서.pdf", group: "문서" },
    { value: "b", label: "시안.png", group: "이미지", icon: <svg data-testid="i" aria-hidden /> },
    { value: "c", label: "계약서.pdf", group: "문서" },
    { value: "d", label: "최근 파일" },
  ];

  it("groups under named headings, ungrouped first; the keys follow the listed order", async () => {
    render(<Listbox label="파일" options={files} />);
    expect(screen.getByRole("group", { name: "문서" })).toBeInTheDocument();
    expect(screen.getAllByRole("option").map((o) => o.dataset.value)).toEqual(["d", "a", "c", "b"]);
    expect(opt("시안.png").querySelector(".listbox-option-icon [data-testid=i]")).not.toBeNull();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(opt("시안.png")).toHaveFocus();
  });

  it("horizontal: ←/→ move (mirrored in RTL), ↑/↓ don't", async () => {
    render(<div dir="rtl"><Listbox label="크기" orientation="horizontal" options={[{ value: "s", label: "작게" }, { value: "m", label: "보통" }, { value: "l", label: "크게" }]} /></div>);
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-orientation", "horizontal");
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");
    expect(opt("작게")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(opt("보통")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(opt("작게")).toHaveFocus();
  });

  it("inside a Field the label names it and the hint describes it; disabled leaves the Tab order", async () => {
    render(
      <>
        <Field label="담당자" description="한 명을 고르세요"><Listbox options={people} /></Field>
        <Listbox label="잠김" options={people} disabled defaultValue={["jun"]} />
      </>,
    );
    const named = screen.getByRole("listbox", { name: "담당자" });
    expect(named).toHaveAccessibleDescription("한 명을 고르세요");
    const locked = screen.getByRole("listbox", { name: "잠김" });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(locked.querySelectorAll('[tabindex="0"]')).toHaveLength(0);
    await userEvent.click(locked.querySelector<HTMLElement>('[data-value="min"]')!);
    expect(locked.querySelector('[data-value="jun"]')).toHaveAttribute("aria-selected", "true");
    expect(locked.querySelector('[data-value="min"]')).toHaveAttribute("aria-selected", "false");
  });

  it("shows the empty label with no options; renders on the server", () => {
    render(<Listbox label="빈 목록" options={[]} emptyLabel="파일이 없습니다" />);
    expect(screen.getByText("파일이 없습니다")).toBeInTheDocument();
    const html = renderToString(<Listbox label="파일" options={files} selectionMode="multiple" defaultValue={["a"]} name="f" />);
    expect(html).toContain('role="listbox"');
    expect(html).toContain('aria-multiselectable="true"');
    expect(html).toContain('type="hidden"');
  });
});
