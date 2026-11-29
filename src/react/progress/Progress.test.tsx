import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Progress, Spinner } from "./Progress.js";
import { Skeleton } from "../skeleton/Skeleton.js";

describe("Progress", () => {
  it("determinate: value, range and the fill ratio", () => {
    render(<Progress value={30} max={60} label="업로드" />);
    const bar = screen.getByRole("progressbar", { name: "업로드" });
    expect(bar).toHaveAttribute("aria-valuenow", "30");
    expect(bar).toHaveAttribute("aria-valuemax", "60");
    expect(bar).toHaveAttribute("data-state", "loading");
    expect(bar.style.getPropertyValue("--progress")).toBe("0.5");
  });

  it("clamps out-of-range values and marks completion", () => {
    render(<Progress value={140} />);
    const bar = screen.getByRole("progressbar", { name: "진행률" });
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar).toHaveAttribute("data-state", "complete");
  });

  it("a max of 0 (or less) counts as 1, as <progress> does: never a NaN fill", () => {
    render(<><Progress value={0} max={0} label="빈 폴더" /><Progress value={3} max={0} label="끝난 작업" /><Progress value={2} max={-5} label="음수" /></>);
    const empty = screen.getByRole("progressbar", { name: "빈 폴더" });
    expect(empty.style.getPropertyValue("--progress")).toBe("0");
    expect(empty).toHaveAttribute("aria-valuemax", "1");
    expect(empty).toHaveAttribute("data-state", "loading");
    const done = screen.getByRole("progressbar", { name: "끝난 작업" });
    expect(done.style.getPropertyValue("--progress")).toBe("1");
    expect(done).toHaveAttribute("aria-valuenow", "1");
    expect(done).toHaveAttribute("data-state", "complete");
    expect(screen.getByRole("progressbar", { name: "음수" }).style.getPropertyValue("--progress")).toBe("1");
  });

  it("indeterminate has no value; the circle variant draws a ring", () => {
    const { container } = render(<Progress variant="circle" aria-labelledby="t" />);
    const ring = container.firstElementChild!;
    expect(ring).toHaveClass("progress-circle");
    expect(ring).not.toHaveAttribute("aria-valuenow");
    expect(ring).not.toHaveAttribute("aria-label");
    expect(ring).toHaveAttribute("data-state", "indeterminate");
    expect(ring.querySelectorAll("circle")).toHaveLength(2);
  });

  it("Spinner is a named busy indicator; Skeleton is hidden from assistive tech", () => {
    const { container } = render(<><Spinner size="sm" /><Spinner label="저장 중" /><Skeleton variant="circle" /></>);
    expect(screen.getByRole("progressbar", { name: "불러오는 중" })).toHaveClass("spinner", "spinner-sm");
    expect(screen.getByRole("progressbar", { name: "저장 중" })).toBeInTheDocument();
    expect(container.querySelector(".skeleton")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".skeleton")).toHaveClass("skeleton-circle");
  });

  it("a ring takes Spinner's sizes (lg, 24px, by default); a bar ignores size", () => {
    render(
      <>
        <Progress variant="circle" value={40} size="sm" label="a" />
        <Progress variant="circle" value={40} size="md" label="b" />
        <Progress variant="circle" value={40} label="c" />
        <Progress variant="circle" value={40} size="lg" label="d" />
        <Progress value={40} size="sm" label="e" />
      </>,
    );
    const cls = (n: string) => screen.getByRole("progressbar", { name: n }).className;
    expect([cls("a"), cls("b"), cls("c"), cls("d"), cls("e")]).toEqual([
      "progress-circle progress-circle-sm", "progress-circle progress-circle-md", "progress-circle", "progress-circle", "progress",
    ]);
  });

  it("Skeleton size: an Avatar-sized square for a circle or rect; a text line ignores it", () => {
    const { container } = render(<><Skeleton variant="circle" size="lg" /><Skeleton variant="rect" size="sm" /><Skeleton size="xl" /></>);
    const [c, r, t] = container.querySelectorAll(".skeleton");
    expect(c).toHaveClass("skeleton-circle", "skeleton-lg");
    expect(r).toHaveClass("skeleton-rect", "skeleton-sm");
    expect(t!.className).toBe("skeleton");
  });
});
