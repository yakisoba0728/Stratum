import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { ConfirmDialog, Dialog } from ".";
import { topModal } from "../internal/layers.js";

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
