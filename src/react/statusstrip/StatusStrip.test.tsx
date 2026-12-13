import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "../locale/index.js";
import { StatusStrip } from "./StatusStrip.js";
import { formatUptime, summarizeStatus, uptimePercent, uptimeStatus } from "./aggregate.js";

const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}T00:00:00Z`;

describe("aggregates", () => {
  it("uptime: the mean of the slots with data; its status by thresholds; formatted without rounding up", () => {
    expect(uptimePercent([{ date: 0, uptime: 100 }, { date: 1, uptime: 99 }, { date: 2 }])).toBe(99.5);
    expect(uptimePercent([{ date: 0 }])).toBeNull();
    expect(uptimePercent([{ date: 0, uptime: 120 }, { date: 1, uptime: -5 }])).toBe(50);
    expect(uptimeStatus(100)).toBe("operational");
    expect(uptimeStatus(99.5)).toBe("degraded");
    expect(uptimeStatus(97)).toBe("partial-outage");
    expect(uptimeStatus(80)).toBe("outage");
    expect(uptimeStatus(null)).toBe("unknown");
    expect(uptimeStatus(99.95, [99.99, 99.9, 99])).toBe("degraded");
    expect(formatUptime(99.996, "en")).toBe("99.99%");
    expect(formatUptime(100, "en")).toBe("100%");
    expect(formatUptime(undefined)).toBeNull();
  });

  it("summary: the worst status and how many share it", () => {
    expect(summarizeStatus([{ status: "operational" }, { status: "degraded" }, { status: "degraded" }])).toEqual({ status: "degraded", count: 2, total: 3 });
    expect(summarizeStatus([{ status: "operational" }])).toEqual({ status: "operational", count: 1, total: 1 });
    expect(summarizeStatus([])).toEqual({ status: "operational", count: 0, total: 0 });
  });
});

describe("StatusStrip", () => {
  const services = [
    { name: "결제 API", status: "operational" as const, history: [{ date: day(12), uptime: 100 }, { date: day(13), uptime: 98, incidents: 2 }, { date: day(14) }] },
    { name: "웹훅", status: "degraded" as const },
    { name: "알림", status: "degraded" as const },
  ];

  it("a named region: a summary from the worst status, a row per service with its word", () => {
    const { container } = render(<StatusStrip services={services} data-testid="s" className="x" />);
    const region = screen.getByRole("region", { name: "서비스 상태" });
    expect(region).toHaveClass("statusstrip", "x");
    expect(region).toHaveAttribute("data-status", "degraded");
    expect(container.querySelector(".statusstrip-summary")).toHaveTextContent("2개 서비스 성능 저하");
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((r) => r.querySelector(".statusstrip-row")!.textContent)).toEqual(["결제 API정상", "웹훅성능 저하", "알림성능 저하"]);
  });

  it("all operational; a heading level; English", () => {
    render(
      <LocaleProvider locale="en">
        <StatusStrip services={[{ name: "API", status: "operational" }]} level={2} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("All systems operational");
  });

  it("history: a group of named cells (date, uptime, incidents), one Tab stop, arrows move; uptime summary", () => {
    const { container } = render(<StatusStrip services={services} />);
    const group = screen.getByRole("group", { name: "결제 API, 지난 3일 업타임" });
    const cells = [...group.querySelectorAll<HTMLElement>(".statusstrip-cell")];
    expect(cells.map((c) => c.getAttribute("aria-label"))).toEqual(["12월 12일: 업타임 100%", "12월 13일: 업타임 98.00%, 사건 2건", "12월 14일: 데이터 없음"]);
    expect(cells.map((c) => c.getAttribute("data-status"))).toEqual(["operational", "partial-outage", "unknown"]);
    expect(cells.map((c) => c.tabIndex)).toEqual([-1, -1, 0]);
    act(() => cells[2]!.focus());
    const tip = container.querySelector(".statusstrip-tip")!;
    expect(tip).toHaveAttribute("data-open");
    expect(tip).toHaveTextContent("12월 14일: 데이터 없음");
    expect(tip).toHaveAttribute("aria-hidden", "true");
    fireEvent.keyDown(cells[2]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(cells[1]);
    expect(tip).toHaveTextContent("사건 2건");
    fireEvent.keyDown(cells[1]!, { key: "Home" });
    expect(document.activeElement).toBe(cells[0]);
    expect(cells.map((c) => c.tabIndex)).toEqual([0, -1, -1]);
    fireEvent.keyDown(cells[0]!, { key: "End" });
    expect(document.activeElement).toBe(cells[2]);
    fireEvent.keyDown(cells[2]!, { key: "Escape" });
    expect(tip).not.toHaveAttribute("data-open");
    expect(container.querySelector(".statusstrip-uptime")).toHaveTextContent("업타임 99.00%");
  });

  it("the narrow toggle controls the list; controlled expanded", () => {
    const seen: boolean[] = [];
    render(<StatusStrip services={services} onExpandedChange={(v) => seen.push(v)} />);
    const toggle = screen.getByRole("button", { name: "서비스별 상태 보기" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toHaveClass("statusstrip-services");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent("서비스별 상태 접기");
    expect(screen.getByRole("region")).toHaveAttribute("data-expanded");
    expect(seen).toEqual([true]);
  });

  it("history={false}, a custom summary, hourly dates", () => {
    const { container, rerender } = render(<StatusStrip services={services} history={false} summary="점검 공지 참고" />);
    expect(container.querySelector(".statusstrip-cells")).toBeNull();
    expect(container.querySelector(".statusstrip-summary")).toHaveTextContent("점검 공지 참고");
    rerender(<StatusStrip services={[{ name: "API", status: "operational", history: [{ date: day(14), uptime: 100 }] }]} period="hour" formatDate={(d, p) => `${p}:${d.getUTCDate()}`} />);
    expect(container.querySelector(".statusstrip-cell")).toHaveAttribute("aria-label", "hour:14: 업타임 100%");
    expect(container.querySelector(".statusstrip-axis")).toHaveTextContent("1시간 전");
  });
});
