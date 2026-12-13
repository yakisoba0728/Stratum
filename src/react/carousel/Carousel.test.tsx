import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { LocaleProvider } from "../locale/index.js";
import { Carousel, CarouselSlide } from "./Carousel.js";

beforeEach(() => void delete document.documentElement.dataset.motion);
afterEach(() => vi.useRealTimers());

const slides = (n = 4) => Array.from({ length: n }, (_, i) => <Carousel.Slide key={i}>상품 {i + 1}</Carousel.Slide>);
const current = () => screen.getAllByRole("button", { name: /번 슬라이드$/ }).findIndex((b) => b.getAttribute("aria-current") === "true");

describe("Carousel", () => {
  it("a region with a role description and name; each slide a group named by its position", () => {
    render(<Carousel aria-label="추천 상품" data-testid="c" className="extra">{slides()}</Carousel>);
    const region = screen.getByRole("region", { name: "추천 상품" });
    expect(region).toHaveAttribute("aria-roledescription", "캐러셀");
    expect(region).toHaveClass("carousel", "extra");
    expect(region).toHaveAttribute("data-testid", "c");
    const groups = screen.getAllByRole("group", { name: /\/ 4$/ });
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual(["1 / 4", "2 / 4", "3 / 4", "4 / 4"]);
    expect(groups[0]).toHaveAttribute("aria-roledescription", "슬라이드");
    const viewport = region.querySelector(".carousel-viewport")!;
    expect(viewport).toHaveAttribute("tabindex", "0");
    expect(viewport).toHaveAttribute("aria-live", "polite");
    for (const b of screen.getAllByRole("button", { name: /슬라이드/ })) expect(b).toHaveAttribute("aria-controls", viewport.id);
  });

  it("previous and next step; the ends stop unless loop; the dots follow and jump", async () => {
    const onIndexChange = vi.fn();
    render(<Carousel aria-label="배너" onIndexChange={onIndexChange}>{slides()}</Carousel>);
    const prev = screen.getByRole("button", { name: "이전 슬라이드" }), next = screen.getByRole("button", { name: "다음 슬라이드" });
    expect(prev).toHaveAttribute("aria-disabled", "true");
    expect(current()).toBe(0);
    await userEvent.click(next);
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    expect(current()).toBe(1);
    expect(prev).not.toHaveAttribute("aria-disabled");
    await userEvent.click(screen.getByRole("button", { name: "4번 슬라이드" }));
    expect(current()).toBe(3);
    expect(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(next);
    expect(current()).toBe(3);
    expect(screen.getByRole("group", { name: "슬라이드 고르기" })).toBeInTheDocument();
  });

  it("loop: next on the last goes to the first, previous on the first to the last", async () => {
    render(<Carousel aria-label="배너" loop defaultIndex={3}>{slides()}</Carousel>);
    expect(screen.getByRole("button", { name: "다음 슬라이드" })).not.toHaveAttribute("aria-disabled");
    await userEvent.click(screen.getByRole("button", { name: "다음 슬라이드" }));
    expect(current()).toBe(0);
    await userEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    expect(current()).toBe(3);
  });

  it("keys: ←/→ (mirrored right to left), Home/End from the slides; ↑/↓ when vertical; not from a text field", () => {
    const { rerender } = render(<Carousel aria-label="후기">{slides()}<CarouselSlide><input aria-label="메모" /></CarouselSlide></Carousel>);
    const region = screen.getByRole("region");
    const viewport = region.querySelector<HTMLElement>(".carousel-viewport")!;
    fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expect(current()).toBe(1);
    fireEvent.keyDown(viewport, { key: "End" });
    expect(current()).toBe(4);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowLeft" });
    expect(current()).toBe(4);
    fireEvent.keyDown(viewport, { key: "Home" });
    expect(current()).toBe(0);
    region.style.direction = "rtl";
    fireEvent.keyDown(viewport, { key: "ArrowLeft" });
    expect(current()).toBe(1);
    rerender(<Carousel aria-label="후기" orientation="vertical">{slides()}</Carousel>);
    fireEvent.keyDown(viewport, { key: "ArrowDown" });
    expect(current()).toBe(2);
    fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expect(current()).toBe(2);
    expect(region).toHaveAttribute("data-orientation", "vertical");
  });

  it("End then Home at once: Home stops the smooth scroll End set off before it has moved", () => {
    // Layout: 480px slides side by side; the view hasn't moved yet (End's smooth scroll is only just starting).
    const W = 480;
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const i = this.classList.contains("carousel-slide") ? [...this.parentElement!.children].indexOf(this) : 0;
      return { left: i * W, right: i * W + W, top: 0, bottom: 100, width: W, height: 100, x: i * W, y: 0, toJSON() {} } as DOMRect;
    });
    const calls: ScrollToOptions[] = [];
    const scrollTo = vi.fn((o: ScrollToOptions) => void calls.push(o));
    try {
      render(<Carousel aria-label="후기">{slides(5)}</Carousel>);
      const viewport = screen.getByRole("region").querySelector<HTMLElement>(".carousel-viewport")!;
      viewport.scrollTo = scrollTo as unknown as HTMLElement["scrollTo"];
      fireEvent.keyDown(viewport, { key: "End" });
      expect(calls).toEqual([{ left: 4 * W, behavior: "smooth" }]);
      fireEvent.keyDown(viewport, { key: "Home" });
      expect(current()).toBe(0);
      // Not a scroll to 0 where the view already is (a no-op that leaves End's running): a pixel away and back, at once.
      expect(calls.slice(1)).toEqual([{ left: 1, behavior: "instant" }, { left: 0, behavior: "instant" }]);
    } finally {
      rect.mockRestore();
    }
  });

  it("several slides in view: one dot per position; none when all fit", () => {
    const { container, rerender } = render(<Carousel aria-label="팀" slidesPerView={2}>{slides(5)}</Carousel>);
    expect(screen.getAllByRole("button", { name: /번 슬라이드$/ })).toHaveLength(4);
    expect(container.querySelector<HTMLElement>(".carousel")!.style.getPropertyValue("--carousel-per-view")).toBe("2");
    rerender(<Carousel aria-label="팀" slidesPerView={{ 0: 1, 600: 3 }}>{slides(5)}</Carousel>);
    expect(container.querySelector<HTMLElement>(".carousel")!.style.getPropertyValue("--carousel-per-view")).toBe("1"); // the smallest before it is measured
    rerender(<Carousel aria-label="팀" slidesPerView={8}>{slides(3)}</Carousel>);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("controlled: follows index, reports requests", async () => {
    function Controlled() {
      const [i, setI] = useState(2);
      return <><Carousel aria-label="일정" index={i} onIndexChange={setI}>{slides()}</Carousel><output data-testid="o">{i}</output></>;
    }
    render(<Controlled />);
    expect(current()).toBe(2);
    await userEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    expect(screen.getByTestId("o")).toHaveTextContent("1");
    expect(current()).toBe(1);
  });

  it("autoplay: moves on by itself, back to the first after the last; the pointer and focus pause it; its button stops it", () => {
    vi.useFakeTimers();
    render(<Carousel aria-label="공지" autoplay={3000}>{slides(3)}</Carousel>);
    const region = screen.getByRole("region");
    const viewport = region.querySelector(".carousel-viewport")!;
    const play = screen.getByRole("button", { name: "자동 넘김 멈춤" });
    // First in the tab order, before the slides.
    expect(region.firstElementChild).toBe(play);
    expect(viewport).toHaveAttribute("aria-live", "off");
    act(() => void vi.advanceTimersByTime(3000));
    expect(current()).toBe(1);
    act(() => void vi.advanceTimersByTime(3000));
    act(() => void vi.advanceTimersByTime(3000));
    expect(current()).toBe(0);
    fireEvent.pointerEnter(region, { pointerType: "mouse" });
    expect(region).toHaveAttribute("data-autoplay", "paused");
    expect(viewport).toHaveAttribute("aria-live", "polite");
    act(() => void vi.advanceTimersByTime(9000));
    expect(current()).toBe(0);
    fireEvent.pointerLeave(region, { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(3000));
    expect(current()).toBe(1);
    fireEvent.click(play);
    expect(play).toHaveAccessibleName("자동 넘김 시작");
    act(() => void vi.advanceTimersByTime(9000));
    expect(current()).toBe(1);
    fireEvent.click(play);
    act(() => play.focus());
    act(() => void vi.advanceTimersByTime(9000));
    expect(current()).toBe(1); // focus inside pauses it
  });

  it("autoplay waits for the user under reduced motion", () => {
    document.documentElement.dataset.motion = "reduce";
    vi.useFakeTimers();
    render(<Carousel aria-label="공지" autoplay>{slides(3)}</Carousel>);
    expect(screen.getByRole("button", { name: "자동 넘김 시작" })).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(20000));
    expect(current()).toBe(0);
  });

  it("English names and positions; labels by prop", () => {
    render(<LocaleProvider locale="en"><Carousel aria-label="Featured" nextLabel="Forward">{slides(2)}</Carousel></LocaleProvider>);
    expect(screen.getByRole("region")).toHaveAttribute("aria-roledescription", "carousel");
    expect(screen.getAllByRole("group", { name: /of 2$/ })[0]).toHaveAttribute("aria-roledescription", "slide");
    expect(screen.getByRole("button", { name: "Forward" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous slide" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Slide 2" })).toBeInTheDocument();
  });
});
