import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Meter } from "./Meter.js";
import { meterTone } from "./tone.js";

describe("meterTone (the <meter> regions)", () => {
  it("no low/high: neutral", () => {
    expect(meterTone(30)).toBe("neutral");
  });
  it("optimum in the middle region: success there, warning on either side", () => {
    const r = { low: 20, high: 80 };
    expect(meterTone(50, r)).toBe("success");
    expect(meterTone(10, r)).toBe("warning");
    expect(meterTone(90, r)).toBe("warning");
    expect(meterTone(20, r)).toBe("success"); // low itself is in the middle region
    expect(meterTone(80, r)).toBe("success");
  });
  it("optimum low (less is better: disk used): success, warning, danger as it rises", () => {
    const r = { low: 60, high: 85, optimum: 0 };
    expect(meterTone(30, r)).toBe("success");
    expect(meterTone(70, r)).toBe("warning");
    expect(meterTone(95, r)).toBe("danger");
  });
  it("optimum high (more is better: battery): danger, warning, success as it rises", () => {
    const r = { low: 20, high: 50, optimum: 100 };
    expect(meterTone(10, r)).toBe("danger");
    expect(meterTone(35, r)).toBe("warning");
    expect(meterTone(80, r)).toBe("success");
  });
  it("clamps, and a range with max at or below min doesn't break", () => {
    expect(meterTone(500, { low: 60, high: 85, optimum: 0 })).toBe("danger");
    expect(meterTone(5, { min: 10, max: 10, low: 10, high: 10 })).toBe("warning"); // max counts as min + 1
  });
});

describe("Meter", () => {
  it("role meter with value, range and value text; the visible label names it", () => {
    const { container } = render(<Meter value={18.4} max={50} label="저장 공간" valueText={(v) => `${v} GB / 50 GB`} low={30} high={45} optimum={0} data-testid="m" />);
    const m = screen.getByRole("meter", { name: "저장 공간" });
    expect(m).toHaveAttribute("aria-valuenow", "18.4");
    expect(m).toHaveAttribute("aria-valuemin", "0");
    expect(m).toHaveAttribute("aria-valuemax", "50");
    expect(m).toHaveAttribute("aria-valuetext", "18.4 GB / 50 GB");
    const root = screen.getByTestId("m");
    expect(root).toHaveAttribute("data-tone", "success");
    expect(root.style.getPropertyValue("--meter")).toBe("0.368");
    // The visible value repeats the value text, hidden from assistive technology (it's in aria-valuetext).
    expect(container.querySelector(".meter-value")).toHaveTextContent("18.4 GB / 50 GB");
    expect(container.querySelector(".meter-value")).toHaveAttribute("aria-hidden", "true");
  });

  it("default value text is the share of the range in percent; thresholds pick the tone", () => {
    const { rerender } = render(<Meter value={92} aria-label="할당량" low={70} high={90} optimum={0} data-testid="m" />);
    const m = screen.getByRole("meter", { name: "할당량" });
    expect(m).toHaveAttribute("aria-valuetext", "92%");
    expect(screen.getByTestId("m")).toHaveAttribute("data-tone", "danger");
    rerender(<Meter value={75} aria-label="할당량" low={70} high={90} optimum={0} data-testid="m" />);
    expect(screen.getByTestId("m")).toHaveAttribute("data-tone", "warning");
    rerender(<Meter value={40} aria-label="할당량" data-testid="m" />);
    expect(screen.getByTestId("m")).toHaveAttribute("data-tone", "neutral");
    // No label: no header unless asked.
    expect(document.querySelector(".meter-header")).toBeNull();
  });

  it("a malformed locale tag falls back to Korean instead of throwing", () => {
    render(<Meter value={40} aria-label="할당량" locale="not a locale!" />);
    expect(screen.getByRole("meter", { name: "할당량" })).toHaveAttribute("aria-valuetext", "40%");
  });

  it("clamps out-of-range values; min above zero", () => {
    render(<><Meter value={140} aria-label="a" data-testid="a" /><Meter value={-5} min={10} max={20} aria-label="b" data-testid="b" /></>);
    expect(screen.getByRole("meter", { name: "a" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByTestId("a").style.getPropertyValue("--meter")).toBe("1");
    expect(screen.getByRole("meter", { name: "b" })).toHaveAttribute("aria-valuenow", "10");
    expect(screen.getByTestId("b")).toHaveAttribute("data-empty");
  });

  it("circle: a ring with the value in the middle and the label beside it", () => {
    const { container } = render(<Meter variant="circle" value={64} label="배터리" low={20} high={50} optimum={100} data-testid="m" />);
    expect(screen.getByTestId("m")).toHaveClass("meter", "meter-circle");
    const m = screen.getByRole("meter", { name: "배터리" });
    expect(m).toHaveClass("meter-ring");
    expect(m.querySelectorAll("circle")).toHaveLength(2);
    expect(container.querySelector(".meter-ring .meter-value")).toHaveTextContent("64%");
    expect(screen.getByTestId("m")).toHaveAttribute("data-tone", "success");
  });

  it("aria-labelledby wins over the label", () => {
    render(<><span id="t">CPU</span><Meter value={10} label="사용률" aria-labelledby="t" /></>);
    expect(screen.getByRole("meter", { name: "CPU" })).toBeInTheDocument();
  });

  it("warns in development (once) when max isn't above min, and counts it as min + 1", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<><Meter value={5} min={10} max={10} aria-label="a" /><Meter value={5} min={10} max={10} aria-label="b" /></>);
    expect(screen.getByRole("meter", { name: "a" })).toHaveAttribute("aria-valuemax", "11");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain("Meter: max (10) must be a number above min (10)");
    warn.mockRestore();
  });
});
