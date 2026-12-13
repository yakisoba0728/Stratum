import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installLayout, uninstallLayout } from "../virtual/test-layout.js";
import { ActivityFeed, type ActivityItem } from "./ActivityFeed.js";

// The feed's box is 200px; items are 72px (the estimate), day headings 36px.
beforeEach(() => installLayout({ scrollers: ["activity-feed-scroller"], lists: ["activity-feed-list"] }));
afterEach(() => {
  uninstallLayout();
  vi.useRealTimers();
});

const NOW = new Date(2024, 4, 14, 15, 0).getTime();
const HOUR = 3_600_000;
const event = (i: number, hoursAgo = i): ActivityItem => ({
  id: `e${i}`,
  time: NOW - hoursAgo * HOUR,
  actor: `사람${i}`,
  summary: `님이 파일 ${i}을 올렸습니다`,
});
const scroller = () => document.querySelector<HTMLElement>(".activity-feed-scroller")!;
const articles = () => screen.queryAllByRole("article");

describe("ActivityFeed", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });

  it("a feed of articles, each named by its line and placed in the whole; day headings between them", () => {
    const items = [event(1), event(2), event(30), event(60, 24 * 40)];
    render(<ActivityFeed items={items} style={{ height: 400 }} />);
    const feed = screen.getByRole("feed", { name: "활동" });
    const all = within(feed).getAllByRole("article");
    expect(all).toHaveLength(4);
    expect(all[0]).toHaveAccessibleName("사람1 님이 파일 1을 올렸습니다");
    expect(all[2]).toHaveAttribute("aria-posinset", "3");
    expect(all[2]).toHaveAttribute("aria-setsize", "4");
    expect(all[0]).toHaveAttribute("tabindex", "0");
    const days = [...document.querySelectorAll(".activity-day")];
    expect(days.map((d) => d.textContent)).toEqual(["오늘", "어제", expect.stringMatching(/4월 4일/)]);
    expect(days[0]).toHaveAttribute("aria-hidden", "true");
    // Each item still says when: a relative time.
    expect(within(all[1]!).getByText(/2시간 전/)).toBeInTheDocument();
  });

  it("slots: icon or a toned StatusDot, a target link, content and a status; or renderItem", () => {
    const items: ActivityItem[] = [
      { id: 1, time: NOW, tone: "danger", status: "실패", actor: "CI", summary: "배포가 실패했습니다", target: { label: "#482", href: "/deploys/482" }, content: <blockquote>timeout</blockquote> },
      { id: 2, time: NOW, icon: <svg data-testid="icon" />, tone: "success", summary: "결제 완료" },
    ];
    const { rerender } = render(<ActivityFeed items={items} groupByDay={false} />);
    const [a, b] = articles();
    expect(within(a!).getByRole("link", { name: "#482" })).toHaveAttribute("href", "/deploys/482");
    expect(a).toHaveAccessibleName("CI 배포가 실패했습니다 #482");
    expect(within(a!).getByText("timeout")).toBeInTheDocument();
    // The status: StatusDot's mark in the tone, with the words beside it.
    expect(within(a!).getByText("실패").closest(".statusdot")).toHaveAttribute("data-tone", "danger");
    // The timeline mark: StatusDot's dot, reading nothing (the article says it all).
    const dot = a!.querySelector<HTMLElement>(".activity-marker .statusdot")!;
    expect(dot).toHaveAttribute("data-tone", "danger");
    expect(dot).toHaveAttribute("aria-hidden");
    expect(dot.textContent).toBe("");
    expect(within(b!).getByTestId("icon")).toBeInTheDocument();
    expect(b!.querySelector(".activity-marker")).toHaveAttribute("data-tone", "success");
    expect(document.querySelector(".activity-day")).toBeNull();
    rerender(<ActivityFeed items={items} renderItem={(it) => <p>custom {it.id}</p>} />);
    expect(screen.getByText("custom 1")).toBeInTheDocument();
  });

  it("at the top, new items come in above and the view stays at the top", () => {
    function Live() {
      const [items, setItems] = useState(() => Array.from({ length: 20 }, (_, i) => event(i + 10, 1)));
      return (
        <>
          <button onClick={() => setItems((all) => [event(all.length + 100, 0), ...all])}>new</button>
          <ActivityFeed items={items} groupByDay={false} />
        </>
      );
    }
    render(<Live />);
    fireEvent.click(screen.getByText("new"));
    expect(scroller().scrollTop).toBe(0);
    expect(articles()[0]).toHaveAccessibleName(/사람120/);
    expect(screen.queryByRole("button", { name: /새 이벤트/ })).toBeNull();
  });

  it("with the pointer in it, new items wait above the view behind a button that counts them", () => {
    function Live() {
      const [items, setItems] = useState(() => Array.from({ length: 20 }, (_, i) => event(i + 10, 1)));
      return (
        <>
          <button onClick={() => setItems((all) => [event(all.length + 100, 0), event(all.length + 101, 0), ...all])}>new</button>
          <ActivityFeed items={items} groupByDay={false} data-testid="feed" />
        </>
      );
    }
    render(<Live />);
    fireEvent.pointerEnter(screen.getByTestId("feed"), { pointerType: "mouse" });
    expect(screen.getByTestId("feed")).toHaveAttribute("data-paused");
    fireEvent.click(screen.getByText("new"));
    // The item that was at the top is still there: the view moved down by the two new ones.
    expect(scroller().scrollTop).toBe(2 * 72);
    const button = screen.getByRole("button", { name: "새 이벤트 2개" });
    fireEvent.pointerLeave(screen.getByTestId("feed"));
    // Still scrolled away from the top: still held.
    expect(screen.getByRole("button", { name: "새 이벤트 2개" })).toBeInTheDocument();
    fireEvent.click(button);
    expect(scroller().scrollTop).toBe(0);
    act(() => void fireEvent.scroll(scroller()));
    expect(screen.queryByRole("button", { name: /새 이벤트/ })).toBeNull();
  });

  it("with day headings: today's new items arrive under today's heading, yet are counted and the item read stays put", () => {
    function Live() {
      const [items, setItems] = useState(() => Array.from({ length: 20 }, (_, i) => event(i + 10, 1)));
      return (
        <>
          <button onClick={() => setItems((all) => [event(all.length + 100, 0), event(all.length + 101, 0), ...all])}>new</button>
          <ActivityFeed items={items} data-testid="feed" />
        </>
      );
    }
    render(<Live />);
    expect(document.querySelector(".activity-day")).toHaveTextContent("오늘");
    fireEvent.pointerEnter(screen.getByTestId("feed"), { pointerType: "mouse" });
    fireEvent.click(screen.getByText("new"));
    // The heading stays first; the article that was under it holds the view: it moved down by the two new ones.
    expect(scroller().scrollTop).toBe(2 * 72);
    const button = screen.getByRole("button", { name: "새 이벤트 2개" });
    // The button brings them in, and goes even though the pointer is still on the feed.
    fireEvent.click(button);
    expect(scroller().scrollTop).toBe(0);
    act(() => void fireEvent.scroll(scroller()));
    expect(screen.queryByRole("button", { name: /새 이벤트/ })).toBeNull();
    expect(screen.getByTestId("feed")).toHaveAttribute("data-paused");
  });

  it("scrolled down, new items are counted too; focus moving to the button's place lands on the newest article", async () => {
    function Live() {
      const [items, setItems] = useState(() => Array.from({ length: 20 }, (_, i) => event(i + 10, 1)));
      return (
        <>
          <button onClick={() => setItems((all) => [event(all.length + 100, 0), ...all])}>new</button>
          <ActivityFeed items={items} groupByDay={false} />
        </>
      );
    }
    render(<Live />);
    act(() => {
      scroller().scrollTop = 500;
      fireEvent.scroll(scroller());
    });
    fireEvent.click(screen.getByText("new"));
    expect(scroller().scrollTop).toBe(572);
    const button = screen.getByRole("button", { name: "새 이벤트 1개" });
    act(() => button.focus());
    fireEvent.click(button);
    expect(articles().find((a) => a === document.activeElement)).toHaveAccessibleName(/사람120/);
  });

  it("paused={false} never holds; paused always holds", () => {
    const { rerender } = render(<ActivityFeed items={[event(1)]} paused={false} data-testid="feed" />);
    fireEvent.pointerEnter(screen.getByTestId("feed"), { pointerType: "mouse" });
    expect(screen.getByTestId("feed")).not.toHaveAttribute("data-paused");
    rerender(<ActivityFeed items={[event(1)]} paused data-testid="feed" />);
    expect(screen.getByTestId("feed")).toHaveAttribute("data-paused");
  });

  it("PageDown and PageUp move focus between articles (WAI-ARIA feed)", async () => {
    render(<ActivityFeed items={[event(1), event(2), event(30)]} />);
    const [a, b, c] = articles();
    act(() => a!.focus());
    await userEvent.keyboard("{PageDown}");
    expect(b).toHaveFocus();
    await userEvent.keyboard("{PageDown}");
    expect(c).toHaveFocus();
    await userEvent.keyboard("{PageUp}{PageUp}");
    expect(a).toHaveFocus();
  });

  it("loads more at the end, with aria-busy and a status row; an unknown total is setsize -1", () => {
    const onEndReached = vi.fn();
    const items = Array.from({ length: 8 }, (_, i) => event(i, 1));
    const { rerender } = render(<ActivityFeed items={items} groupByDay={false} onEndReached={onEndReached} hasMore />);
    expect(articles()[0]).toHaveAttribute("aria-setsize", "-1");
    act(() => {
      scroller().scrollTop = 8 * 72 - 200;
      fireEvent.scroll(scroller());
    });
    expect(onEndReached).toHaveBeenCalledTimes(1);
    rerender(<ActivityFeed items={items} groupByDay={false} onEndReached={onEndReached} hasMore loading />);
    expect(screen.getByRole("feed")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("이전 활동 불러오는 중")).toBeInTheDocument();
  });

  it("announces arrivals as one count per burst", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    function Live() {
      const [items, setItems] = useState(() => [event(1)]);
      return (
        <>
          <button onClick={() => setItems((all) => [event(all.length + 100, 0), ...all])}>new</button>
          <ActivityFeed items={items} />
        </>
      );
    }
    render(<Live />);
    fireEvent.click(screen.getByText("new"));
    fireEvent.click(screen.getByText("new"));
    fireEvent.click(screen.getByText("new"));
    act(() => void vi.advanceTimersByTime(1200));
    expect(document.querySelector(".activity-feed-status")).toHaveTextContent("새 이벤트 3개");
  });

  it("empty", () => {
    render(<ActivityFeed items={[]} />);
    expect(screen.getByText("아직 활동이 없습니다")).toBeInTheDocument();
  });

  it("on the server: day headings from `now` in `timeZone`, the first few items only", () => {
    const items = Array.from({ length: 50 }, (_, i) => ({ ...event(i, i * 2), time: Date.UTC(2024, 4, 14, 12) - i * 2 * HOUR }));
    const html = renderToString(<ActivityFeed items={items} now={Date.UTC(2024, 4, 14, 13)} timeZone="UTC" />);
    expect(html).toContain("오늘");
    expect(html.match(/<article/g)!.length).toBeLessThan(15);
  });
});
