import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Editable } from "./Editable.js";
import { Field } from "../form/index.js";
import { LocaleProvider } from "../locale/index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const box = () => screen.getByRole<HTMLInputElement>("textbox");

describe("Editable", () => {
  it("a preview button named by its label and its text; pressing it opens a focused, selected input", async () => {
    const user = userEvent.setup();
    render(<Editable aria-label="프로젝트 이름" defaultValue="Q4 로드맵" data-testid="e" className="mine" />);
    const preview = screen.getByRole("button", { name: "프로젝트 이름 Q4 로드맵" });
    expect(preview).toHaveAccessibleDescription("눌러서 편집");
    expect(screen.getByTestId("e")).toHaveClass("editable", "mine");
    expect(screen.getByTestId("e")).toHaveAttribute("data-state", "preview");
    await user.click(preview);
    const input = box();
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleName("프로젝트 이름");
    expect(input).toHaveValue("Q4 로드맵");
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, "Q4 로드맵".length]);
    expect(screen.getByTestId("e")).toHaveAttribute("data-state", "editing");
  });

  it("Enter confirms: the new text is saved and focus returns to the preview", async () => {
    const user = userEvent.setup();
    const change = vi.fn(), submit = vi.fn();
    render(<Editable aria-label="제목" defaultValue="회의록" onValueChange={change} onSubmit={submit} />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Control>}a{/Control}주간 회의록{Enter}");
    expect(submit).toHaveBeenCalledWith("주간 회의록");
    expect(change).toHaveBeenCalledWith("주간 회의록");
    const preview = screen.getByRole("button", { name: "제목 주간 회의록" });
    expect(preview).toHaveFocus();
  });

  it("Escape cancels: the old text stays, focus returns, and a Dialog around it would not see the key", async () => {
    const user = userEvent.setup();
    const change = vi.fn(), cancel = vi.fn(), outer = vi.fn();
    render(<div onKeyDown={outer}><Editable aria-label="제목" defaultValue="회의록" onValueChange={change} onCancel={cancel} /></div>);
    await user.click(screen.getByRole("button"));
    await user.keyboard("바뀐 글{Escape}");
    expect(change).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalledWith(expect.objectContaining({ key: "Escape" }));
    expect(screen.getByRole("button", { name: "제목 회의록" })).toHaveFocus();
    // Opening again starts from the saved text, not the cancelled draft.
    await user.keyboard("{Enter}");
    expect(box()).toHaveValue("회의록");
  });

  it("leaving the input confirms (focus stays where it went); with submitOnBlur={false} it cancels", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const { rerender } = render(<><Editable aria-label="메모" defaultValue="" onValueChange={change} /><button>다른 곳</button></>);
    await user.click(screen.getByRole("button", { name: /메모/ }));
    await user.keyboard("우유 사기");
    await user.click(screen.getByRole("button", { name: "다른 곳" }));
    expect(change).toHaveBeenCalledWith("우유 사기");
    expect(screen.getByRole("button", { name: "다른 곳" })).toHaveFocus();
    change.mockClear();
    rerender(<><Editable aria-label="메모" defaultValue="" onValueChange={change} submitOnBlur={false} /><button>다른 곳</button></>);
    await user.click(screen.getByRole("button", { name: /메모/ }));
    await user.keyboard(" 그리고 빵");
    await user.click(screen.getByRole("button", { name: "다른 곳" }));
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "메모 우유 사기" })).toBeInTheDocument();
  });

  it("empty: the placeholder shows (in English under LocaleProvider); a string placeholder is the input's too", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Editable aria-label="설명" data-testid="a" />
        <Editable aria-label="제목" placeholder="제목 없음" />
        <LocaleProvider locale="en"><Editable aria-label="Note" /></LocaleProvider>
      </>,
    );
    expect(screen.getByTestId("a")).toHaveAttribute("data-empty");
    expect(screen.getByRole("button", { name: "설명 비어 있음" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Note Empty" })).toHaveAccessibleDescription("Press to edit");
    await user.click(screen.getByRole("button", { name: "제목 제목 없음" }));
    expect(box()).toHaveAttribute("placeholder", "제목 없음");
  });

  it("an unchanged text confirms without calling onSubmit", async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(<Editable aria-label="제목" defaultValue="일정" onSubmit={submit} />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Enter}");
    expect(submit).not.toHaveBeenCalled();
  });

  it("multiline: Enter starts a new line, ⌘/Ctrl+Enter confirms", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Editable aria-label="설명" multiline defaultValue="첫 줄" selectOnFocus={false} onValueChange={change} />);
    await user.click(screen.getByRole("button"));
    expect(box().tagName).toBe("TEXTAREA");
    await user.keyboard("{Enter}둘째 줄");
    expect(change).not.toHaveBeenCalled();
    expect(box()).toHaveValue("첫 줄\n둘째 줄");
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(change).toHaveBeenCalledWith("첫 줄\n둘째 줄");
  });

  it("an IME composition's Enter is the composition's, not a confirm", () => {
    const change = vi.fn();
    render(<Editable aria-label="이름" defaultEditing onValueChange={change} />);
    fireEvent.change(box(), { target: { value: "한" } });
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    expect(box()).toBeInTheDocument();
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(change).toHaveBeenCalledWith("한");
  });

  it("a promise from onSubmit: the new text shows as saving and can't be edited; resolved, it is saved", async () => {
    const user = userEvent.setup();
    let resolve!: () => void;
    const change = vi.fn();
    render(<Editable aria-label="제목" defaultValue="초안" onValueChange={change} onSubmit={() => new Promise<void>((r) => (resolve = r))} data-testid="e" />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Control>}a{/Control}최종안{Enter}");
    const preview = screen.getByRole("button", { name: "제목 최종안" });
    expect(preview).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("e")).toHaveAttribute("data-state", "saving");
    expect(screen.getByRole("status")).toHaveTextContent("저장 중");
    await user.click(preview);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(change).not.toHaveBeenCalled();
    await act(async () => resolve());
    expect(change).toHaveBeenCalledWith("최종안");
    expect(preview).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("a rejected save puts the old text back, announces it and reports the error", async () => {
    const user = userEvent.setup();
    let reject!: (e: Error) => void;
    const change = vi.fn(), failed = vi.fn();
    render(<Editable aria-label="제목" defaultValue="초안" onValueChange={change} onSubmitError={failed} onSubmit={() => new Promise((_, r) => (reject = r))} />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Control>}a{/Control}최종안{Enter}");
    const error = new Error("network");
    await act(async () => reject(error));
    expect(change).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledWith(error, "최종안");
    const preview = screen.getByRole("button", { name: "제목 초안" });
    expect(screen.getByRole("status")).toHaveTextContent("저장하지 못했습니다");
    expect(preview).toHaveAccessibleDescription(/저장하지 못했습니다/);
  });

  it("inside a Field: named by its label, and an invalid text keeps the input open with the message", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <Field label="팀 이름" validate={(v) => v.length < 2 && "두 글자 이상 쓰세요."}>
        <Editable defaultValue="디자인" onValueChange={change} required />
      </Field>,
    );
    const preview = screen.getByRole("button", { name: "팀 이름 디자인" });
    await user.click(preview);
    expect(box()).toHaveAccessibleName("팀 이름");
    await user.keyboard("{Control>}a{/Control}{Backspace}{Enter}");
    expect(box()).toBeInTheDocument();
    expect(box()).toHaveFocus();
    expect(change).not.toHaveBeenCalled();
    expect(box()).toHaveAttribute("aria-invalid", "true");
    await user.keyboard("디");
    await act(async () => void (await new Promise((r) => setTimeout(r))));
    await user.keyboard("{Enter}");
    expect(box()).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    await user.keyboard("자인팀");
    await act(async () => void (await new Promise((r) => setTimeout(r))));
    await user.keyboard("{Enter}");
    expect(change).toHaveBeenCalledWith("디자인팀");
    expect(screen.getByRole("button", { name: "팀 이름 디자인팀" })).toHaveFocus();
  });

  it("controlled value and editing", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState("결제 알림");
      const [editing, setEditing] = useState(false);
      return (
        <>
          <Editable aria-label="알림" value={value} onValueChange={setValue} editing={editing} onEditingChange={setEditing} />
          <button onClick={() => setEditing(true)}>편집</button>
          <output>{value}|{String(editing)}</output>
        </>
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole("button", { name: "편집" }));
    expect(box()).toHaveFocus();
    await user.keyboard("{Control>}a{/Control}일정 알림{Enter}");
    expect(document.querySelector("output")).toHaveTextContent("일정 알림|false");
  });

  it("dblclick mode: a single click doesn't open it, a double-click or Enter does", async () => {
    const user = userEvent.setup();
    render(<Editable aria-label="파일 이름" defaultValue="보고서.pdf" activationMode="dblclick" />);
    const preview = screen.getByRole("button");
    await user.click(preview);
    expect(screen.queryByRole("textbox")).toBeNull();
    await user.dblClick(preview);
    expect(box()).toHaveFocus();
    await user.keyboard("{Escape}");
    await user.keyboard("{Enter}");
    expect(box()).toHaveFocus();
  });

  it("showControls: ✓ confirms and ✕ cancels without the input losing focus first", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Editable aria-label="태그" defaultValue="긴급" showControls onValueChange={change} />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Control>}a{/Control}보통");
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "태그 긴급" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard("{Control>}a{/Control}보통");
    await user.click(screen.getByRole("button", { name: "저장" }));
    expect(change).toHaveBeenCalledWith("보통");
  });

  it("readOnly shows the text without a button; disabled disables the button", () => {
    render(
      <>
        <Editable aria-label="담당" defaultValue="김하나" readOnly />
        <Editable aria-label="상태" defaultValue="진행 중" disabled />
      </>,
    );
    expect(screen.queryByRole("button", { name: /담당/ })).toBeNull();
    expect(screen.getByText("김하나")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "상태 진행 중" })).toBeDisabled();
  });

  it("name: the saved text goes with a form; required and empty, a submit opens the input", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    const { container } = render(
      <form onSubmit={onSubmit}>
        <Editable aria-label="별칭" name="alias" defaultValue="하나" />
        <Editable aria-label="부서" name="team" required />
        <button>보내기</button>
      </form>,
    );
    expect(new FormData(container.querySelector("form")!).get("alias")).toBe("하나");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(box()).toHaveFocus();
    expect(box()).toHaveAttribute("name", "team");
  });
});
