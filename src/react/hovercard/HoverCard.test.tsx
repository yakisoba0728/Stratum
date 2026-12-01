import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { HoverCard } from "./HoverCard.js";
import { installPopoverShim } from "../popover/test-popover.js";

beforeAll(installPopoverShim);
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function Profile(props: Partial<React.ComponentProps<typeof HoverCard>>) {
  return (
    <p>
      작성자{" "}
      <HoverCard content={<><strong>김하늘</strong><a href="#team">팀 보기</a></>} {...props}>
        <a href="#user">@haneul</a>
      </HoverCard>
      <button>다음</button>
    </p>
  );
}
const card = () => document.querySelector<HTMLElement>(".hovercard")!;
const shown = () => card().matches(":popover-open");
const hover = (el: Element, type: "pointerOver" | "pointerOut", pointerType = "mouse") => fireEvent[type](el, { pointerType });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("HoverCard", () => {
  it("shows after the pointer rests on the trigger, not before", () => {
    render(<Profile />);
    expect(card()).toHaveAttribute("popover", "manual");
    hover(screen.getByRole("link", { name: "@haneul" }), "pointerOver");
    wait(400);
    expect(shown()).toBe(false);
    wait(150);
    expect(shown()).toBe(true);
  });

  it("stays while the pointer crosses into the card, leaves a beat after both are left", () => {
    render(<Profile />);
    const link = screen.getByRole("link", { name: "@haneul" });
    hover(link, "pointerOver");
    wait(600);
    hover(link, "pointerOut");
    wait(100);
    hover(card(), "pointerOver");
    wait(600);
    expect(shown()).toBe(true);
    hover(card(), "pointerOut");
    wait(200);
    expect(shown()).toBe(true);
    wait(150);
    expect(shown()).toBe(false);
  });

  it("a pointer that leaves before the delay never opens it; touch never does", () => {
    render(<Profile />);
    const link = screen.getByRole("link", { name: "@haneul" });
    hover(link, "pointerOver");
    wait(200);
    hover(link, "pointerOut");
    wait(1000);
    expect(shown()).toBe(false);
    hover(link, "pointerOver", "touch");
    wait(1000);
    expect(shown()).toBe(false);
  });

  it("keyboard focus opens it after the delay; Tab into the card keeps it, leaving both closes it", () => {
    render(<Profile />);
    const link = screen.getByRole("link", { name: "@haneul" });
    act(() => link.focus()); // the shim treats any focus as :focus-visible
    wait(550);
    expect(shown()).toBe(true);
    const inner = screen.getByRole("link", { name: "팀 보기" });
    act(() => inner.focus());
    wait(500);
    expect(shown()).toBe(true);
    act(() => screen.getByRole("button", { name: "다음" }).focus());
    wait(0);
    expect(shown()).toBe(false);
  });

  it("a click's focus on the trigger doesn't hold it after the pointer leaves; keyboard focus does", () => {
    render(<Profile />);
    const link = screen.getByRole("link", { name: "@haneul" });
    const matches = Element.prototype.matches;
    let keyboard = false;
    const spy = vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, s: string) {
      return s === ":focus-visible" ? keyboard && document.activeElement === this : matches.call(this, s);
    });
    try {
      hover(link, "pointerOver");
      wait(600);
      act(() => link.focus()); // a mouse click focuses the link (Chromium, Firefox)
      hover(link, "pointerOut");
      wait(350);
      expect(shown()).toBe(false);
      keyboard = true;
      hover(link, "pointerOver");
      wait(600);
      hover(link, "pointerOut");
      wait(1000);
      expect(shown()).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it("Escape hides it and is marked handled, so a dialog around it stays", () => {
    const onOpenChange = vi.fn();
    render(<Profile onOpenChange={onOpenChange} />);
    hover(screen.getByRole("link", { name: "@haneul" }), "pointerOver");
    wait(600);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    const escape = fireEvent.keyDown(document.body, { key: "Escape" });
    expect(escape).toBe(false);
    expect(shown()).toBe(false);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("while open, Tab bridges the trigger and the card's controls; Escape from inside brings focus back", () => {
    // jsdom lays nothing out; the focusable query skips elements without boxes.
    const rects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    render(<Profile />);
    const link = screen.getByRole("link", { name: "@haneul" });
    act(() => link.focus());
    wait(550);
    expect(shown()).toBe(true);
    expect(link).toHaveAttribute("aria-details", card().id);
    const inner = screen.getByRole("link", { name: "팀 보기" });
    const tab = (shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey });
    expect(tab()).toBe(false);
    expect(inner).toHaveFocus();
    expect(tab(true)).toBe(false);
    expect(link).toHaveFocus();
    tab();
    expect(inner).toHaveFocus();
    fireEvent.keyDown(inner, { key: "Escape" });
    expect(shown()).toBe(false);
    expect(link).toHaveFocus();
    rects.mockRestore();
  });

  it("Tab past the card's last control goes on to what follows the trigger, even when the card is next in the DOM", () => {
    const rects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    // The trigger is the last control in <main>, where the card is portalled: after the trigger the browser would go
    // straight back into the card.
    render(
      <>
        <main>
          <button>앞</button>
          <p>담당자 <HoverCard content={<a href="#team">팀 보기</a>}><a href="#user">@haneul</a></HoverCard></p>
        </main>
        <footer><a href="#next">다음 영역</a></footer>
      </>,
    );
    const link = screen.getByRole("link", { name: "@haneul" });
    act(() => link.focus());
    wait(550);
    const inner = screen.getByRole("link", { name: "팀 보기" });
    expect(fireEvent.keyDown(link, { key: "Tab" })).toBe(false);
    expect(inner).toHaveFocus();
    expect(fireEvent.keyDown(inner, { key: "Tab" })).toBe(false);
    expect(screen.getByRole("link", { name: "다음 영역" })).toHaveFocus();
    wait(0);
    expect(shown()).toBe(false);
    rects.mockRestore();
  });

  it("Tab past the card's last control with nothing after the trigger is left to the browser", () => {
    const rects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    render(<main><HoverCard content={<a href="#team">팀 보기</a>} defaultOpen><a href="#user">@haneul</a></HoverCard></main>);
    const inner = screen.getByRole("link", { name: "팀 보기" });
    act(() => inner.focus());
    expect(fireEvent.keyDown(inner, { key: "Tab" })).toBe(true);
    expect(inner).toHaveFocus();
    rects.mockRestore();
  });

  it("a card with nothing to focus leaves Tab alone", () => {
    const rects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    render(<HoverCard content="목요일 오후 2시 · 회의실 B" defaultOpen><a href="#e">주간 회의</a></HoverCard>);
    const link = screen.getByRole("link");
    act(() => link.focus());
    expect(fireEvent.keyDown(link, { key: "Tab" })).toBe(true);
    expect(link).toHaveFocus();
    rects.mockRestore();
  });

  it("follows a controlled open prop and keeps the trigger's own handlers", () => {
    const onPointerEnter = vi.fn();
    const { rerender } = render(<Profile open={false} />);
    rerender(<Profile open />);
    expect(shown()).toBe(true);
    rerender(<Profile open={false} />);
    expect(shown()).toBe(false);
    render(<HoverCard content="미리보기"><button onPointerEnter={onPointerEnter}>파일</button></HoverCard>);
    hover(screen.getByRole("button", { name: "파일" }), "pointerOver");
    expect(onPointerEnter).toHaveBeenCalled();
  });

  it("side and arrow: the card goes beside its trigger, its content in a box of its own beside the arrow", () => {
    render(<Profile side="start" align="end" arrow />);
    screen.getByRole("link", { name: "@haneul" }).getBoundingClientRect = () => ({ left: 600, right: 660, top: 200, bottom: 220, width: 60, height: 20, x: 600, y: 200, toJSON() {} });
    hover(screen.getByRole("link", { name: "@haneul" }), "pointerOver");
    wait(600);
    expect(shown()).toBe(true);
    expect([card().dataset.side, card().dataset.align]).toEqual(["left", "end"]);
    expect(card()).toHaveAttribute("data-arrow");
    expect([...card().children].map((c) => c.className)).toEqual(["hovercard-content", "popover-arrow"]);
    expect(card().querySelector(".hovercard-content")).toHaveTextContent("김하늘");
  });
});
