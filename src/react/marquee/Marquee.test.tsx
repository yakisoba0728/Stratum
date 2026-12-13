import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "../locale/index.js";
import { Marquee } from "./Marquee.js";

afterEach(() => void delete document.documentElement.dataset.motion);

describe("Marquee", () => {
  it("the content once for everyone, its copies hidden and inert; native props pass through", () => {
    const { container } = render(<Marquee data-testid="m" className="x" aria-label="고객사"><a href="#a">A사</a><span>B사</span></Marquee>);
    const root = screen.getByTestId("m");
    expect(root).toHaveClass("marquee", "x");
    expect(root).toHaveAttribute("aria-label", "고객사");
    const copies = container.querySelectorAll(".marquee-content");
    expect(copies.length).toBeGreaterThanOrEqual(2);
    const clones = container.querySelectorAll(".marquee-clone");
    clones.forEach((c) => {
      expect(c).toHaveAttribute("aria-hidden", "true");
      expect(c).toHaveAttribute("inert");
    });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(container.querySelector(".marquee-content:not(.marquee-clone)")).toHaveTextContent("A사B사");
  });

  it("speed, gap, orientation, reverse and fade are on the element", () => {
    render(<Marquee data-testid="m" speed={80} gap={16} orientation="vertical" reverse fade>x</Marquee>);
    const root = screen.getByTestId("m");
    expect(root).toHaveAttribute("data-orientation", "vertical");
    expect(root).toHaveAttribute("data-reverse");
    expect(root).toHaveAttribute("data-fade");
    expect(root.style.getPropertyValue("--marquee-gap")).toBe("16px");
    // jsdom lays nothing out: one copy measures 0, so a lap is the gap at 80px/s.
    expect(root.style.getPropertyValue("--marquee-duration")).toBe(`${16 / 80}s`);
  });

  it("the pause button stops and restarts it (controlled too); its name says what it does", () => {
    const seen: boolean[] = [];
    render(<Marquee data-testid="m" onPausedChange={(p) => seen.push(p)}>x</Marquee>);
    const button = screen.getByRole("button", { name: "움직임 멈춤" });
    fireEvent.click(button);
    expect(screen.getByTestId("m")).toHaveAttribute("data-paused");
    expect(button).toHaveAccessibleName("움직임 재생");
    fireEvent.click(button);
    expect(screen.getByTestId("m")).not.toHaveAttribute("data-paused");
    expect(seen).toEqual([true, false]);
  });

  it("controls={false}, pauseOnHover={false}; English names", () => {
    const { rerender } = render(<Marquee data-testid="m" controls={false} pauseOnHover={false}>x</Marquee>);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("m")).not.toHaveAttribute("data-hover-pause");
    rerender(<LocaleProvider locale="en"><Marquee defaultPaused>x</Marquee></LocaleProvider>);
    expect(screen.getByRole("button", { name: "Play motion" })).toBeInTheDocument();
  });

  it("reduced motion: the band becomes a scroller that takes focus", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = render(<Marquee>x</Marquee>);
    expect(container.querySelector(".marquee-viewport")).toHaveAttribute("tabindex", "0");
  });
});
