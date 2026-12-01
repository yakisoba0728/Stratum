import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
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

  it("right to left: → from the start walks into the chips, and the arrows are mirrored", async () => {
    render(<div dir="rtl"><TagInput aria-label="받는 사람" defaultValue={["가", "나", "다"]} /></div>);
    const input = screen.getByRole("textbox");
    input.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "다 삭제" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "나 삭제" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(input).toHaveFocus();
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

  it("max: at the limit the input is read-only and described by a note; removing a chip lifts it; a paste stops at the limit", async () => {
    const onValueChange = vi.fn();
    render(<Field label="라벨"><TagInput max={3} defaultValue={["회의"]} onValueChange={onValueChange} /></Field>);
    const input = screen.getByRole("textbox", { name: "라벨" });
    await userEvent.type(input, "출장{Enter}");
    expect(input).not.toHaveAttribute("readonly");
    expect(input).not.toHaveAccessibleDescription(/최대/);
    await userEvent.type(input, "교육{Enter}");
    expect(chips()).toEqual(["회의", "출장", "교육"]);
    expect(input).toHaveAttribute("readonly");
    expect(input).toHaveAccessibleDescription("최대 3개까지 입력할 수 있습니다.");
    expect(screen.getByRole("status")).toHaveTextContent("교육 추가함. 최대 3개까지 입력할 수 있습니다.");
    await userEvent.type(input, "휴가");
    expect(input).toHaveValue("");
    // Backspace still removes, and the input opens again.
    await userEvent.keyboard("{Backspace}");
    expect(chips()).toEqual(["회의", "출장"]);
    expect(input).not.toHaveAttribute("readonly");
    // A pasted list fills the last place; the rest waits in the input (editable), nothing is lost.
    fireEvent.paste(input, { clipboardData: { getData: () => "휴가, 세미나, 워크숍" } });
    expect(chips()).toEqual(["회의", "출장", "휴가"]);
    expect(onValueChange).toHaveBeenLastCalledWith(["회의", "출장", "휴가"]);
    expect(input).toHaveValue("세미나, 워크숍");
    expect(input).not.toHaveAttribute("readonly");
    expect(input).toHaveAccessibleDescription("최대 3개까지 입력할 수 있습니다.");
  });

  it("validate: a refused value stays in the input with its reason as an error; editing clears it; pasted items are checked one by one", async () => {
    const email = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || "이메일 주소 형식이 아닙니다.";
    const onValueChange = vi.fn();
    function Controlled() {
      const [v, setV] = useState<string[]>([]);
      return <TagInput aria-label="받는 사람" value={v} onValueChange={(t) => (onValueChange(t), setV(t))} validate={email} />;
    }
    render(<Controlled />);
    const input = screen.getByRole("textbox");
    await userEvent.type(input, "minji{Enter}");
    expect(chips()).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input).toHaveValue("minji");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("이메일 주소 형식이 아닙니다.");
    expect(screen.getByRole("alert")).toHaveTextContent("이메일 주소 형식이 아닙니다.");
    await userEvent.type(input, "@example.com");
    expect(input).not.toHaveAttribute("aria-invalid");
    await userEvent.keyboard("{Enter}");
    expect(chips()).toEqual(["minji@example.com"]);
    // A comma refuses the same way: the text stays.
    await userEvent.type(input, "없는주소,");
    expect(input).toHaveValue("없는주소");
    expect(input).toHaveAttribute("aria-invalid", "true");
    await userEvent.clear(input);
    fireEvent.paste(input, { clipboardData: { getData: () => "a@b.co, 틀림, c@d.co" } });
    expect(chips()).toEqual(["minji@example.com", "a@b.co", "c@d.co"]);
    expect(onValueChange).toHaveBeenLastCalledWith(["minji@example.com", "a@b.co", "c@d.co"]);
    expect(input).toHaveValue("틀림");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("validate: several refused items left in the input are edited as text; only a new comma or Enter checks them again", async () => {
    const onValueChange = vi.fn();
    const email = (v: string) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(v) || "이메일 주소 형식이 아닙니다.";
    render(<TagInput aria-label="받는 사람" validate={email} onValueChange={onValueChange} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    input.focus();
    await userEvent.paste("a@b.co, bad1, bad2");
    expect(input).toHaveValue("bad1, bad2");
    expect(input).toHaveAttribute("aria-invalid", "true");
    // Fixing the first: "bad1@x.co" passes the check on the way to "bad1@x.com", but isn't added mid-edit.
    await userEvent.type(input, "@x.co", { initialSelectionStart: 4, initialSelectionEnd: 4 });
    expect(input).toHaveValue("bad1@x.co, bad2");
    expect(onValueChange).toHaveBeenCalledTimes(1); // only the paste's a@b.co
    expect(input).not.toHaveAttribute("aria-invalid");
    await userEvent.type(input, "m", { initialSelectionStart: 9, initialSelectionEnd: 9 });
    await userEvent.keyboard("{End},");
    expect(chips()).toEqual(["a@b.co", "bad1@x.com"]);
    expect(input).toHaveValue("bad2");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("readOnly: neither Backspace, the chips' buttons nor a paste change the tags", async () => {
    const onValueChange = vi.fn();
    render(<TagInput aria-label="태그" defaultValue={["회의", "출장"]} readOnly onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox");
    input.focus();
    await userEvent.keyboard("{Backspace}");
    expect(screen.getByRole("button", { name: "출장 삭제" })).toBeDisabled();
    fireEvent.paste(input, { clipboardData: { getData: () => "교육, 휴가" } });
    expect(chips()).toEqual(["회의", "출장"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("statusLabel words the suggestion count", async () => {
    render(<TagInput aria-label="Skills" suggestions={["Design", "Design system"]} statusLabel={(n) => `${n} suggestions`} />);
    await userEvent.type(screen.getByRole("combobox"), "des");
    expect(screen.getByRole("status")).toHaveTextContent("2 suggestions");
  });

  it("without max or validate no extra rows are drawn", () => {
    const { container } = render(<TagInput aria-label="t" />);
    expect(container.querySelector(".field-reveal")).toBeNull();
  });

  it("a native form reset puts back defaultValue and clears the text", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <TagInput aria-label="태그" name="tag" defaultValue={["긴급"]} onValueChange={onValueChange} />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>("f");
    const input = screen.getByRole("textbox", { name: "태그" });
    await userEvent.type(input, "문서{Enter}다음");
    expect(new FormData(form).getAll("tag")).toEqual(["긴급", "문서"]);
    act(() => form.reset());
    await waitFor(() => expect(chips()).toEqual(["긴급"]));
    expect(onValueChange).toHaveBeenLastCalledWith(["긴급"]);
    expect(input).toHaveValue("");
    expect(new FormData(form).getAll("tag")).toEqual(["긴급"]);
  });

  it("a native reset reaches one tied to a form outside it by `form`, controlled too, and required blocks that form", async () => {
    function Controlled() {
      const [tags, setTags] = useState<string[]>([]);
      return <TagInput aria-label="태그" name="tag" form="f2" required value={tags} onValueChange={setTags} />;
    }
    render(<><form id="f2" data-testid="f2" /><Controlled /></>);
    const form = screen.getByTestId<HTMLFormElement>("f2");
    expect(form.checkValidity()).toBe(false);
    await userEvent.type(screen.getByRole("textbox", { name: "태그" }), "결제{Enter}");
    expect(new FormData(form).getAll("tag")).toEqual(["결제"]);
    expect(form.checkValidity()).toBe(true);
    act(() => form.reset());
    await waitFor(() => expect(chips()).toEqual([]));
    expect(new FormData(form).getAll("tag")).toEqual([]);
  });

  it("a controlled one goes back on a native reset to the tags it mounted with, through onValueChange", async () => {
    function Controlled() {
      const [tags, setTags] = useState(["긴급"]);
      return <form data-testid="f"><TagInput aria-label="태그" name="tag" value={tags} onValueChange={setTags} /></form>;
    }
    render(<Controlled />);
    const form = screen.getByTestId<HTMLFormElement>("f");
    await userEvent.type(screen.getByRole("textbox", { name: "태그" }), "결제{Enter}");
    expect(new FormData(form).getAll("tag")).toEqual(["긴급", "결제"]);
    act(() => form.reset());
    await waitFor(() => expect(chips()).toEqual(["긴급"]));
    expect(new FormData(form).getAll("tag")).toEqual(["긴급"]);
  });
});
