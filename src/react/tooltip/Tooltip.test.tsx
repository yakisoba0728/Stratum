import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Tooltip } from "./Tooltip.js";
import { installPopoverShim } from "../popover/test-popover.js";

beforeAll(installPopoverShim);
beforeEach(() => {
  document.documentElement.dataset.motion = "reduce";
  vi.useFakeTimers();
});
afterEach(() => {
  // Let any warm-up lapse so tests don't leak into each other.
  fireEvent.keyDown(window, { key: "Escape" });
  vi.advanceTimersByTime(2000);
  vi.useRealTimers();
});

const bubble = () => document.getElementById("st-tooltip");
const shown = () => !!bubble()?.matches(":popover-open");

function Toolbar() {
  return (
    <>
      <Tooltip content="굵게" shortcut="⌘B"><button aria-label="굵게" title="굵게">B</button></Tooltip>
      <Tooltip content="링크 넣기"><button aria-label="링크">L</button></Tooltip>
    </>
  );
}

describe("Tooltip", () => {
  it("shows after a 500ms hover with its text and shortcut, and drops the child's title", () => {
    render(<Toolbar />);
    const b = screen.getByRole("button", { name: "굵게" });
    expect(b).not.toHaveAttribute("title");
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(400));
    expect(shown()).toBe(false);
    act(() => void vi.advanceTimersByTime(150));
    expect(shown()).toBe(true);
    expect(bubble()).toHaveTextContent("굵게⌘B");
    expect(bubble()?.getAttribute("popover")).toMatch(/^(hint|manual)$/);
  });

  it("warm-up: a neighbour shows at once; a different text is announced through aria-describedby", () => {
    render(<Toolbar />);
    const [b, l] = screen.getAllByRole("button");
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(500));
    fireEvent.pointerLeave(b, { pointerType: "mouse" });
    fireEvent.pointerEnter(l, { pointerType: "mouse" });
    expect(shown()).toBe(true);
    expect(bubble()).toHaveTextContent("링크 넣기");
    expect(l).toHaveAccessibleDescription("링크 넣기");
    expect(b).not.toHaveAttribute("aria-describedby");
    fireEvent.pointerLeave(l, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(150));
    expect(shown()).toBe(false);
  });

  it("keyboard focus shows it at once and Escape hides it without reaching others", () => {
    const outer = vi.fn();
    render(<div onKeyDown={outer}><Toolbar /></div>);
    const b = screen.getByRole("button", { name: "굵게" });
    act(() => b.focus());
    expect(shown()).toBe(true);
    fireEvent.keyDown(b, { key: "Escape" });
    expect(shown()).toBe(false);
    expect(outer).not.toHaveBeenCalled();
  });

  it("placement start / end follows the anchor's writing direction", () => {
    render(
      <>
        <Tooltip content="받은 편지함" placement="end"><button aria-label="받은 편지함">I</button></Tooltip>
        <div dir="rtl"><Tooltip content="보낸 편지함" placement="end"><button aria-label="보낸 편지함">S</button></Tooltip></div>
      </>,
    );
    for (const b of screen.getAllByRole("button")) b.getBoundingClientRect = () => ({ left: 500, right: 540, top: 100, bottom: 120, width: 40, height: 20, x: 500, y: 100, toJSON() {} });
    act(() => screen.getByRole("button", { name: "받은 편지함" }).focus());
    expect(bubble()?.dataset.side).toBe("right");
    act(() => screen.getByRole("button", { name: "보낸 편지함" }).focus());
    expect(bubble()?.dataset.side).toBe("left");
  });

  it("a long touch press shows it and swallows the click", () => {
    const onClick = vi.fn();
    render(<Tooltip content="새로 고침"><button onClick={onClick}>R</button></Tooltip>);
    const r = screen.getByRole("button");
    fireEvent.pointerDown(r, { pointerType: "touch" });
    act(() => void vi.advanceTimersByTime(500));
    expect(shown()).toBe(true);
    fireEvent.pointerUp(r, { pointerType: "touch" });
    fireEvent.click(r);
    expect(onClick).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1600));
    expect(shown()).toBe(false);
  });

  it("a long press the browser sends no click after doesn't swallow the next tap's click (or a key's)", () => {
    const onClick = vi.fn();
    render(<Tooltip content="새로 고침"><button onClick={onClick}>R</button></Tooltip>);
    const r = screen.getByRole("button");
    const longPress = () => {
      fireEvent.pointerDown(r, { pointerType: "touch" });
      act(() => void vi.advanceTimersByTime(500));
      expect(shown()).toBe(true);
      fireEvent.pointerUp(r, { pointerType: "touch" }); // Chrome on Android: no click after a long press
      act(() => void vi.advanceTimersByTime(2000));
      expect(shown()).toBe(false);
    };
    longPress();
    fireEvent.pointerDown(r, { pointerType: "touch" });
    fireEvent.pointerUp(r, { pointerType: "touch" });
    fireEvent.click(r);
    expect(onClick).toHaveBeenCalledTimes(1);
    longPress();
    fireEvent.keyDown(r, { key: "Enter" });
    fireEvent.click(r);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("disabled: a long touch press is left alone (no bubble, the context menu and the click go through)", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Tooltip content="새로 고침" disabled><button onClick={onClick}>R</button></Tooltip>);
    const r = screen.getByRole("button");
    fireEvent.pointerDown(r, { pointerType: "touch" });
    act(() => void vi.advanceTimersByTime(700));
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    Object.defineProperty(menu, "pointerType", { value: "touch" });
    r.dispatchEvent(menu);
    fireEvent.pointerUp(r, { pointerType: "touch" });
    fireEvent.click(r);
    expect(shown()).toBe(false);
    expect(menu.defaultPrevented).toBe(false);
    expect(onClick).toHaveBeenCalledOnce();

    // Disabled while the press is held: the pending long press is dropped too.
    rerender(<Tooltip content="새로 고침"><button onClick={onClick}>R</button></Tooltip>);
    fireEvent.pointerDown(r, { pointerType: "touch" });
    rerender(<Tooltip content="새로 고침" disabled><button onClick={onClick}>R</button></Tooltip>);
    act(() => void vi.advanceTimersByTime(700));
    fireEvent.click(r);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("follows a swapped child element: the new one is attached, the old one let go", async () => {
    const ui = (link: boolean) => (
      <Tooltip content="공유">{link ? <a href="#share">공유 링크</a> : <button>공유 버튼</button>}</Tooltip>
    );
    const { rerender } = render(ui(false));
    const old = screen.getByRole("button");
    rerender(ui(true));
    await act(async () => {});
    fireEvent.pointerEnter(old, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(600));
    expect(shown()).toBe(false);
    const a = screen.getByRole("link");
    fireEvent.pointerEnter(a, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(600));
    expect(shown()).toBe(true);
    expect(a).toHaveAccessibleDescription("공유");
  });

  it("stays up across re-renders of its owner (the merged ref is new each time)", async () => {
    const ui = (n: number) => <Tooltip content={`알림 ${n}개`}><button aria-label="알림">N</button></Tooltip>;
    const { rerender } = render(ui(1));
    const b = screen.getByRole("button");
    act(() => b.focus());
    expect(shown()).toBe(true);
    rerender(ui(2));
    await act(async () => {});
    expect(shown()).toBe(true);
    expect(bubble()).toHaveTextContent("알림 2개");
  });

  it("disabled: never shows, and hides when it turns on while shown", () => {
    const ui = (disabled: boolean) => <Tooltip content="보관" disabled={disabled}><button>보관</button></Tooltip>;
    const { rerender } = render(ui(true));
    const b = screen.getByRole("button");
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(600));
    expect(shown()).toBe(false);
    fireEvent.pointerLeave(b, { pointerType: "mouse" });
    rerender(ui(false));
    act(() => b.focus());
    expect(shown()).toBe(true);
    rerender(ui(true));
    expect(shown()).toBe(false);
    expect(b).not.toHaveAttribute("aria-describedby");
  });

  it("controlled: shows from `open`, and a hover only asks", () => {
    const onOpenChange = vi.fn();
    const ui = (open: boolean) => <Tooltip content="다운로드" open={open} onOpenChange={onOpenChange}><button>D</button></Tooltip>;
    const { rerender } = render(ui(false));
    const b = screen.getByRole("button");
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(600));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(shown()).toBe(false);
    rerender(ui(true));
    expect(shown()).toBe(true);
    onOpenChange.mockClear();
    fireEvent.keyDown(b, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    rerender(ui(false));
    expect(shown()).toBe(false);
  });

  it("an anchor removed during the hover delay or a long press never shows a bubble or reports to its owner", async () => {
    // Well past the warm-up of earlier tests (performance.now is real time here), so the hover waits.
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 10_000);
    onTestFinished(() => now.mockRestore());
    const onOpenChange = vi.fn();
    const { rerender } = render(<Tooltip content="삭제" onOpenChange={onOpenChange}><button>X</button></Tooltip>);
    fireEvent.pointerEnter(screen.getByRole("button"), { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(200));
    rerender(<></>);
    await act(async () => {});
    act(() => void vi.advanceTimersByTime(600));
    expect(shown()).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();

    rerender(<Tooltip content="삭제" onOpenChange={onOpenChange}><button>X</button></Tooltip>);
    fireEvent.pointerDown(screen.getByRole("button"), { pointerType: "touch" });
    rerender(<></>);
    await act(async () => {});
    act(() => void vi.advanceTimersByTime(600));
    expect(shown()).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("the pointer can rest on the bubble: entering it keeps it up, leaving it closes after the grace", () => {
    render(<Toolbar />);
    const b = screen.getByRole("button", { name: "굵게" });
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(500));
    expect(shown()).toBe(true);
    fireEvent.pointerLeave(b, { pointerType: "mouse", relatedTarget: bubble() });
    fireEvent.pointerEnter(bubble()!, { pointerType: "mouse", relatedTarget: b });
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown()).toBe(true);
    // Back onto the anchor: still up.
    fireEvent.pointerLeave(bubble()!, { pointerType: "mouse", relatedTarget: b });
    fireEvent.pointerEnter(b, { pointerType: "mouse", relatedTarget: bubble() });
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown()).toBe(true);
    fireEvent.pointerLeave(b, { pointerType: "mouse", relatedTarget: bubble() });
    fireEvent.pointerEnter(bubble()!, { pointerType: "mouse", relatedTarget: b });
    fireEvent.pointerLeave(bubble()!, { pointerType: "mouse", relatedTarget: document.body });
    act(() => void vi.advanceTimersByTime(50));
    expect(shown()).toBe(true);
    act(() => void vi.advanceTimersByTime(100));
    expect(shown()).toBe(false);
  });

  it("joins its own props with the child's: both handlers run, classes and styles combine", () => {
    const mine = vi.fn(), theirs = vi.fn();
    render(
      <Tooltip content="보내기" className="extra" style={{ color: "red" }} onClick={theirs} data-x="1">
        <button className="btn" style={{ margin: 1 }} onClick={mine}>보내기</button>
      </Tooltip>,
    );
    const b = screen.getByRole("button");
    fireEvent.click(b);
    expect(mine).toHaveBeenCalledOnce();
    expect(theirs).toHaveBeenCalledOnce();
    expect(mine.mock.invocationCallOrder[0]).toBeLessThan(theirs.mock.invocationCallOrder[0]);
    expect(b).toHaveClass("btn", "extra");
    expect(b).toHaveStyle({ margin: "1px", color: "rgb(255, 0, 0)" });
    expect(b).toHaveAttribute("data-x", "1");
  });

  it("delay sets how long a hover waits", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 20_000); // past any warm-up
    onTestFinished(() => now.mockRestore());
    render(<Tooltip content="보관" delay={150}><button>A</button></Tooltip>);
    fireEvent.pointerEnter(screen.getByRole("button"), { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(140));
    expect(shown()).toBe(false);
    act(() => void vi.advanceTimersByTime(20));
    expect(shown()).toBe(true);
  });

  it("rich content renders into the bubble and describes the anchor by its text", async () => {
    render(
      <Tooltip content={<><b>3명</b>이 보고 있습니다</>}>
        <button aria-label="공유 상태">S</button>
      </Tooltip>,
    );
    await act(async () => {}); // the holder is made after mount
    const b = screen.getByRole("button");
    fireEvent.focus(b);
    b.focus();
    act(() => void b.dispatchEvent(new FocusEvent("focus")));
    expect(shown()).toBe(true);
    expect(bubble()!.querySelector(".tooltip-text b")).toHaveTextContent("3명");
    expect(b).toHaveAccessibleDescription("3명이 보고 있습니다");
  });

  it("text content stays text, and the bubble's text follows a change while shown", async () => {
    const { rerender } = render(<Tooltip content="켜기" defaultOpen><button aria-label="알림">N</button></Tooltip>);
    expect(bubble()!.querySelector(".tooltip-text")).toHaveTextContent("켜기");
    rerender(<Tooltip content={<span>끄기</span>} defaultOpen><button aria-label="알림">N</button></Tooltip>);
    await act(async () => {});
    expect(bubble()!.querySelector(".tooltip-text span")).toHaveTextContent("끄기");
  });

  it("controlled open={true} comes back after a hide its owner didn't take up (scroll, blur, Escape)", () => {
    const onOpenChange = vi.fn();
    render(<Tooltip content="동기화 중" open onOpenChange={onOpenChange}><button>S</button></Tooltip>);
    expect(shown()).toBe(true);
    act(() => void window.dispatchEvent(new Event("scroll")));
    expect(shown()).toBe(false);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    act(() => void vi.advanceTimersByTime(0));
    expect(shown()).toBe(true);
    fireEvent.keyDown(screen.getByRole("button"), { key: "Escape" });
    act(() => void vi.advanceTimersByTime(0));
    expect(shown()).toBe(true);
  });

  it("controlled open={true} that gave way to another tooltip comes back when that one hides, and on its own hover", () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <Tooltip content="고정 안내" open onOpenChange={onOpenChange}><button>A</button></Tooltip>
        <Tooltip content="다른 것"><button>B</button></Tooltip>
      </>,
    );
    const a = screen.getByRole("button", { name: "A" }), b = screen.getByRole("button", { name: "B" });
    const showing = (text: string) => shown() && bubble()!.textContent!.includes(text);
    expect(showing("고정 안내")).toBe(true);
    fireEvent.pointerEnter(b, { pointerType: "mouse" }); // warm: at once
    expect(showing("다른 것")).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    // The owner kept open true: once B hides, A is back.
    fireEvent.pointerLeave(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(1000));
    expect(showing("고정 안내")).toBe(true);
    // Given way again, a hover on A itself brings it back at once (no request: its owner already holds it open).
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    expect(showing("다른 것")).toBe(true);
    fireEvent.pointerLeave(b, { pointerType: "mouse" });
    fireEvent.pointerEnter(a, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(1000));
    expect(showing("고정 안내")).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalledWith(true);
  });

  it("an uncontrolled tooltip that gave way doesn't come back", () => {
    render(
      <>
        <Tooltip content="첫째" defaultOpen><button>A</button></Tooltip>
        <Tooltip content="둘째"><button>B</button></Tooltip>
      </>,
    );
    const b = screen.getByRole("button", { name: "B" });
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    fireEvent.pointerLeave(b, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown()).toBe(false);
  });

  it("inside a modal dialog the bubble lives in the dialog (outside it the pointer could never rest on it)", () => {
    const closest = Element.prototype.closest;
    const spy = vi.spyOn(Element.prototype, "closest").mockImplementation(function (this: Element, s: string) {
      return closest.call(this, s === "dialog:modal" ? "dialog[open]" : s);
    });
    onTestFinished(() => spy.mockRestore());
    render(
      <>
        <Tooltip content="밖"><button>out</button></Tooltip>
        <dialog open><Tooltip content="안"><button>in</button></Tooltip></dialog>
      </>,
    );
    const [out, inner] = screen.getAllByRole("button", { hidden: true });
    act(() => { inner.focus(); inner.dispatchEvent(new FocusEvent("focus")); });
    expect(shown()).toBe(true);
    expect(bubble()!.parentElement).toBe(document.querySelector("dialog"));
    fireEvent.pointerLeave(inner, { pointerType: "mouse" });
    fireEvent.pointerEnter(bubble()!, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(200));
    expect(shown()).toBe(true);
    act(() => { out.focus(); out.dispatchEvent(new FocusEvent("focus")); });
    expect(shown()).toBe(true);
    expect(bubble()!.parentElement).toBe(document.body);
    expect(bubble()).toHaveTextContent("밖");
  });

  it("uncontrolled defaultOpen shows it on mount and reports a hide", () => {
    const onOpenChange = vi.fn();
    render(<Tooltip content="새 기능" defaultOpen onOpenChange={onOpenChange}><button>?</button></Tooltip>);
    expect(shown()).toBe(true);
    fireEvent.keyDown(screen.getByRole("button"), { key: "Escape" });
    expect(shown()).toBe(false);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("side wins over the older placement; align, data-align and arrow={false}", () => {
    render(
      <>
        <Tooltip content="받은 편지함" placement="top" side="bottom" align="start"><button aria-label="받은 편지함">I</button></Tooltip>
        <Tooltip content="보관함" side="end" arrow={false}><button aria-label="보관함">A</button></Tooltip>
      </>,
    );
    for (const b of screen.getAllByRole("button")) b.getBoundingClientRect = () => ({ left: 500, right: 540, top: 100, bottom: 120, width: 40, height: 20, x: 500, y: 100, toJSON() {} });
    act(() => screen.getByRole("button", { name: "받은 편지함" }).focus());
    const arrow = bubble()!.querySelector<HTMLElement>(".tooltip-arrow")!;
    expect([bubble()?.dataset.side, bubble()?.dataset.align, bubble()?.style.left, bubble()?.style.top]).toEqual(["bottom", "start", "500px", "128px"]);
    expect(arrow.hidden).toBe(false);
    act(() => screen.getByRole("button", { name: "보관함" }).focus());
    expect([bubble()?.dataset.side, bubble()?.dataset.align, bubble()?.style.left]).toEqual(["right", "center", "548px"]);
    expect(arrow.hidden).toBe(true);
  });
});
