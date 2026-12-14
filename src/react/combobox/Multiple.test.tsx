// Option groups and `multiple` (Combobox.test.tsx covers single selection).
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field } from "../form/index.js";
import { Combobox } from "./index.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const cities = ["서울", "부산", "수원", "세종", "전주", "제주"].map((c) => ({ value: c, label: c }));
const teams = [
  { value: "plan", label: "기획", group: "제품" },
  { value: "design", label: "디자인", group: "제품" },
  { value: "be", label: "백엔드", group: "개발" },
  { value: "fe", label: "프런트엔드", group: "개발" },
  { value: "ops", label: "운영", group: "제품" }, // gathered into 제품, after 디자인
  { value: "all", label: "전체 공지" }, // ungrouped: listed first
];
const list = () => document.querySelector<HTMLElement>(".combobox-list")!;
const isOpen = () => list().matches(":popover-open");
const options = () => screen.queryAllByRole("option").map((o) => o.textContent);
const activeText = (input: HTMLElement) => document.getElementById(input.getAttribute("aria-activedescendant") ?? "")?.textContent ?? null;
const chipNames = () => [...document.querySelectorAll(".combobox-chips .tag-label")].map((c) => c.textContent);
const headingOf = (g: HTMLElement) => document.getElementById(g.getAttribute("aria-labelledby")!)!;

describe("Combobox placement", () => {
  // jsdom has no layout: the box spans 100–400px; the list is as wide as its inline width (else a narrower 50px, as a
  // measured copy without that width would be).
  it("lines the list up under the box in RTL too, at the box's width", async () => {
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("combobox") ? DOMRect.fromRect({ x: 100, y: 20, width: 300, height: 36 }) : DOMRect.fromRect();
    });
    const width = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("combobox")) return 300;
      if (this.classList.contains("combobox-list")) return parseFloat(this.style.width) || 50;
      return 0;
    });
    try {
      for (const dir of ["ltr", "rtl"]) {
        const { unmount } = render(<div dir={dir}><Combobox aria-label="도시" options={cities} /></div>);
        await userEvent.click(screen.getByRole("combobox"));
        expect(isOpen()).toBe(true);
        expect(list().style.width).toBe("300px");
        expect(list().style.left).toBe("100px");
        unmount();
      }
    } finally {
      rect.mockRestore();
      width.mockRestore();
    }
  });
});

describe("Combobox option groups", () => {
  it("lists each group under a heading that names it; ungrouped options come first", async () => {
    render(<Combobox aria-label="팀" options={teams} />);
    await userEvent.click(screen.getByRole("combobox"));
    const groups = screen.getAllByRole("group");
    expect(groups.map((g) => headingOf(g).textContent)).toEqual(["제품", "개발"]);
    expect(screen.getByRole("group", { name: "제품" })).toBe(groups[0]);
    expect(options()).toEqual(["전체 공지", "기획", "디자인", "운영", "백엔드", "프런트엔드"]);
    // The heading is inside its group and is no option.
    expect(headingOf(groups[1]!).closest("[role=group]")).toBe(groups[1]);
    expect(headingOf(groups[1]!)).toHaveAttribute("role", "presentation");
    expect(within(groups[0]!).getAllByRole("option").map((o) => o.textContent)).toEqual(["기획", "디자인", "운영"]);
  });

  it("the keys pass over the headings in the order shown, wrapping; Enter picks across groups", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="팀" options={teams} onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(activeText(input)).toBe("전체 공지");
    const seen: (string | null)[] = [];
    for (let i = 0; i < 6; i++) {
      await userEvent.keyboard("{ArrowDown}");
      seen.push(activeText(input));
    }
    expect(seen).toEqual(["기획", "디자인", "운영", "백엔드", "프런트엔드", "전체 공지"]);
    await userEvent.keyboard("{ArrowUp}");
    expect(activeText(input)).toBe("프런트엔드");
    await userEvent.keyboard("{Home}");
    expect(activeText(input)).toBe("전체 공지");
    await userEvent.keyboard("{End}{ArrowUp}{ArrowUp}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("ops");
    expect(input).toHaveValue("운영");
  });

  it("filtering hides a group with nothing left; the highlight lands on the first match", async () => {
    render(<Combobox aria-label="팀" options={teams} />);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "엔드");
    expect(screen.getAllByRole("group").map((g) => headingOf(g).textContent)).toEqual(["개발"]);
    expect(options()).toEqual(["백엔드", "프런트엔드"]);
    expect(activeText(input)).toBe("백엔드");
    expect(document.querySelector(".combobox-hl")).toHaveAttribute("data-on");
    await userEvent.clear(input);
    await userEvent.type(input, "ㄱㅎ");
    expect(screen.getAllByRole("group").map((g) => headingOf(g).textContent)).toEqual(["제품"]);
    expect(options()).toEqual(["기획"]);
  });

  it("a flat list renders no groups and no multiselectable listbox", async () => {
    render(<Combobox aria-label="도시" options={cities} />);
    await userEvent.click(screen.getByRole("combobox"));
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getByRole("listbox")).not.toHaveAttribute("aria-multiselectable");
  });
});

describe("Combobox multiple", () => {
  it("a pick toggles the option, clears the text, keeps the list open on it and announces it", async () => {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(<Combobox multiple aria-label="도시" options={cities} onValueChange={onValueChange} onOpenChange={onOpenChange} placeholder="도시 이름" />);
    const input = screen.getByRole("combobox");
    expect(input).toHaveAttribute("placeholder", "도시 이름");
    await userEvent.type(input, "ㅈㅈ");
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["제주"]);
    expect(input).toHaveValue("");
    expect(isOpen()).toBe(true);
    expect(options()).toHaveLength(6); // the cleared text lists everything again
    expect(activeText(input)).toBe("제주"); // the highlight stays on the picked option
    expect(screen.getByRole("option", { name: "제주" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "서울" })).toHaveAttribute("aria-selected", "false");
    expect(chipNames()).toEqual(["제주"]);
    expect(screen.getByRole("list", { name: "선택한 항목" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "제주 선택 해제" })).toBeInTheDocument();
    expect(input).not.toHaveAttribute("placeholder");
    expect(screen.getByRole("status")).toHaveTextContent("제주 선택함");
    // A click adds another; Enter on a chosen one removes it. The list never closed.
    await userEvent.click(screen.getByRole("option", { name: "부산" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["제주", "부산"]);
    expect(input).toHaveFocus();
    expect(activeText(input)).toBe("부산");
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["제주"]);
    expect(screen.getByRole("status")).toHaveTextContent("부산 선택 해제함");
    expect(isOpen()).toBe(true);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it("Backspace in the empty input removes the last chip; × removes its own; ← walks into the chips", async () => {
    const onValueChange = vi.fn();
    render(<Combobox multiple aria-label="도시" options={cities} defaultValue={["서울", "부산", "수원"]} onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    expect(chipNames()).toEqual(["서울", "부산", "수원"]);
    await userEvent.type(input, "세");
    await userEvent.keyboard("{Backspace}"); // deletes the text, not a chip
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith(["서울", "부산"]);
    expect(input).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("수원 선택 해제함");
    await userEvent.click(screen.getByRole("button", { name: "서울 선택 해제" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["부산"]);
    expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "부산 선택 해제" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{Delete}");
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(input).toHaveFocus();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("in a right-to-left page → walks into the chips", async () => {
    render(<div dir="rtl"><Combobox multiple aria-label="도시" options={cities} defaultValue={["서울", "부산"]} /></div>);
    const input = screen.getByRole("combobox");
    input.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "부산 선택 해제" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "서울 선택 해제" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(input).toHaveFocus();
  });

  it("Escape closes the list, then clears the text, never the chips; leaving clears leftover text", async () => {
    const onValueChange = vi.fn();
    render(<><Combobox multiple aria-label="도시" options={cities} defaultValue={["서울"]} onValueChange={onValueChange} /><button>다음</button></>);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "부");
    await userEvent.keyboard("{Escape}");
    expect(isOpen()).toBe(false);
    expect(input).toHaveValue("부");
    await userEvent.keyboard("{Escape}");
    expect(input).toHaveValue("");
    await userEvent.keyboard("{Escape}");
    expect(chipNames()).toEqual(["서울"]);
    await userEvent.type(input, "수");
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(input).toHaveValue("");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("keys pressed before the browser's queued toggle event see the list as it is: shown by typing, hidden by Escape", () => {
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
      const { unmount } = render(<Combobox multiple aria-label="도시" options={cities} />);
      let input = screen.getByRole("combobox");
      input.focus();
      // Nothing matches: the Enter right after typing is kept from submitting the form mid-search.
      fireEvent.change(input, { target: { value: "없는 도시" } });
      expect(isOpen()).toBe(true);
      expect(held).toHaveLength(1);
      expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
      unmount();

      only = "closed";
      render(<Combobox multiple aria-label="도시" options={cities} />);
      input = screen.getByRole("combobox");
      input.focus();
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(isOpen()).toBe(true);
      fireEvent.keyDown(input, { key: "Escape" });
      expect(isOpen()).toBe(false);
      // The list is gone (its toggle event still queued): the next Enter is the form's.
      expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true);
    } finally {
      window.removeEventListener("toggle", hold, true);
    }
  });

  it("controlled: shows the parent's values, and chips keep their labels when async options change", async () => {
    const all = [{ value: "u1", label: "김민지" }, { value: "u2", label: "박서연" }, { value: "u3", label: "이도윤" }];
    function Host() {
      const [v, setV] = useState<string[]>(["u1"]);
      const [text, setText] = useState("");
      const hits = text ? all.filter((o) => o.label.includes(text)) : all.slice(0, 1);
      return (
        <>
          <Combobox multiple aria-label="담당자" options={hits} filter={false} inputValue={text} onInputChange={setText} value={v} onValueChange={setV} />
          <output data-testid="v">{v.join(",")}</output>
        </>
      );
    }
    render(<Host />);
    const input = screen.getByRole("combobox");
    expect(chipNames()).toEqual(["김민지"]);
    await userEvent.type(input, "박");
    expect(options()).toEqual(["박서연"]);
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("v")).toHaveTextContent("u1,u2");
    expect(input).toHaveValue("");
    // 박서연 is no longer among the options, but its chip still says so.
    expect(options()).toEqual(["김민지"]);
    expect(chipNames()).toEqual(["김민지", "박서연"]);
  });

  it("submits one hidden input per value; a native reset brings back defaultValue", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <Combobox multiple aria-label="도시" options={cities} name="city" defaultValue={["부산"]} onValueChange={onValueChange} />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>("f");
    const input = screen.getByRole("combobox");
    expect(new FormData(form).getAll("city")).toEqual(["부산"]);
    await userEvent.click(input);
    await userEvent.click(screen.getByRole("option", { name: "서울" }));
    await userEvent.click(screen.getByRole("option", { name: "세종" }));
    expect(new FormData(form).getAll("city")).toEqual(["부산", "서울", "세종"]);
    expect(form.querySelectorAll("input[type=hidden]")).toHaveLength(3);
    await userEvent.type(input, "전");
    act(() => form.reset());
    await waitFor(() => expect(chipNames()).toEqual(["부산"]));
    expect(onValueChange).toHaveBeenLastCalledWith(["부산"]);
    expect(input).toHaveValue("");
    expect(new FormData(form).getAll("city")).toEqual(["부산"]);
  });

  it("a controlled one goes back on a native reset to the values it mounted with, through onValueChange", async () => {
    function Controlled() {
      const [v, setV] = useState(["부산"]);
      return <Combobox multiple aria-label="도시" options={cities} name="city" value={v} onValueChange={setV} />;
    }
    render(<form data-testid="f"><Controlled /></form>);
    const form = screen.getByTestId<HTMLFormElement>("f");
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(screen.getByRole("option", { name: "서울" }));
    expect(new FormData(form).getAll("city")).toEqual(["부산", "서울"]);
    act(() => form.reset());
    await waitFor(() => expect(chipNames()).toEqual(["부산"]));
    expect(new FormData(form).getAll("city")).toEqual(["부산"]);
  });

  it("tied to a form outside it by `form`: the reset reaches it, and required blocks that form", async () => {
    render(
      <>
        <form id="f2" data-testid="f2" />
        <Combobox multiple aria-label="도시" options={cities} name="city" form="f2" defaultValue={["부산"]} />
        <form id="f3" data-testid="f3" />
        <Combobox multiple aria-label="담당 지역" options={cities} form="f3" required />
      </>,
    );
    const form = screen.getByTestId<HTMLFormElement>("f2");
    await userEvent.click(screen.getByRole("combobox", { name: "도시" }));
    await userEvent.click(screen.getByRole("option", { name: "서울" }));
    expect(new FormData(form).getAll("city")).toEqual(["부산", "서울"]);
    act(() => form.reset());
    await waitFor(() => expect(new FormData(form).getAll("city")).toEqual(["부산"]));
    expect(screen.getByTestId<HTMLFormElement>("f3").checkValidity()).toBe(false);
  });

  it("required asks for a value, not for text; each change is an `input` on the form", async () => {
    const onInput = vi.fn();
    render(
      <form onInput={onInput}>
        <Field label="도시"><Combobox multiple options={cities} name="city" required /></Field>
      </form>,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox", { name: "도시" });
    expect(input).not.toHaveAttribute("required");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input.validationMessage).toBe("하나 이상 선택하세요.");
    await userEvent.click(input);
    onInput.mockClear();
    await userEvent.click(screen.getByRole("option", { name: "수원" }));
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(input.validity.valid).toBe(true);
    await userEvent.keyboard("{Backspace}");
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(input.validity.valid).toBe(false);
  });

  it("readOnly and disabled change nothing: no list, no Backspace, the × buttons disabled", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Combobox multiple aria-label="도시" options={cities} defaultValue={["서울", "부산"]} readOnly onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox");
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}{Enter}{Backspace}");
    expect(isOpen()).toBe(false);
    expect(chipNames()).toEqual(["서울", "부산"]);
    expect(screen.getByRole("button", { name: "서울 선택 해제" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "목록 열기" })).toBeDisabled();
    rerender(<Combobox multiple aria-label="도시" options={cities} defaultValue={["서울", "부산"]} disabled open onValueChange={onValueChange} />);
    expect(isOpen()).toBe(false);
    expect(input).toBeDisabled();
    expect(screen.getByRole("button", { name: "부산 선택 해제" })).toBeDisabled();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("labels and messages can be replaced", async () => {
    render(
      <Combobox
        multiple
        aria-label="City"
        options={cities}
        defaultValue={["서울"]}
        removeLabel={(l) => `Remove ${l}`}
        addedMessage={(l) => `${l} added`}
        removedMessage={(l) => `${l} removed`}
        listLabel="Chosen"
        openLabel="Show"
      />,
    );
    expect(screen.getByRole("list", { name: "Chosen" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    await userEvent.click(screen.getByRole("option", { name: "부산" }));
    expect(screen.getByRole("status")).toHaveTextContent("부산 added");
    await userEvent.click(screen.getByRole("button", { name: "Remove 서울" }));
    expect(screen.getByRole("status")).toHaveTextContent("서울 removed");
  });

  it("groups work with multiple: headings skipped, chosen options checked within their groups", async () => {
    render(<Combobox multiple aria-label="팀" options={teams} defaultValue={["be"]} />);
    const input = screen.getByRole("combobox");
    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(activeText(input)).toBe("백엔드"); // opens on the chosen option
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(within(screen.getByRole("group", { name: "개발" })).getAllByRole("option", { selected: true }).map((o) => o.textContent)).toEqual(["백엔드", "프런트엔드"]);
    expect(chipNames()).toEqual(["백엔드", "프런트엔드"]);
  });

  it("types: single keeps string | null, multiple takes string[]", () => {
    const one = (v: string | null) => v;
    const many = (v: string[]) => v;
    const els = [
      <Combobox key="1" aria-label="a" options={cities} value="서울" onValueChange={(v) => one(v)} />,
      <Combobox key="2" aria-label="a" options={cities} multiple value={["서울"]} onValueChange={(v) => many(v)} />,
      // @ts-expect-error a single value can't be an array
      <Combobox key="3" aria-label="a" options={cities} value={["서울"]} />,
      // @ts-expect-error multiple values must be an array
      <Combobox key="4" aria-label="a" options={cities} multiple value="서울" />,
      // @ts-expect-error free text is single-only
      <Combobox key="5" aria-label="a" options={cities} multiple allowCustom />,
    ];
    expect(els).toHaveLength(5);
  });

  it("server-renders and hydrates without a mismatch (chips, groups, hidden inputs)", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const el = <Combobox multiple aria-label="팀" options={teams} defaultValue={["plan", "fe"]} name="team" defaultOpen />;
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("document", undefined);
    let html = "";
    try {
      html = renderToString(el);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(html).toContain("프런트엔드");
    expect(html).toContain('aria-multiselectable="true"');
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const errors: string[] = [];
    const error = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void errors.push(a.map(String).join(" ")));
    const root = await act(async () => hydrateRoot(container, el, { onRecoverableError: (e) => void errors.push(String(e)) }));
    error.mockRestore();
    expect(errors).toEqual([]);
    expect(container.querySelectorAll("input[type=hidden][name=team]")).toHaveLength(2);
    await act(async () => root.unmount());
    container.remove();
  });
});
