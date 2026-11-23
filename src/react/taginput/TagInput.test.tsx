import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field } from "../form/index.js";
import { TagInput } from "./index.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const chips = () => [...document.querySelectorAll(".tag-input-list .tag-label")].map((t) => t.textContent);

describe("TagInput", () => {
  it("adds with Enter and comma, skips duplicates (any case), and Backspace in the empty input removes the last", async () => {
    const onValueChange = vi.fn();
    render(<Field label="라벨"><TagInput onValueChange={onValueChange} /></Field>);
    const input = screen.getByRole("textbox", { name: "라벨" });
    await userEvent.type(input, "긴급{Enter}문서,다음 주,");
    expect(chips()).toEqual(["긴급", "문서", "다음 주"]);
    expect(input).toHaveValue("");
    expect(screen.getByRole("list", { name: "입력한 항목" })).toBeInTheDocument();
    await userEvent.type(input, "Docs{Enter}docs{Enter}");
    expect(chips()).toEqual(["긴급", "문서", "다음 주", "Docs"]);
    expect(screen.getByRole("status")).toHaveTextContent("Docs은(는) 이미 있습니다");
    await userEvent.keyboard("{Backspace}");
    expect(chips()).toEqual(["긴급", "문서", "다음 주"]);
    expect(onValueChange).toHaveBeenLastCalledWith(["긴급", "문서", "다음 주"]);
    expect(input).toHaveFocus();
    // Backspace in text only edits the text.
    await userEvent.type(input, "ab{Backspace}");
    expect(input).toHaveValue("a");
    expect(chips()).toHaveLength(3);
  });

  it("← from the start walks into the chips; arrows move, Backspace/Delete remove and keep focus nearby", async () => {
    render(<TagInput aria-label="받는 사람" defaultValue={["가", "나", "다", "라"]} />);
    const input = screen.getByRole("textbox");
    input.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "라 삭제" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("button", { name: "나 삭제" })).toHaveFocus();
    await userEvent.keyboard("{Delete}");
    expect(chips()).toEqual(["가", "다", "라"]);
    expect(screen.getByRole("button", { name: "다 삭제" })).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    expect(chips()).toEqual(["가", "라"]);
    expect(screen.getByRole("button", { name: "가 삭제" })).toHaveFocus();
    await userEvent.keyboard("{Home}{ArrowRight}");
    expect(screen.getByRole("button", { name: "라 삭제" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{Escape}");
    expect(input).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "가 삭제" }));
    expect(chips()).toEqual(["라"]);
    expect(input).toHaveFocus();
  });

  it("a pasted list adds every item; Enter mid-composition is the IME's", async () => {
    render(<TagInput aria-label="태그" />);
    const input = screen.getByRole("textbox");
    fireEvent.paste(input, { clipboardData: { getData: () => "회의, 출장\n교육,,회의" } });
    expect(chips()).toEqual(["회의", "출장", "교육"]);
    fireEvent.change(input, { target: { value: "휴가" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(chips()).toHaveLength(3);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(chips()).toEqual(["회의", "출장", "교육", "휴가"]);
  });

  it("suggestions: a combobox list that hides chosen ones; ↓ Enter adds one", async () => {
    render(<TagInput aria-label="기술" suggestions={["디자인", "디자인 시스템", "데이터 분석"]} defaultValue={["디자인"]} />);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "ㄷ");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["디자인 시스템", "데이터 분석"]);
    // Nothing is highlighted until the arrows go in, so Enter would add the text as typed.
    expect(input).not.toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(chips()).toEqual(["디자인", "데이터 분석"]);
    expect(input).toHaveValue("");
    await userEvent.type(input, "없음");
    expect(document.querySelector(".combobox-list")!.matches(":popover-open")).toBe(false);
  });

  it("submits one value per tag under its name; required wants at least one", () => {
    const { container, rerender } = render(<form><TagInput aria-label="t" name="tags" defaultValue={["a", "b"]} required /></form>);
    const form = container.querySelector("form")!;
    expect(new FormData(form).getAll("tags")).toEqual(["a", "b"]);
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-required", "true");
    expect(form.checkValidity()).toBe(true);
    rerender(<form><TagInput aria-label="t" name="tags" value={[]} required /></form>);
    expect(form.checkValidity()).toBe(false);
  });
});
