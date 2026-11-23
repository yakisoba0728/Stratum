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
});
