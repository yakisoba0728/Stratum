import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Reveal, useReveal } from "./Reveal.js";

// A hand-driven IntersectionObserver: tests call `fire` with the entry they want.
class FakeIO {
  static all: FakeIO[] = [];
  targets: Element[] = [];
  disconnected = false;
  constructor(public callback: IntersectionObserverCallback, public options: IntersectionObserverInit) { FakeIO.all.push(this); }
  observe(el: Element) { this.targets.push(el); }
  unobserve() {}
  disconnect() { this.disconnected = true; }
  takeRecords() { return []; }
  fire(entry: Partial<IntersectionObserverEntry>) {
    act(() => this.callback([{ isIntersecting: true, intersectionRatio: 1, intersectionRect: { height: 100 } as DOMRect, boundingClientRect: { height: 100 } as DOMRect, rootBounds: { height: 800 } as DOMRect, ...entry } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
  }
}

/** Puts the element `top` px from the top of an 800px-tall window. */
const at = (top: number) => vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top, bottom: top + 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: top, toJSON() {} });

beforeEach(() => {
  FakeIO.all = [];
  vi.stubGlobal("IntersectionObserver", FakeIO);
  vi.stubGlobal("innerHeight", 800);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.motion;
});

describe("Reveal", () => {
  it("hides what starts below the fold, and shows it once enough of it scrolls into view", async () => {
    at(1200);
    render(<Reveal data-testid="r">요금제</Reveal>);
    const r = screen.getByTestId("r");
    expect(r).toHaveClass("reveal");
    expect(r).toHaveAttribute("data-reveal", "hidden");
    const io = FakeIO.all[0]!;
    expect(io.targets).toEqual([r]);
    // Barely in view: not yet.
    io.fire({ intersectionRatio: 0.05, intersectionRect: { height: 5 } as DOMRect });
    expect(r).toHaveAttribute("data-reveal", "hidden");
    io.fire({ intersectionRatio: 0.5 });
    expect(r).toHaveAttribute("data-reveal", "shown");
    expect(io.disconnected).toBe(true);
    // jsdom runs no animations: the mark is dropped on the next frame, leaving the element plain.
    await act(() => new Promise(requestAnimationFrame));
    await act(async () => {});
    expect(r).not.toHaveAttribute("data-reveal");
  });

  it("a block taller than the screen plays once it fills that share of the screen", () => {
    at(1200);
    render(<Reveal data-testid="r">긴 내용</Reveal>);
    const r = screen.getByTestId("r");
    // 6000px tall in an 800px view: 15% of it is more than the screen, so a real observer watching at 0.15 never calls
    // back again after the edge comes in (ratio 0, a few pixels in view).
    const tall = { height: 6000 } as DOMRect;
    const first = FakeIO.all[0]!;
    expect(first.options.threshold).toEqual([0, 0.15]);
    first.fire({ intersectionRatio: 0.005, intersectionRect: { height: 30 } as DOMRect, boundingClientRect: tall });
    expect(r).toHaveAttribute("data-reveal", "hidden");
    // It is watched again at the share that fills 15% of the screen: 120px of 6000.
    expect(first.disconnected).toBe(true);
    const next = FakeIO.all[1]!;
    expect(next.targets).toEqual([r]);
    expect(next.options).toMatchObject({ threshold: [0, 0.02], rootMargin: "0px 0px -8% 0px" });
    // A new observer reports the current state at once: still too little, and no third observer.
    next.fire({ intersectionRatio: 0.005, intersectionRect: { height: 30 } as DOMRect, boundingClientRect: tall });
    expect(FakeIO.all).toHaveLength(2);
    expect(r).toHaveAttribute("data-reveal", "hidden");
    // Crossing 0.02 is the call that comes next.
    next.fire({ intersectionRatio: 0.02, intersectionRect: { height: 120 } as DOMRect, boundingClientRect: tall });
    expect(r).toHaveAttribute("data-reveal", "shown");
    expect(next.disconnected).toBe(true);
  });

  it("unmounting disconnects the observer it is watching with now", () => {
    at(1200);
    const { unmount } = render(<Reveal data-testid="r">긴 내용</Reveal>);
    FakeIO.all[0]!.fire({ intersectionRatio: 0.005, intersectionRect: { height: 30 } as DOMRect, boundingClientRect: { height: 6000 } as DOMRect });
    unmount();
    expect(FakeIO.all[1]!.disconnected).toBe(true);
  });

  it("leaves alone what is already on screen, so nothing flashes on load", () => {
    at(300);
    render(<Reveal data-testid="r">첫 화면</Reveal>);
    expect(screen.getByTestId("r")).not.toHaveAttribute("data-reveal");
    expect(FakeIO.all).toHaveLength(0);
  });

  it("never hides under reduced motion or without IntersectionObserver", () => {
    at(1200);
    document.documentElement.dataset.motion = "reduce";
    const { unmount } = render(<Reveal data-testid="r">줄인 동작</Reveal>);
    expect(screen.getByTestId("r")).not.toHaveAttribute("data-reveal");
    unmount();
    delete document.documentElement.dataset.motion;
    vi.stubGlobal("IntersectionObserver", undefined);
    render(<Reveal data-testid="r">관찰자 없음</Reveal>);
    expect(screen.getByTestId("r")).not.toHaveAttribute("data-reveal");
  });

  it("stagger makes a reveal-group; `as`, className, native props and the ref pass through; unmounting disconnects", () => {
    at(1200);
    const ref = { current: null as HTMLUListElement | null };
    const { unmount } = render(
      <Reveal stagger as="ul" ref={ref} className="grid" aria-label="기능" threshold={0.3} rootMargin="0px">
        <li>일정</li><li>파일</li>
      </Reveal>,
    );
    const list = screen.getByRole("list", { name: "기능" });
    expect(list).toBe(ref.current);
    expect(list).toHaveClass("reveal-group", "grid");
    expect(list).not.toHaveClass("reveal");
    expect(FakeIO.all[0]!.options).toMatchObject({ threshold: [0, 0.3], rootMargin: "0px" });
    unmount();
    expect(FakeIO.all[0]!.disconnected).toBe(true);
    expect(ref.current).toBeNull();
  });
});

describe("useReveal", () => {
  it("arms any element it is put on", () => {
    at(1200);
    function Section() {
      const ref = useReveal<HTMLElement>();
      return <section ref={ref} className="reveal" aria-label="후기">후기</section>;
    }
    render(<Section />);
    const s = screen.getByRole("region", { name: "후기" });
    expect(s).toHaveAttribute("data-reveal", "hidden");
    FakeIO.all[0]!.fire({});
    expect(s).toHaveAttribute("data-reveal", "shown");
  });
});

// Type-level (`npm run typecheck`): the ref follows `as`; the default is a div.
void [
  <Reveal key="a" as="ul" ref={{ current: null as HTMLUListElement | null }} />,
  <Reveal key="b" ref={{ current: null as HTMLDivElement | null }} />,
  // @ts-expect-error a list's ref is not a div's
  <Reveal key="c" as="ul" ref={{ current: null as HTMLDivElement | null }} />,
];
