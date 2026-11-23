import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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
});
