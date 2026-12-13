import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocaleProvider } from "../locale/index.js";
import { RelativeTime } from "../relativetime/index.js";
import { Timeline, TimelineItem } from "./Timeline.js";

const statuses = () => screen.getAllByRole("listitem").map((li) => li.getAttribute("data-status"));
const lines = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".timeline-line")];

const order = (active?: number) => (
  <Timeline active={active} aria-label="주문 진행" data-testid="t">
    <Timeline.Item title="주문 접수" time="10:02">결제를 확인했습니다.</Timeline.Item>
    <Timeline.Item title="상품 준비" time="10:40" />
    <Timeline.Item title="배송 시작" tone="success" />
    <Timeline.Item title="배송 완료" />
  </Timeline>
);

describe("Timeline", () => {
  it("an ordered list of items: a dot, a title, a time and a description each; native props reach the <ol>", () => {
    const { container } = render(order());
    const list = screen.getByRole("list", { name: "주문 진행" });
    expect(list.tagName).toBe("OL");
    expect(list).toHaveAttribute("data-testid", "t");
    expect(list.parentElement).toHaveClass("timeline-frame");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    const first = screen.getAllByRole("listitem")[0]!;
    expect(first.querySelector(".timeline-title")).toHaveTextContent("주문 접수");
    expect(first.querySelector(".timeline-time")).toHaveTextContent("10:02");
    expect(first.querySelector(".timeline-body")).toHaveTextContent("결제를 확인했습니다.");
    expect(first.querySelector(".timeline-dot")).toHaveAttribute("aria-hidden", "true");
    // A line after every item but the last; none filled without `active`.
    expect(lines(container)).toHaveLength(3);
    expect(lines(container).filter((l) => l.hasAttribute("data-filled"))).toHaveLength(0);
    expect(statuses()).toEqual(["done", "done", "done", "done"]);
  });

  it("active: done before it, current at it (aria-current), upcoming after; the line fills up to it", () => {
    const { container, rerender } = render(order(2));
    expect(statuses()).toEqual(["done", "done", "current", "upcoming"]);
    expect(screen.getAllByRole("listitem")[2]).toHaveAttribute("aria-current", "step");
    expect(lines(container).map((l) => l.hasAttribute("data-filled"))).toEqual([true, true, false]);
    // Moving on fills the next line; lines that change together are ordered from where it was.
    rerender(order(4));
    expect(statuses()).toEqual(["done", "done", "done", "done"]);
    expect(lines(container).map((l) => l.style.getPropertyValue("--timeline-order"))).toEqual(["0", "0", "0"]);
    rerender(order(1));
    expect(lines(container).map((l) => l.hasAttribute("data-filled"))).toEqual([true, false, false]);
    expect(lines(container).map((l) => l.style.getPropertyValue("--timeline-order"))).toEqual(["0", "1", "0"]);
  });

  it("tone, icon and alternating sides", () => {
    render(
      <Timeline align="alternate" size="sm">
        <TimelineItem title="가입" icon={<svg data-testid="i" />} tone="success" />
        <TimelineItem title="첫 결제" tone="warning" />
      </Timeline>,
    );
    const [a, b] = screen.getAllByRole("listitem");
    expect(screen.getByRole("list")).toHaveAttribute("data-align", "alternate");
    expect(screen.getByRole("list")).toHaveAttribute("data-size", "sm");
    expect(a).toHaveAttribute("data-tone", "success");
    expect(a).toHaveAttribute("data-icon");
    expect(a).toHaveAttribute("data-side", "end");
    expect(b).toHaveAttribute("data-side", "start");
    expect(a!.querySelector(".timeline-dot")).toContainElement(screen.getByTestId("i"));
  });

  it("pending: its own status, a word after the title, and a dashed line toward it", () => {
    const { container } = render(
      <Timeline active={1}>
        <TimelineItem title="신청" />
        <TimelineItem title="검토" />
        <TimelineItem title="승인" pending />
      </Timeline>,
    );
    expect(statuses()).toEqual(["done", "current", "pending"]);
    expect(screen.getAllByRole("listitem")[2]!.querySelector(".timeline-title")).toHaveTextContent("승인, 대기 중");
    expect(lines(container).map((l) => l.hasAttribute("data-dashed"))).toEqual([false, true]);
  });

  it("the pending word follows the provider's language, or the prop", () => {
    const { rerender } = render(<LocaleProvider locale="en"><Timeline><TimelineItem title="Review" pending /></Timeline></LocaleProvider>);
    expect(screen.getByRole("listitem")).toHaveTextContent("Review, Pending");
    rerender(<Timeline><TimelineItem title="검토" pending pendingLabel="" /></Timeline>);
    expect(screen.getByRole("listitem").querySelector(".timeline-status")).toBeNull();
  });

  it("a RelativeTime as the time", () => {
    render(<Timeline><TimelineItem title="댓글" time={<RelativeTime date="2026-11-29T03:00:00Z" now="2026-11-29T03:05:00Z" />} /></Timeline>);
    expect(screen.getByRole("listitem").querySelector(".timeline-time > time.relative-time")).toHaveAttribute("datetime", "2026-11-29T03:00:00.000Z");
  });
});
