import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field } from "../form/index.js";
import { Combobox } from "./index.js";
import { matchQuery } from "./match.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const cities = ["서울", "부산", "수원", "세종", "전주", "제주"].map((c) => ({ value: c, label: c }));
const list = () => document.querySelector<HTMLElement>(".combobox-list")!;
const isOpen = () => list().matches(":popover-open");
const options = () => screen.queryAllByRole("option").map((o) => o.textContent);

describe("matchQuery", () => {
  it("matches substrings, case, Hangul initials and a syllable still being composed", () => {
    expect(matchQuery("Design System", "sys")).toBe(true);
    expect(matchQuery("서울", "ㅅㅇ")).toBe(true);
    expect(matchQuery("서울", "서ㅇ")).toBe(true);
    expect(matchQuery("서울", "서우")).toBe(true);
    expect(matchQuery("서울", "우서")).toBe(false); // only the last syllable may be unfinished
    expect(matchQuery("서울", "울산")).toBe(false);
    expect(matchQuery("수원", "ㅅㅇ")).toBe(true);
    expect(matchQuery("부산", "ㅅㅇ")).toBe(false);
    expect(matchQuery("anything", "  ")).toBe(true);
  });

  it("a last syllable whose final the IME will hand to the next syllable still matches ('성' on the way to '서울')", () => {
    expect(matchQuery("서울", "성")).toBe(true);
    expect(matchQuery("부산", "붓")).toBe(true);
    expect(matchQuery("달걀", "닭")).toBe(true); // ㄺ: ㄹ stays, ㄱ moves on
    expect(matchQuery("서울", "섣")).toBe(false); // the next syllable has to start with the handed-on consonant
    expect(matchQuery("서", "성")).toBe(false); // nothing after it to take the consonant
    expect(matchQuery("성울", "성")).toBe(true);
    expect(matchQuery("서울", "성우")).toBe(false); // only the last syllable is still being composed
  });

  it("a pair of initials the IME joins into one letter (ㅄ, ㄳ) matches as the two initials", () => {
    expect(matchQuery("부산", "ㅄ")).toBe(true);
    expect(matchQuery("감사", "ㄳ")).toBe(true);
    expect(matchQuery("서울역", "ㅅㅇㅇ")).toBe(true);
    expect(matchQuery("한국", "ㄳ")).toBe(false);
  });
});

describe("Combobox", () => {
  it("is a combobox named by its Field, filtering as you type (Hangul initials too)", async () => {
    render(<Field label="도시"><Combobox options={cities} /></Field>);
    const input = screen.getByRole("combobox", { name: "도시" });
    expect(input).toHaveAttribute("aria-expanded", "false");
    await userEvent.type(input, "ㅈㅈ");
    expect(isOpen()).toBe(true);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(options()).toEqual(["전주", "제주"]);
    expect(screen.getByRole("listbox", { name: "도시" })).toBeInTheDocument();
    // The first match is active, so Enter takes it.
    expect(input.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0].id);
    expect(screen.getByRole("status")).toHaveTextContent("결과 2개");
  });

  it("arrows move (wrapping), Enter picks, Escape closes then clears", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="도시" options={cities} onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen()).toBe(true);
    const active = () => document.getElementById(input.getAttribute("aria-activedescendant")!)?.textContent;
    expect(active()).toBe("서울");
    await userEvent.keyboard("{ArrowUp}");
    expect(active()).toBe("제주");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(active()).toBe("부산");
    await userEvent.keyboard("{End}");
    expect(active()).toBe("제주");
    await userEvent.keyboard("{Home}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("서울");
    expect(input).toHaveValue("서울");
    expect(isOpen()).toBe(false);
    // Reopening shows every option (not only the one matching the chosen label), the chosen one marked.
    await userEvent.keyboard("{ArrowDown}");
    expect(options()).toHaveLength(6);
    expect(screen.getByRole("option", { name: "서울" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Escape}");
    expect(isOpen()).toBe(false);
    expect(input).toHaveValue("서울");
    await userEvent.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it("keys pressed before the browser's queued toggle event see the list as it is: shown by typing, hidden by Enter", () => {
    // Browsers fire beforetoggle at once and queue toggle; held back here (all of them, then only the closing ones).
    const held: Event[] = [];
    let only: string | null = null;
    const hold = (e: Event) => {
      if (only && (e as Event & { newState: string }).newState !== only) return;
      e.stopImmediatePropagation();
      held.push(e);
    };
    window.addEventListener("toggle", hold, true);
    try {
      const { unmount } = render(<Combobox aria-label="도시" options={cities} />);
      let input = screen.getByRole("combobox");
      input.focus();
      // Typed with nothing matching: the list shows its empty row, and the Enter right after is kept from submitting
      // the form mid-search (fireEvent returns false once it is prevented).
      fireEvent.change(input, { target: { value: "없는 도시" } });
      expect(isOpen()).toBe(true);
      expect(held).toHaveLength(1);
      expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
      unmount();

      only = "closed";
      render(<Combobox aria-label="도시" options={cities} />);
      input = screen.getByRole("combobox");
      input.focus();
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(isOpen()).toBe(true);
      fireEvent.keyDown(input, { key: "Enter" });
      expect(input).toHaveValue("서울");
      expect(isOpen()).toBe(false);
      // The list is gone (its toggle event still queued): the next Enter is the form's.
      expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true);
    } finally {
      window.removeEventListener("toggle", hold, true);
    }
  });

  it("composing a word in Hangul never empties the list on the way (서 → 성 → 서우 → 서울)", () => {
    render(<Combobox aria-label="도시" options={cities} />);
    const input = screen.getByRole("combobox");
    input.focus();
    for (const t of ["ㅅ", "서", "성", "서우", "서울"]) {
      fireEvent.change(input, { target: { value: t } });
      expect(options()).toContain("서울");
    }
  });

  it("Enter in a list opened by a click keeps the value (nothing is highlighted); ↓ starts on the chosen option", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="도시" options={cities} defaultValue="부산" onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    await userEvent.click(input);
    expect(isOpen()).toBe(true);
    expect(input).not.toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{Enter}");
    expect(isOpen()).toBe(false);
    expect(input).toHaveValue("부산");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "목록 열기" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.getElementById(input.getAttribute("aria-activedescendant")!)).toHaveTextContent("부산");
  });

  it("Enter after the text is cleared away clears the value, as leaving does, instead of picking the first option", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="도시" options={cities} defaultValue="부산" onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    await userEvent.clear(input);
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(input).toHaveValue("");
  });

  it("clicking an option picks it and keeps focus; leaving puts back text that is not an option", async () => {
    function Harness() {
      const [v, setV] = useState<string | null>("부산");
      return <><Combobox aria-label="도시" options={cities} value={v} onValueChange={setV} name="city" /><output>{v}</output><button>다음</button></>;
    }
    render(<Harness />);
    const input = screen.getByRole("combobox");
    expect(input).toHaveValue("부산");
    await userEvent.click(input);
    expect(isOpen()).toBe(true);
    await userEvent.click(screen.getByRole("option", { name: "세종" }));
    expect(input).toHaveValue("세종");
    expect(input).toHaveFocus();
    expect(document.querySelector<HTMLInputElement>("input[type=hidden][name=city]")!.value).toBe("세종");
    await userEvent.clear(input);
    await userEvent.type(input, "없는 도시");
    expect(screen.getByText("결과가 없습니다")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(input).toHaveValue("세종");
    expect(document.querySelector(".combobox-status")!.textContent).toBe("");
  });

  it("allowCustom keeps typed text as the value; disabled options can't be picked", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="분류" options={[...cities, { value: "x", label: "잠김", disabled: true }]} allowCustom onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "워크숍{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("워크숍");
    expect(input).toHaveValue("워크숍");
    // No auto-highlight with free text: Enter takes the text, not the first match.
    await userEvent.clear(input);
    await userEvent.type(input, "서{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("서");
    await userEvent.clear(input);
    await userEvent.type(input, "잠");
    await userEvent.click(screen.getByRole("option", { name: "잠김" }));
    expect(onValueChange).not.toHaveBeenCalledWith("x");
  });

  it("async: filter={false} shows the options as given, with a loading row and a busy listbox", async () => {
    const { rerender } = render(<Combobox aria-label="팀원" options={[]} filter={false} loading />);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "김");
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("불러오는 중…")).toBeInTheDocument();
    rerender(<Combobox aria-label="팀원" options={[{ value: "a", label: "김민지" }, { value: "b", label: "박서연" }]} filter={false} />);
    expect(options()).toEqual(["김민지", "박서연"]);
    expect(screen.getByRole("listbox")).not.toHaveAttribute("aria-busy");
  });

  it("a value set before its option loads shows the option's label once it arrives, unless typed over", async () => {
    const team = [{ value: "u1", label: "김민지" }, { value: "u2", label: "박서연" }];
    const { rerender } = render(<Combobox aria-label="담당자" options={[]} defaultValue="u1" />);
    const input = screen.getByRole("combobox");
    expect(input).toHaveValue("u1");
    rerender(<Combobox aria-label="담당자" options={team} defaultValue="u1" />);
    expect(input).toHaveValue("김민지");
    // Typed text stays while the options change under it.
    const { rerender: again } = render(<Combobox aria-label="검토자" options={[]} defaultValue="u2" />);
    const other = screen.getAllByRole("combobox")[1]!;
    await userEvent.clear(other);
    await userEvent.type(other, "박");
    again(<Combobox aria-label="검토자" options={team} defaultValue="u2" />);
    expect(other).toHaveValue("박");
  });

  it("readOnly shows the value but neither opens the list nor clears it", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="도시" options={cities} defaultValue="부산" readOnly onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    await userEvent.click(input);
    expect(isOpen()).toBe(false);
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen()).toBe(false);
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(isOpen()).toBe(false);
    await userEvent.keyboard("{Escape}{Enter}");
    expect(input).toHaveValue("부산");
    expect(screen.getByRole("button", { name: "목록 열기" })).toBeDisabled();
    input.blur();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("the option the keys reach gets the accent ring; one under the pointer is only tinted", async () => {
    render(<Combobox aria-label="도시" options={cities} />);
    const input = screen.getByRole("combobox");
    const hl = document.querySelector(".combobox-hl")!;
    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(hl).toHaveAttribute("data-on");
    expect(hl).toHaveAttribute("data-kbd");
    fireEvent.pointerMove(screen.getByRole("option", { name: "부산" }));
    expect(hl).toHaveAttribute("data-on");
    expect(hl).not.toHaveAttribute("data-kbd");
    await userEvent.keyboard("{ArrowDown}");
    expect(hl).toHaveAttribute("data-kbd");
    // Typing makes the first match the one Enter takes: ringed too.
    await userEvent.type(input, "제");
    expect(hl).toHaveAttribute("data-kbd");
  });

  it("an Enter that ends an IME composition (keyCode 229) doesn't pick", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="도시" options={cities} onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "서");
    expect(isOpen()).toBe(true);
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith("서울");
  });

  it("a pick, a clear and the text put back are `input` events on the form, so a shown Field error clears", async () => {
    const onInput = vi.fn((e: { target: EventTarget }) => (e.target as HTMLInputElement).form!.elements.namedItem("city") as HTMLInputElement);
    render(
      <form onInput={onInput}>
        <Field label="도시"><Combobox options={cities} name="city" required /></Field>
        <button>보내기</button>
      </form>,
    );
    const input = screen.getByRole("combobox", { name: "도시" });
    await userEvent.click(screen.getByRole("button", { name: "보내기" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(input);
    onInput.mockClear();
    await userEvent.click(screen.getByRole("option", { name: "세종" }));
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(onInput.mock.results[0]!.value.value).toBe("세종"); // the hidden input already holds the new value
    await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid"));
    onInput.mockClear();
    await userEvent.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  it("a native form reset puts back defaultValue and its text", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <Combobox aria-label="도시" options={cities} name="city" defaultValue="서울" onValueChange={onValueChange} />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>("f");
    const input = screen.getByRole("combobox", { name: "도시" });
    await userEvent.click(input);
    await userEvent.click(screen.getByRole("option", { name: "부산" }));
    expect(new FormData(form).get("city")).toBe("부산");
    act(() => form.reset());
    await waitFor(() => expect(new FormData(form).get("city")).toBe("서울"));
    expect(input).toHaveValue("서울");
    expect(onValueChange).toHaveBeenLastCalledWith("서울");
    // Typed text that was never picked goes too.
    await userEvent.type(input, "{Backspace}{Backspace}세");
    act(() => form.reset());
    await waitFor(() => expect(input).toHaveValue("서울"));
  });

  it("a native reset reaches a controlled one through onValueChange, and one tied by `form` from outside", async () => {
    function Controlled() {
      const [v, setV] = useState<string | null>("부산");
      return <Combobox aria-label="도시" options={cities} name="city" form="f2" value={v} onValueChange={setV} />;
    }
    render(<><form id="f2" data-testid="f2" /><Controlled /></>);
    const form = screen.getByTestId<HTMLFormElement>("f2");
    await userEvent.click(screen.getByRole("combobox", { name: "도시" }));
    await userEvent.click(screen.getByRole("option", { name: "제주" }));
    expect(new FormData(form).get("city")).toBe("제주");
    act(() => form.reset());
    // A controlled one goes back to the value it mounted with, reported through onValueChange.
    await waitFor(() => expect(new FormData(form).get("city")).toBe("부산"));
    expect(screen.getByRole("combobox", { name: "도시" })).toHaveValue("부산");
  });
});

describe("Combobox open state", () => {
  it("uncontrolled: typing opens once; a pick, Escape, Alt+ArrowDown, the chevron and leaving each report once", async () => {
    const onOpenChange = vi.fn();
    render(<><Combobox aria-label="도시" options={cities} onOpenChange={onOpenChange} /><button>다음</button></>);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "ㅅ");
    await userEvent.type(input, "ㅇ");
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
    await userEvent.keyboard("{Enter}");
    expect(isOpen()).toBe(false);
    expect(input).toHaveValue("서울");
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(isOpen()).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(isOpen()).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "목록 열기" }));
    expect(isOpen()).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "목록 열기" }));
    expect(isOpen()).toBe(false);
    await userEvent.click(input);
    // Tab closes on the key, then the blur finds it closed: one report.
    await userEvent.tab();
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false], [true], [false], [true], [false]]);
  });

  it("controlled: a parent that refuses keeps it closed; one that forces it keeps it open", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Combobox aria-label="도시" options={cities} open={false} onOpenChange={onOpenChange} />);
    const input = screen.getByRole("combobox");
    input.focus();
    await userEvent.keyboard("ㅈ");
    expect(isOpen()).toBe(false);
    expect(input).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [true]]);
    onOpenChange.mockClear();
    rerender(<Combobox aria-label="도시" options={cities} open onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(isOpen()).toBe(true);
    await userEvent.click(screen.getByRole("option", { name: "제주" }));
    expect(input).toHaveValue("제주");
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it("a parent's open shows the list under the input and focuses the input, not the list", async () => {
    const onOpenChange = vi.fn();
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>도시 고르기</button>
          <Combobox aria-label="도시" options={cities} open={open} onOpenChange={(o) => { onOpenChange(o); setOpen(o); }} />
        </>
      );
    }
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "도시 고르기" }));
    const input = screen.getByRole("combobox");
    expect(isOpen()).toBe(true);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveFocus();
    expect(options()).toHaveLength(6);
    expect(onOpenChange).not.toHaveBeenCalled();
    // Nothing is highlighted until a key or typing chooses one: ↓ starts on the first option.
    expect(input).not.toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(input).toHaveValue("부산");
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it("defaultOpen opens on mount without reporting it", () => {
    const onOpenChange = vi.fn();
    render(<Combobox aria-label="도시" options={cities} defaultOpen onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("disabled or readOnly: `open` doesn't show it; enabled again, the parent's open does", () => {
    const { rerender } = render(<Combobox aria-label="도시" options={cities} open readOnly />);
    expect(isOpen()).toBe(false);
    rerender(<Combobox aria-label="도시" options={cities} open disabled />);
    expect(isOpen()).toBe(false);
    rerender(<Combobox aria-label="도시" options={cities} open />);
    expect(isOpen()).toBe(true);
  });
});
