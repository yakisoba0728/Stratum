import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { LocaleProvider } from "../locale/index.js";
import { IncidentBanner, incidentTone, type Incident } from "./IncidentBanner.js";

const A: Incident = { id: "a", title: "결제 지연", severity: "major", services: ["결제 API", "웹훅"], startedAt: "2026-12-14T03:00:00Z", description: "일부 카드 결제가 늦습니다.", action: <a href="#s">상태 페이지</a> };
const B: Incident = { id: "b", title: "알림 누락", severity: "minor", status: "monitoring" };
const C: Incident = { id: "c", title: "정기 점검", severity: "maintenance", status: "identified" };

describe("IncidentBanner", () => {
  it("a named region with the tone, title, status word, affected services, start time and action", () => {
    const { container } = render(<IncidentBanner incidents={[A]} data-testid="b" className="x" />);
    const region = screen.getByRole("region", { name: "장애 알림" });
    expect(region).toHaveClass("incidentbanner", "x");
    const item = container.querySelector(".incidentbanner-item")!;
    expect(item).toHaveAttribute("data-tone", "danger");
    expect(item.querySelector(".incidentbanner-title")).toHaveTextContent("결제 지연");
    expect(item.querySelector(".incidentbanner-status")).toHaveTextContent("조사 중");
    expect(item.querySelector(".incidentbanner-services")).toHaveTextContent("영향: 결제 API, 웹훅");
    expect(item.querySelector(".incidentbanner-time time")).toHaveAttribute("datetime", "2026-12-14T03:00:00.000Z");
    expect(item.querySelector(".incidentbanner-time")).toHaveTextContent(/시작$/);
    expect(screen.getByRole("link", { name: "상태 페이지" })).toBeInTheDocument();
    expect(item.querySelector(".incidentbanner-icon")).toHaveAttribute("aria-hidden", "true");
  });

  it("tones: minor amber, maintenance accent, critical red, resolved green", () => {
    expect(incidentTone({ severity: "minor" })).toBe("warning");
    expect(incidentTone({ severity: "maintenance" })).toBe("info");
    expect(incidentTone({ severity: "critical" })).toBe("danger");
    expect(incidentTone({})).toBe("danger");
    expect(incidentTone({ severity: "critical", status: "resolved" })).toBe("success");
  });

  it("several: one at a time with a count and previous/next", () => {
    const { container } = render(<IncidentBanner incidents={[A, B, C]} />);
    const position = container.querySelector(".incidentbanner-position")!;
    expect(position).toHaveTextContent("3건 중 1번째");
    expect(screen.getByRole("button", { name: "이전 알림" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "다음 알림" }));
    expect(position).toHaveTextContent("3건 중 2번째");
    expect(container.querySelector(".incidentbanner-title")).toHaveTextContent("알림 누락");
    const next = screen.getByRole("button", { name: "다음 알림" });
    next.focus();
    fireEvent.click(next);
    // Off at the last one, but still focusable and focused (aria-disabled, not disabled); a click does nothing.
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(next).toBeEnabled();
    expect(next).toHaveFocus();
    fireEvent.click(next);
    expect(position).toHaveTextContent("3건 중 3번째");
    expect(container.querySelectorAll(".incidentbanner-item")).toHaveLength(1);
  });

  it("list: all stacked, no pager", () => {
    const { container } = render(<IncidentBanner incidents={[A, B, C]} layout="list" level={2} />);
    expect(container.querySelectorAll(".incidentbanner-item")).toHaveLength(3);
    expect(container.querySelector(".incidentbanner-pager")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["결제 지연", "알림 누락", "정기 점검"]);
  });

  it("folding and hiding go through callbacks the app can store", () => {
    const folds: string[][] = [], hides: string[][] = [];
    const { container } = render(<IncidentBanner incidents={[A, B]} layout="list" onCollapsedChange={(v) => folds.push(v)} onDismissedChange={(v) => hides.push(v)} />);
    const fold = screen.getAllByRole("button", { name: "접기" })[0]!;
    expect(fold).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(fold);
    expect(folds).toEqual([["a"]]);
    expect(container.querySelector(".incidentbanner-item")).toHaveAttribute("data-collapsed");
    expect(container.querySelector(".incidentbanner-services")).toBeNull();
    expect(screen.getAllByRole("button", { name: "자세히" })[0]).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getAllByRole("button", { name: "이 알림 숨기기" })[1]!);
    expect(hides).toEqual([["b"]]);
    expect(container.querySelectorAll(".incidentbanner-item")).toHaveLength(1);
  });

  it("controlled dismissed: the app's list decides; none left renders no region but keeps the announcer", () => {
    function App() {
      const [gone, setGone] = useState<string[]>([]);
      return <IncidentBanner incidents={[A]} dismissed={gone} onDismissedChange={setGone} />;
    }
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "이 알림 숨기기" }));
    expect(screen.queryByRole("region")).toBeNull();
    expect(container.querySelector(".incidentbanner-announcer [role=status]")).not.toBeNull();
    expect(document.documentElement.style.getPropertyValue("--incidentbanner-height")).toBe("");
  });

  it("announces incidents that arrive later (critical ones assertively), not those there from the start", () => {
    const { container, rerender } = render(<IncidentBanner incidents={[B]} />);
    const polite = container.querySelector(".incidentbanner-announcer [role=status]")!;
    const urgent = container.querySelector(".incidentbanner-announcer [role=alert]")!;
    expect(polite.textContent).toBe("");
    rerender(<IncidentBanner incidents={[B, C]} />);
    expect(polite.textContent).toBe("새 장애 알림: 정기 점검, 원인 확인");
    expect(urgent.textContent).toBe("");
    rerender(<IncidentBanner incidents={[B, C, { id: "d", title: <b>DB</b>, announcement: "데이터베이스 장애", severity: "critical" }]} />);
    expect(urgent.textContent).toBe("새 장애 알림: 데이터베이스 장애, 조사 중");
    rerender(<IncidentBanner incidents={[B, C, { id: "e", title: "조용히" }]} announce={false} />);
    expect(urgent.textContent).toBe("새 장애 알림: 데이터베이스 장애, 조사 중");
  });

  it("sets --incidentbanner-height on <html> while shown; English words", () => {
    const { unmount } = render(<LocaleProvider locale="en"><IncidentBanner incidents={[B, C]} sticky /></LocaleProvider>);
    expect(document.documentElement.style.getPropertyValue("--incidentbanner-height")).toMatch(/px$/);
    expect(screen.getByRole("region", { name: "Incident notices" })).toHaveAttribute("data-sticky");
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Monitoring")).toBeInTheDocument();
    unmount();
    expect(document.documentElement.style.getPropertyValue("--incidentbanner-height")).toBe("");
  });
});
