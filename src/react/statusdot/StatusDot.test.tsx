import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocaleProvider } from "../locale/index.js";
import { StatusDot } from "./StatusDot.js";
import { isStatusName, statusRank, statusTone, worstStatus } from "./status.js";

describe("status helpers", () => {
  it("maps statuses to tones, ranks them and finds the worst", () => {
    expect(statusTone("operational")).toBe("success");
    expect(statusTone("degraded")).toBe("warning");
    expect(statusTone("outage")).toBe("danger");
    expect(statusTone("maintenance")).toBe("info");
    expect(statusTone("bogus")).toBe("unknown");
    expect(statusRank("outage")).toBeGreaterThan(statusRank("partial-outage"));
    expect(statusRank("unknown")).toBeGreaterThan(statusRank("operational"));
    expect(statusRank("maintenance")).toBeLessThan(statusRank("degraded"));
    expect(worstStatus(["operational", "degraded", "maintenance"])).toBe("degraded");
    expect(worstStatus([])).toBe("unknown");
    expect(isStatusName("outage")).toBe(true);
    expect(isStatusName("toString")).toBe(false);
  });
});

describe("StatusDot", () => {
  it("alone, reads the status word; the mark is hidden; native props pass through", () => {
    const { container } = render(<StatusDot status="degraded" data-testid="d" className="x" />);
    const el = screen.getByTestId("d");
    expect(el).toHaveClass("statusdot", "x");
    expect(el).toHaveAttribute("data-tone", "warning");
    expect(el).toHaveAttribute("data-status", "degraded");
    expect(el).toHaveTextContent("성능 저하");
    expect(container.querySelector(".statusdot-mark")).toHaveAttribute("aria-hidden", "true");
  });

  it("with visible text, reads only that unless a label is given; label='' reads nothing extra", () => {
    render(
      <>
        <StatusDot status="outage" data-testid="a">결제 API</StatusDot>
        <StatusDot status="outage" label="장애" data-testid="b">결제 API</StatusDot>
        <StatusDot status="outage" label="" data-testid="c" />
      </>,
    );
    expect(screen.getByTestId("a")).toHaveTextContent(/^결제 API$/);
    expect(screen.getByTestId("b")).toHaveTextContent("결제 API 장애");
    expect(screen.getByTestId("c").textContent).toBe("");
  });

  it("tone over status; size, shape, icon and pulse are attributes; English words", () => {
    render(
      <LocaleProvider locale="en">
        <StatusDot tone="danger" status="operational" size="sm" mark="shape" pulse data-testid="a" />
        <StatusDot status="maintenance" mark="icon" data-testid="b" />
        <StatusDot data-testid="c" />
      </LocaleProvider>,
    );
    const a = screen.getByTestId("a");
    expect(a).toHaveAttribute("data-tone", "danger");
    expect(a).toHaveAttribute("data-size", "sm");
    expect(a).toHaveAttribute("data-mark", "shape");
    expect(a).toHaveAttribute("data-pulse");
    expect(a).toHaveTextContent("Operational");
    expect(screen.getByTestId("b").querySelector("svg")).not.toBeNull();
    expect(screen.getByTestId("b")).toHaveTextContent("Maintenance");
    expect(screen.getByTestId("c")).toHaveAttribute("data-tone", "neutral");
    expect(screen.getByTestId("c")).toHaveTextContent("Inactive");
  });
});
