import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { ScrollArea } from "./ScrollArea.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
afterEach(() => vi.useRealTimers());

/** jsdom lays nothing out: give an element the sizes the browser would. */
function size(el: Element, sizes: Partial<Record<"scrollHeight" | "clientHeight" | "scrollWidth" | "clientWidth", number>>) {
  for (const [k, v] of Object.entries(sizes)) Object.defineProperty(el, k, { configurable: true, value: v });
}
/** The thumb's translate as numbers (a missing y is 0, as CSS reads it). */
const at = (el: HTMLElement) => {
  const [x = 0, y = 0] = el.style.translate.split(" ").map(parseFloat);
  return { x, y };
};
const parts = (c: HTMLElement) => ({
  root: c.querySelector<HTMLElement>(".scroll-area")!,
  viewport: c.querySelector<HTMLElement>(".scroll-area-viewport")!,
  barY: c.querySelector<HTMLElement>('.scroll-area-bar[data-orientation="vertical"]'),
  barX: c.querySelector<HTMLElement>('.scroll-area-bar[data-orientation="horizontal"]'),
});
/** A 200 × 300 viewport over 800px of content (and 600px wide when `wide`), with 200 × 300 tracks. */
function overflowing(c: HTMLElement, wide = false) {
  const p = parts(c);
  size(p.viewport, { clientHeight: 200, scrollHeight: 800, clientWidth: 300, scrollWidth: wide ? 600 : 300 });
  if (p.barY) size(p.barY, { clientHeight: 200, clientWidth: 10 });
  if (p.barX) size(p.barX, { clientWidth: 300, clientHeight: 10 });
  fireEvent.scroll(p.viewport);
  return p;
}

describe("ScrollArea", () => {
  it("a native scroller with overlay bars hidden from assistive technology; native props on the root", () => {
    const ref = createRef<HTMLDivElement>(), viewportRef = createRef<HTMLDivElement>();
    const { container } = render(
      <ScrollArea ref={ref} viewportRef={viewportRef} className="mine" style={{ maxHeight: 240 }} data-testid="a">
        <p>알림 1</p>
      </ScrollArea>,
    );
    const p = parts(container);
    expect(ref.current).toBe(p.root);
    expect(viewportRef.current).toBe(p.viewport);
    expect(p.root).toHaveClass("scroll-area", "mine");
    expect(p.root).toHaveAttribute("data-type", "hover");
    expect(p.root).toHaveAttribute("data-scrollbars", "both");
    expect(p.root).toHaveAttribute("data-testid", "a");
    expect(p.root.style.maxHeight).toBe("240px");
    expect(p.viewport).toHaveTextContent("알림 1");
    expect(p.barY).toHaveAttribute("aria-hidden", "true");
    expect(p.barX).toHaveAttribute("aria-hidden", "true");
    // Nothing to scroll: no Tab stop, no role.
    expect(p.viewport).not.toHaveAttribute("tabindex");
    expect(p.viewport).not.toHaveAttribute("role");
  });

  it("named: the viewport is a region; scrollbars picks the bars", () => {
    const { container } = render(<ScrollArea aria-label="최근 활동" scrollbars="vertical" type="always">내용</ScrollArea>);
    expect(screen.getByRole("region", { name: "최근 활동" })).toHaveClass("scroll-area-viewport");
    const p = parts(container);
    expect(p.barY).not.toBeNull();
    expect(p.barX).toBeNull();
    expect(p.root).toHaveAttribute("data-type", "always");
  });

  it("overflowing: a Tab stop, the thumb sized and placed by the scroll position, edges marked", () => {
    const { container } = render(<ScrollArea>긴 내용</ScrollArea>);
    const p = overflowing(container);
    expect(p.root).toHaveAttribute("data-overflow-y");
    expect(p.root).not.toHaveAttribute("data-overflow-x");
    expect(p.viewport).toHaveAttribute("tabindex", "0");
    const thumb = p.barY!.querySelector<HTMLElement>(".scroll-area-thumb")!;
    expect(thumb.style.height).toBe("50px"); // 200 × 200 / 800
    expect(at(thumb)).toEqual({ x: 0, y: 0 });
    expect(p.root).not.toHaveAttribute("data-more-top");
    expect(p.root).toHaveAttribute("data-more-bottom");
    p.viewport.scrollTop = 300; // half of 600
    fireEvent.scroll(p.viewport);
    expect(at(thumb)).toEqual({ x: 0, y: 75 }); // half of 150
    expect(p.root).toHaveAttribute("data-more-top");
    expect(p.root).toHaveAttribute("data-more-bottom");
    p.viewport.scrollTop = 600;
    fireEvent.scroll(p.viewport);
    expect(p.root).not.toHaveAttribute("data-more-bottom");
  });

  it("a thumb is never shorter than 24px", () => {
    const { container } = render(<ScrollArea>아주 긴 내용</ScrollArea>);
    const p = parts(container);
    size(p.viewport, { clientHeight: 200, scrollHeight: 20000, clientWidth: 300, scrollWidth: 300 });
    size(p.barY!, { clientHeight: 200 });
    fireEvent.scroll(p.viewport);
    expect(p.barY!.querySelector<HTMLElement>(".scroll-area-thumb")!.style.height).toBe("24px");
  });

  it("right to left: the horizontal thumb starts at the right and the edges are physical", () => {
    const { container } = render(<div dir="rtl"><ScrollArea>넓은 표</ScrollArea></div>);
    const p = overflowing(container, true);
    const thumb = p.barX!.querySelector<HTMLElement>(".scroll-area-thumb")!;
    expect(thumb.style.width).toBe("150px");
    expect(at(thumb)).toEqual({ x: 150, y: 0 }); // at the right end of a 300px track
    expect(p.root).toHaveAttribute("data-more-left");
    expect(p.root).not.toHaveAttribute("data-more-right");
    p.viewport.scrollLeft = -300; // the far (left) end
    fireEvent.scroll(p.viewport);
    expect(at(thumb)).toEqual({ x: 0, y: 0 });
    expect(p.root).toHaveAttribute("data-more-right");
    expect(p.root).not.toHaveAttribute("data-more-left");
  });

  it("dragging the thumb scrolls the content by the content-to-track ratio", () => {
    const { container } = render(<ScrollArea>긴 내용</ScrollArea>);
    const p = overflowing(container);
    const thumb = p.barY!.querySelector<HTMLElement>(".scroll-area-thumb")!;
    fireEvent.pointerDown(thumb, { button: 0, clientY: 10, pointerId: 1 });
    expect(p.root).toHaveAttribute("data-dragging");
    fireEvent.pointerMove(thumb, { clientY: 40, pointerId: 1 });
    expect(p.viewport.scrollTop).toBe(120); // 30px of a 150px room over 600px of content
    fireEvent.pointerUp(thumb, { pointerId: 1 });
    expect(p.root).not.toHaveAttribute("data-dragging");
    fireEvent.pointerMove(thumb, { clientY: 100, pointerId: 1 });
    expect(p.viewport.scrollTop).toBe(120);
  });

  it("a press on the track jumps the thumb's middle there", () => {
    const { container } = render(<ScrollArea>긴 내용</ScrollArea>);
    const p = overflowing(container);
    const to = vi.fn();
    p.viewport.scrollTo = to as unknown as typeof p.viewport.scrollTo;
    vi.spyOn(p.barY!, "getBoundingClientRect").mockReturnValue({ top: 0, left: 0 } as DOMRect);
    fireEvent.pointerDown(p.barY!, { button: 0, clientY: 175, pointerId: 1 }); // thumb 150–200: the end
    expect(to).toHaveBeenCalledWith({ top: 600, behavior: "auto" });
    fireEvent.pointerUp(p.barY!, { pointerId: 1 });
  });

  it("scrolling marks the root for a moment; onScroll still reaches the viewport's listener", () => {
    vi.useFakeTimers();
    const onScroll = vi.fn();
    const { container } = render(<ScrollArea type="scroll" onScroll={onScroll} scrollHideDelay={900}>긴 내용</ScrollArea>);
    const p = overflowing(container);
    expect(p.root.style.getPropertyValue("--scroll-area-hide-delay")).toBe("900ms");
    expect(p.root).toHaveAttribute("data-scrolling");
    expect(onScroll).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(200));
    expect(p.root).not.toHaveAttribute("data-scrolling");
  });

  it("edges: shadow draws four edge shades; fade marks the root; tabIndex given wins", () => {
    const { container, rerender } = render(<ScrollArea edges="shadow" tabIndex={-1}>내용</ScrollArea>);
    expect(container.querySelectorAll(".scroll-area-edge")).toHaveLength(4);
    expect(parts(container).root).toHaveAttribute("data-edges", "shadow");
    overflowing(container);
    expect(parts(container).viewport).toHaveAttribute("tabindex", "-1");
    rerender(<ScrollArea edges="fade">내용</ScrollArea>);
    expect(container.querySelectorAll(".scroll-area-edge")).toHaveLength(0);
    expect(parts(container).root).toHaveAttribute("data-edges", "fade");
  });
});
