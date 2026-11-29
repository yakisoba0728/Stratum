import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Drawer } from "./Drawer.js";
import { ConfirmDialog } from "../dialog/index.js";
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

function Notifications({ onOpenChange, side }: { onOpenChange?: (open: boolean) => void; side?: "start" | "end" | "top" | "bottom" }) {
  return (
    <Drawer defaultOpen side={side} onOpenChange={onOpenChange}>
      <Drawer.Header>
        <Drawer.Title>알림</Drawer.Title>
        <Drawer.Description>최근 7일 동안 받은 알림입니다.</Drawer.Description>
      </Drawer.Header>
      <Drawer.Body><p>새 댓글 3개</p></Drawer.Body>
      <Drawer.Footer><Drawer.Close><button>모두 읽음</button></Drawer.Close></Drawer.Footer>
    </Drawer>
  );
}

describe("Drawer", () => {
  it("is a modal dialog named and described by its parts, on its side and size", () => {
    render(<Notifications />);
    const d = screen.getByRole("dialog", { name: "알림" });
    expect(d).toHaveAccessibleDescription("최근 7일 동안 받은 알림입니다.");
    expect(d).toHaveClass("dialog", "drawer");
    expect(d).toHaveAttribute("data-side", "end");
    expect(d).toHaveAttribute("data-size", "md");
    expect(topModal()).toBe(d);
  });

  it("closes from the header's close button, a Drawer.Close and Escape", async () => {
    const onOpenChange = vi.fn();
    const { unmount } = render(<Notifications onOpenChange={onOpenChange} />);
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
    unmount();
    render(<Notifications onOpenChange={onOpenChange} />);
    onOpenChange.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "모두 읽음" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("Escape closes only the dialog on top of it", async () => {
    function Nested() {
      const [confirm, setConfirm] = useState(false);
      const [open, setOpen] = useState(true);
      return (
        <Drawer open={open} onOpenChange={setOpen}>
          <Drawer.Header><Drawer.Title>파일</Drawer.Title></Drawer.Header>
          <Drawer.Body><button onClick={() => setConfirm(true)}>삭제</button></Drawer.Body>
          <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="파일을 지울까요?" confirmLabel="지우기" />
        </Drawer>
      );
    }
    render(<Nested />);
    await userEvent.click(screen.getByRole("button", { name: "삭제" }));
    const confirm = screen.getByRole("alertdialog", { name: "파일을 지울까요?" });
    expect(topModal()).toBe(confirm);
    await userEvent.keyboard("{Escape}");
    expect(confirm).not.toHaveAttribute("open");
    const drawer = screen.getByRole("dialog", { name: "파일" });
    expect(drawer).toHaveAttribute("open");
    await userEvent.keyboard("{Escape}");
    expect(drawer).not.toHaveAttribute("open");
  });

  it("closing a drawer and the dialog in it together restores page scroll", () => {
    const root = document.documentElement;
    function Both({ open }: { open: boolean }) {
      return (
        <Drawer open={open} onOpenChange={() => {}}>
          <Drawer.Header><Drawer.Title>설정</Drawer.Title></Drawer.Header>
          <ConfirmDialog open={open} onOpenChange={() => {}} title="저장하지 않고 닫을까요?" />
        </Drawer>
      );
    }
    const { rerender } = render(<Both open />);
    expect(root.style.overflow).toBe("hidden");
    act(() => rerender(<Both open={false} />));
    expect(root.style.overflow).toBe("");
    expect(topModal()).toBeNull();
  });

  it("a bottom drawer has a drag handle; the header's close button can be left out", () => {
    render(
      <Drawer defaultOpen side="bottom" size="sm">
        <Drawer.Header closeLabel={false}><Drawer.Title>공유</Drawer.Title></Drawer.Header>
      </Drawer>,
    );
    const d = screen.getByRole("dialog", { name: "공유" });
    expect(d.querySelector(".drawer-handle")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("button", { name: "닫기" })).toBeNull();
  });

  it("the body becomes a tab stop when rows added later make it overflow, and stops being one when they go", async () => {
    // jsdom has no layout: the body "overflows" once it holds more than three rows, and observed sizes report at once.
    vi.stubGlobal("ResizeObserver", class {
      constructor(private cb: () => void) {}
      observe() { this.cb(); }
      unobserve() {}
      disconnect() {}
    });
    const rows = (n: number) => Array.from({ length: n }, (_, i) => <p key={i}>알림 {i + 1}</p>);
    const ui = (n: number) => <Drawer defaultOpen><Drawer.Header><Drawer.Title>알림</Drawer.Title></Drawer.Header><Drawer.Body data-testid="body">{rows(n)}</Drawer.Body></Drawer>;
    const { rerender } = render(ui(2));
    const body = screen.getByTestId("body");
    Object.defineProperty(body, "clientHeight", { get: () => 300 });
    Object.defineProperty(body, "scrollHeight", { get: () => (body.children.length > 3 ? 600 : 300) });
    expect(body).not.toHaveAttribute("tabindex");
    rerender(ui(6));
    await act(async () => {});
    expect(body).toHaveAttribute("tabindex", "0");
    rerender(ui(1));
    await act(async () => {});
    expect(body).not.toHaveAttribute("tabindex");
    vi.unstubAllGlobals();
  });
});

describe("Drawer trigger and close requests", () => {
  it("a trigger opens it without state and gets focus back when a Drawer.Close closes it", async () => {
    const onOpenChange = vi.fn();
    render(
      <Drawer trigger={<button>필터</button>} onOpenChange={onOpenChange}>
        <Drawer.Header><Drawer.Title>필터</Drawer.Title></Drawer.Header>
        <Drawer.Body><p>담당자, 마감일</p></Drawer.Body>
        <Drawer.Footer><Drawer.Close><button data-autofocus>적용</button></Drawer.Close></Drawer.Footer>
      </Drawer>,
    );
    const t = screen.getByRole("button", { name: "필터" });
    const d = screen.getByRole("dialog", { hidden: true });
    expect(t).toHaveAttribute("aria-haspopup", "dialog");
    expect(t).toHaveAttribute("aria-expanded", "false");
    expect(t).toHaveAttribute("aria-controls", d.id);
    await userEvent.click(t);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(d).toHaveAttribute("open");
    expect(t).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(screen.getByRole("button", { name: "적용" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(d).not.toHaveAttribute("open");
    expect(t).toHaveFocus();
  });

  it("when not dismissible, the header's close button and a Drawer.Close are refused like Escape", async () => {
    const onOpenChange = vi.fn();
    render(
      <Drawer defaultOpen dismissible={false} onOpenChange={onOpenChange}>
        <Drawer.Header><Drawer.Title>파일 올리는 중</Drawer.Title></Drawer.Header>
        <Drawer.Footer><Drawer.Close><button>숨기기</button></Drawer.Close></Drawer.Footer>
      </Drawer>,
    );
    const d = screen.getByRole("dialog", { name: "파일 올리는 중" });
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    await userEvent.click(screen.getByRole("button", { name: "숨기기" }));
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(d).toHaveAttribute("open");
  });

  it("a controlled parent that keeps it open keeps it open after a Drawer.Close", async () => {
    const onOpenChange = vi.fn();
    render(
      <Drawer open onOpenChange={onOpenChange}>
        <Drawer.Header><Drawer.Title>결제 내역</Drawer.Title></Drawer.Header>
        <Drawer.Footer><Drawer.Close><button>닫기 요청</button></Drawer.Close></Drawer.Footer>
      </Drawer>,
    );
    await userEvent.click(screen.getByRole("button", { name: "닫기 요청" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole("dialog", { name: "결제 내역" })).toHaveAttribute("open");
  });
});
