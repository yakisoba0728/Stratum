import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { ConfirmDialog, Dialog, DialogClose } from ".";
import { topModal } from "../internal/layers.js";
import { Popover } from "../popover/index.js";
import { installPopoverShim } from "../popover/test-popover.js";

// jsdom has no modal <dialog>: give it just enough (open attribute, close event).
beforeAll(() => {
  document.documentElement.dataset.motion = "reduce";
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

function Harness({ initial = false, ...props }: { initial?: boolean } & Partial<React.ComponentProps<typeof ConfirmDialog>>) {
  const [open, setOpen] = useState(initial);
  return (
    <>
      <button onClick={() => setOpen(true)}>열기</button>
      <ConfirmDialog title="파일을 지울까요?" description="휴지통으로 옮깁니다." confirmLabel="지우기" {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

describe("Dialog", () => {
  it("names and describes itself from its parts and registers as the top modal while open", () => {
    const { rerender } = render(
      <Dialog open onOpenChange={() => {}}>
        <Dialog.Body><Dialog.Title>팀원 초대</Dialog.Title><Dialog.Description>링크는 7일 동안 유효합니다.</Dialog.Description></Dialog.Body>
      </Dialog>,
    );
    const d = screen.getByRole("dialog", { name: "팀원 초대" });
    expect(d).toHaveAccessibleDescription("링크는 7일 동안 유효합니다.");
    expect(d).toHaveAttribute("open");
    expect(topModal()).toBe(d);
    rerender(<Dialog open={false} onOpenChange={() => {}}><Dialog.Body /></Dialog>);
    expect(d).not.toHaveAttribute("open");
    expect(topModal()).toBeNull();
  });

  it("asks to close on Escape, but refuses when not dismissible", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Dialog open onOpenChange={onOpenChange}><Dialog.Body><Dialog.Title>설정</Dialog.Title></Dialog.Body></Dialog>);
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    rerender(<Dialog open dismissible={false} onOpenChange={onOpenChange}><Dialog.Body><Dialog.Title>설정</Dialog.Title></Dialog.Body></Dialog>);
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("syncs a native close (form method=dialog) back to the parent", () => {
    const onOpenChange = vi.fn();
    render(<Dialog open onOpenChange={onOpenChange}><Dialog.Body><Dialog.Title>알림</Dialog.Title></Dialog.Body></Dialog>);
    act(() => (screen.getByRole("dialog") as HTMLDialogElement).close());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("a native close the parent doesn't take up is undone: still open, still the top modal, scroll still locked", async () => {
    const onOpenChange = vi.fn();
    render(<Dialog open onOpenChange={onOpenChange}><Dialog.Body><Dialog.Title>알림</Dialog.Title></Dialog.Body></Dialog>);
    const d = screen.getByRole("dialog") as HTMLDialogElement;
    act(() => d.close());
    expect(onOpenChange).toHaveBeenCalledWith(false);
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(d).toHaveAttribute("open");
    expect(topModal()).toBe(d);
    expect(document.documentElement.style.overflow).toBe("hidden");
  });

  it("a native close of a dialog that isn't dismissible is undone at once and never reported", () => {
    const onOpenChange = vi.fn();
    render(<Dialog open dismissible={false} onOpenChange={onOpenChange}><Dialog.Body><Dialog.Title>업로드 중</Dialog.Title></Dialog.Body></Dialog>);
    const d = screen.getByRole("dialog") as HTMLDialogElement;
    act(() => d.close());
    expect(d).toHaveAttribute("open");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("a <form method=dialog> asks to close (refused when not dismissible, or when the form prevents it); the button's value is returnValue", async () => {
    const onOpenChange = vi.fn();
    const ui = (dismissible: boolean, onSubmit?: (e: React.FormEvent) => void) => (
      <Dialog open dismissible={dismissible} onOpenChange={onOpenChange}>
        <form method="dialog" onSubmit={onSubmit}>
          <Dialog.Body><Dialog.Title>공유</Dialog.Title></Dialog.Body>
          <Dialog.Actions><button value="share">공유하기</button></Dialog.Actions>
        </form>
      </Dialog>
    );
    const { rerender } = render(ui(false));
    const d = screen.getByRole("dialog") as HTMLDialogElement;
    await userEvent.click(screen.getByRole("button", { name: "공유하기" }));
    expect(d).toHaveAttribute("open");
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(ui(true, (e) => e.preventDefault()));
    await userEvent.click(screen.getByRole("button", { name: "공유하기" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(ui(true));
    await userEvent.click(screen.getByRole("button", { name: "공유하기" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(d.returnValue).toBe("share");
    // The parent kept it open: it is still showing.
    expect(d).toHaveAttribute("open");
  });

  it("focuses the first marked control that can take focus: one in a closed popover earlier on doesn't shadow it", () => {
    installPopoverShim();
    // A date picker before the field is the common case: its closed calendar marks today's day with data-autofocus.
    render(
      <Dialog defaultOpen aria-label="일정">
        <Dialog.Body>
          <Popover aria-label="날짜" trigger={<button>날짜</button>} content={<button data-autofocus>15</button>} />
          <input aria-label="제목" data-autofocus />
        </Dialog.Body>
      </Dialog>,
    );
    expect(screen.getByRole("textbox", { name: "제목" })).toHaveFocus();
  });
});

describe("ConfirmDialog", () => {
  it("is an alertdialog that focuses cancel, confirms and returns focus to the opener", async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const opener = screen.getByRole("button", { name: "열기" });
    await userEvent.click(opener);
    const d = screen.getByRole("alertdialog", { name: "파일을 지울까요?" });
    expect(d).toHaveAccessibleDescription("휴지통으로 옮깁니다.");
    expect(screen.getByRole("button", { name: "취소" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "지우기" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(d).not.toHaveAttribute("open");
    expect(opener).toHaveFocus();
  });

  it("gates confirm on the exact phrase; a wrong Enter marks the field invalid", async () => {
    const onConfirm = vi.fn();
    render(<Harness initial tone="danger" requireText="launch-site" onConfirm={onConfirm} />);
    const field = screen.getByRole("textbox", { name: /launch-site/ });
    const ok = screen.getByRole("button", { name: "지우기" });
    expect(field).toHaveFocus();
    expect(ok).toBeDisabled();
    await userEvent.type(field, "launch{Enter}");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("입력한 문구가 일치하지 않습니다.");
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.type(field, "-site");
    expect(field).not.toHaveAttribute("aria-invalid");
    expect(ok).toBeEnabled();
    await userEvent.type(field, "{Enter}");
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("stays open and busy while the promise runs, refuses Escape, then swaps to the success content", async () => {
    let finish!: () => void;
    const onConfirm = () => new Promise<void>((r) => (finish = r));
    render(<Harness initial onConfirm={onConfirm} busyLabel="지우는 중…" success={{ title: "지웠습니다", description: "휴지통에서 30일 동안 보관합니다." }} />);
    await userEvent.click(screen.getByRole("button", { name: "지우기" }));
    const d = screen.getByRole("alertdialog");
    expect(d).toHaveAttribute("aria-busy", "true");
    // Busy, not disabled: the pressed button keeps focus.
    expect(screen.getByRole("button", { name: "지우는 중…" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "지우는 중…" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "취소" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(d).toHaveAttribute("open");
    await act(async () => finish());
    expect(await screen.findByRole("alertdialog", { name: "지웠습니다" })).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("button", { name: "완료" })).toHaveFocus();
    // Focus stays inside the same dialog, so the button carries the new title and description.
    expect(screen.getByRole("button", { name: "완료" })).toHaveAccessibleDescription("지웠습니다 휴지통에서 30일 동안 보관합니다.");
  });

  it("an onConfirm still running from an earlier opening leaves the next opening alone", async () => {
    const runs: Array<{ finish: () => void; fail: (e: Error) => void }> = [];
    const onConfirm = () => new Promise<void>((finish, fail) => runs.push({ finish, fail }));
    function Reopen() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(false)}>닫기</button>
          <button onClick={() => setOpen(true)}>열기</button>
          <ConfirmDialog title="결제를 취소할까요?" confirmLabel="취소하기" open={open} onOpenChange={setOpen} onConfirm={onConfirm} />
        </>
      );
    }
    render(<Reopen />);
    await userEvent.click(screen.getByRole("button", { name: "취소하기" }));
    const d = screen.getByRole("alertdialog", { hidden: true });
    // The parent closes it mid-run (say, a route change) and opens it again.
    act(() => screen.getByRole("button", { name: "닫기", hidden: true }).click());
    act(() => screen.getByRole("button", { name: "열기", hidden: true }).click());
    expect(d).toHaveAttribute("open");
    expect(d).not.toHaveAttribute("aria-busy");
    await act(async () => runs[0].finish());
    expect(d).toHaveAttribute("open");
    // A late failure doesn't show its error on the next opening either.
    await userEvent.click(screen.getByRole("button", { name: "취소하기" }));
    act(() => screen.getByRole("button", { name: "닫기", hidden: true }).click());
    act(() => screen.getByRole("button", { name: "열기", hidden: true }).click());
    await act(async () => runs[1].fail(new Error("늦은 실패")));
    expect(screen.queryByRole("alert")).toBeNull();
    // This opening's own run still closes it.
    await userEvent.click(screen.getByRole("button", { name: "취소하기" }));
    await act(async () => runs[2].finish());
    expect(d).not.toHaveAttribute("open");
  });

  it("announces a phrase mismatch", async () => {
    render(<Harness initial requireText="delete" />);
    await userEvent.type(screen.getByRole("textbox"), "del{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("입력한 문구가 일치하지 않습니다.");
  });

  it("shows a rejection and re-enables confirm", async () => {
    render(<Harness initial onConfirm={() => Promise.reject(new Error("네트워크에 연결할 수 없습니다."))} />);
    await userEvent.click(screen.getByRole("button", { name: "지우기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("네트워크에 연결할 수 없습니다.");
    expect(screen.getByRole("button", { name: "지우기" })).toBeEnabled();
    expect(screen.getByRole("alertdialog")).toHaveAttribute("open");
  });

  it("a part's own id still names and describes the dialog", () => {
    render(
      <Dialog open>
        <Dialog.Body>
          <Dialog.Title id="invite-title">팀원 초대</Dialog.Title>
          <Dialog.Description id="invite-desc">링크는 7일 동안 유효합니다.</Dialog.Description>
        </Dialog.Body>
      </Dialog>,
    );
    const d = screen.getByRole("dialog", { name: "팀원 초대" });
    expect(d).toHaveAttribute("aria-labelledby", "invite-title");
    expect(d).toHaveAttribute("aria-describedby", "invite-desc");
    expect(d).toHaveAccessibleDescription("링크는 7일 동안 유효합니다.");
  });

  it("uncontrolled: defaultOpen shows it, and it closes itself on Escape", async () => {
    const onOpenChange = vi.fn();
    render(<Dialog defaultOpen onOpenChange={onOpenChange}><Dialog.Body><Dialog.Title>새 일정</Dialog.Title></Dialog.Body></Dialog>);
    const d = screen.getByRole("dialog", { name: "새 일정" });
    expect(d).toHaveAttribute("open");
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(d).not.toHaveAttribute("open");
  });

  it("locks the page's scroll while a modal is open (stacked ones too) and restores it after", () => {
    const root = document.documentElement;
    root.style.overflow = "clip";
    const ui = (a: boolean, b: boolean) => (
      <>
        <Dialog open={a}><Dialog.Body><Dialog.Title>결제</Dialog.Title></Dialog.Body></Dialog>
        <Dialog open={b}><Dialog.Body><Dialog.Title>카드 확인</Dialog.Title></Dialog.Body></Dialog>
      </>
    );
    const { rerender, unmount } = render(ui(true, false));
    expect(root.style.overflow).toBe("hidden");
    rerender(ui(true, true));
    rerender(ui(true, false));
    expect(root.style.overflow).toBe("hidden");
    rerender(ui(false, false));
    expect(root.style.overflow).toBe("clip");
    rerender(ui(false, true));
    expect(root.style.overflow).toBe("hidden");
    unmount();
    expect(root.style.overflow).toBe("clip");
    expect(root.style.scrollbarGutter).toBe("");
    root.style.overflow = "";
  });

  it("ConfirmDialog shows its errorMessage when the promise rejects without a message", async () => {
    render(<Harness initial errorMessage="Couldn't finish. Try again." onConfirm={() => Promise.reject(new Error(""))} />);
    await userEvent.click(screen.getByRole("button", { name: "지우기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't finish. Try again.");
  });
});

describe("Dialog.Close", () => {
  it("asks to close after the child's own onClick; preventDefault there skips the request", async () => {
    const onOpenChange = vi.fn();
    const onClick = vi.fn((e: React.MouseEvent) => { if (keep) e.preventDefault(); });
    let keep = true;
    render(
      <Dialog defaultOpen onOpenChange={onOpenChange}>
        <Dialog.Body><Dialog.Title>결제 수단</Dialog.Title></Dialog.Body>
        <Dialog.Actions><Dialog.Close><button onClick={onClick}>닫기</button></Dialog.Close></Dialog.Actions>
      </Dialog>,
    );
    const d = screen.getByRole("dialog", { name: "결제 수단" });
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(d).toHaveAttribute("open");
    keep = false;
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(d).not.toHaveAttribute("open");
  });

  it("is refused like Escape when not dismissible, and a controlled parent can keep it open", async () => {
    const onOpenChange = vi.fn();
    const ui = (dismissible: boolean) => (
      <Dialog open dismissible={dismissible} onOpenChange={onOpenChange}>
        <Dialog.Body><Dialog.Title>업로드 중</Dialog.Title></Dialog.Body>
        <Dialog.Actions><Dialog.Close><button>취소</button></Dialog.Close></Dialog.Actions>
      </Dialog>
    );
    const { rerender } = render(ui(false));
    const d = screen.getByRole("dialog", { name: "업로드 중" });
    await userEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(d).toHaveAttribute("open");
    rerender(ui(true));
    await userEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    // The parent kept `open`: still showing.
    expect(d).toHaveAttribute("open");
  });

  it("is also a named export", () => {
    expect(DialogClose).toBe(Dialog.Close);
  });
});

describe("Dialog trigger", () => {
  it("an element trigger opens it without state, carries haspopup/expanded/controls, and gets focus back on close", async () => {
    const onClick = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <Dialog trigger={<button onClick={onClick}>팀원 초대</button>} onOpenChange={onOpenChange}>
        <Dialog.Body><Dialog.Title>팀원 초대</Dialog.Title><button data-autofocus>링크 복사</button></Dialog.Body>
      </Dialog>,
    );
    const t = screen.getByRole("button", { name: "팀원 초대" });
    const d = screen.getByRole("dialog", { hidden: true });
    expect(t).toHaveAttribute("aria-haspopup", "dialog");
    expect(t).toHaveAttribute("aria-expanded", "false");
    expect(t).toHaveAttribute("aria-controls", d.id);
    expect(d).not.toHaveAttribute("open");
    await userEvent.click(t);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(d).toHaveAttribute("open");
    expect(t).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "링크 복사" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(d).not.toHaveAttribute("open");
    expect(t).toHaveAttribute("aria-expanded", "false");
    expect(t).toHaveFocus();
  });

  it("an element trigger's onClick can preventDefault the opening; its own id is kept", async () => {
    render(
      <Dialog trigger={<button id="export" onClick={(e) => e.preventDefault()}>내보내기</button>}>
        <Dialog.Body><Dialog.Title>내보내기</Dialog.Title></Dialog.Body>
      </Dialog>,
    );
    const t = screen.getByRole("button", { name: "내보내기" });
    expect(t).toHaveAttribute("id", "export");
    await userEvent.click(t);
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
  });

  it("a render-function trigger spreads the props on its own element; the dialog's own id is used for aria-controls", async () => {
    render(
      <Dialog id="schedule" trigger={(props) => <button {...props} className="btn">일정 추가</button>}>
        <Dialog.Body><Dialog.Title>새 일정</Dialog.Title></Dialog.Body>
      </Dialog>,
    );
    const t = screen.getByRole("button", { name: "일정 추가" });
    expect(t).toHaveAttribute("aria-controls", "schedule");
    await userEvent.click(t);
    expect(screen.getByRole("dialog", { name: "새 일정" })).toHaveAttribute("open");
  });

  it("controlled: the trigger asks to open and the parent decides; focus returns to the trigger whatever opened it", async () => {
    const onOpenChange = vi.fn();
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>단축키</button>
          <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); setOpen(v); }} trigger={<button>알림 설정</button>}>
            <Dialog.Body><Dialog.Title>알림 설정</Dialog.Title><Dialog.Close><button data-autofocus>완료</button></Dialog.Close></Dialog.Body>
          </Dialog>
        </>
      );
    }
    render(<Controlled />);
    const t = screen.getByRole("button", { name: "알림 설정" });
    await userEvent.click(screen.getByRole("button", { name: "단축키" }));
    expect(t).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(screen.getByRole("button", { name: "완료" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(t).toHaveFocus();
    expect(t).toHaveAttribute("aria-expanded", "false");

    // A parent that ignores the request leaves it closed.
    const ignore = vi.fn();
    render(<Dialog open={false} onOpenChange={ignore} trigger={<button>파일 공유</button>}><Dialog.Body><Dialog.Title>파일 공유</Dialog.Title></Dialog.Body></Dialog>);
    const share = screen.getByRole("button", { name: "파일 공유" });
    await userEvent.click(share);
    expect(ignore).toHaveBeenCalledWith(true);
    expect(share).toHaveAttribute("aria-expanded", "false");
  });

  it("ConfirmDialog takes a trigger too", async () => {
    const onConfirm = vi.fn();
    render(<ConfirmDialog title="결제를 취소할까요?" confirmLabel="결제 취소" trigger={<button>취소 요청</button>} onConfirm={onConfirm} />);
    const t = screen.getByRole("button", { name: "취소 요청" });
    await userEvent.click(t);
    const d = screen.getByRole("alertdialog", { name: "결제를 취소할까요?" });
    expect(d).toHaveAttribute("open");
    await userEvent.click(screen.getByRole("button", { name: "결제 취소" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(d).not.toHaveAttribute("open");
    expect(t).toHaveFocus();
  });
});

describe("Dialog.Icon warning", () => {
  it("has a warning tone, and ConfirmDialog's warning tone shows it with a primary confirm", () => {
    render(<Dialog defaultOpen><Dialog.Body><Dialog.Icon tone="warning" data-testid="icon" /><Dialog.Title>저장 공간 부족</Dialog.Title></Dialog.Body></Dialog>);
    const icon = screen.getByTestId("icon");
    expect(icon).toHaveAttribute("data-tone", "warning");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon.querySelector("svg")).not.toBeNull();
  });

  it("ConfirmDialog tone=warning", () => {
    render(<Harness initial tone="warning" title="일정을 옮길까요?" confirmLabel="옮기기" />);
    const d = screen.getByRole("alertdialog", { name: "일정을 옮길까요?" });
    expect(d.querySelector(".dialog-icon")).toHaveAttribute("data-tone", "warning");
    const ok = screen.getByRole("button", { name: "옮기기" });
    expect(ok).toHaveClass("btn");
    expect(ok).not.toHaveClass("btn-danger");
  });
});
