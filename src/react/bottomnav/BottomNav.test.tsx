import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { AppShell } from "../shell/AppShell.js";
import { BottomNav } from "./index.js";

const Icon = () => <svg aria-hidden data-testid="icon" />;

afterEach(() => {
  document.documentElement.style.removeProperty("--bottomnav-space");
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("BottomNav", () => {
  it("is a named nav landmark of links and buttons; the current one is aria-current=page", () => {
    render(
      <BottomNav>
        <BottomNav.Item icon={<Icon />} label="홈" href="/home" current />
        <BottomNav.Item icon={<Icon />} label="검색" href="/search" />
        <BottomNav.Item icon={<Icon />} label="알림" value="alerts" />
      </BottomNav>,
    );
    const nav = screen.getByRole("navigation", { name: "하단 메뉴" });
    expect(nav).toHaveClass("bottomnav");
    expect(nav).toHaveAttribute("data-hide-above", "900");
    expect(screen.getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "검색" })).toHaveAttribute("href", "/search");
    expect(screen.getByRole("link", { name: "검색" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "알림" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("value: pressing an item makes it current and reports it (uncontrolled and controlled)", async () => {
    const onValueChange = vi.fn();
    render(
      <BottomNav defaultValue="home" onValueChange={onValueChange}>
        <BottomNav.Item icon={<Icon />} label="홈" value="home" />
        <BottomNav.Item icon={<Icon />} label="주문" value="orders" />
      </BottomNav>,
    );
    expect(screen.getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(screen.getByRole("button", { name: "주문" }));
    expect(onValueChange).toHaveBeenCalledWith("orders");
    expect(screen.getByRole("button", { name: "주문" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "홈" })).not.toHaveAttribute("aria-current");

    function Controlled() {
      const [v, setV] = useState("a");
      return (
        <BottomNav aria-label="둘째" value={v} onValueChange={(n) => n !== "locked" && setV(n)}>
          <BottomNav.Item icon={<Icon />} label="가" value="a" />
          <BottomNav.Item icon={<Icon />} label="잠김" value="locked" />
        </BottomNav>
      );
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole("button", { name: "잠김" }));
    expect(screen.getByRole("button", { name: "가" })).toHaveAttribute("aria-current", "page");
  });

  it("onSelect fires for links and buttons; a disabled item is a disabled link that does nothing", async () => {
    const onSelect = vi.fn();
    const onValueChange = vi.fn();
    render(
      <BottomNav onValueChange={onValueChange}>
        <BottomNav.Item icon={<Icon />} label="홈" href="#home" onSelect={onSelect} />
        <BottomNav.Item icon={<Icon />} label="결제" value="pay" disabled onSelect={onSelect} />
      </BottomNav>,
    );
    await userEvent.click(screen.getByRole("link", { name: "홈" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    const off = screen.getByRole("link", { name: "결제" });
    expect(off).toHaveAttribute("aria-disabled", "true");
    expect(off).not.toHaveAttribute("href");
    await userEvent.click(off);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("a badge count is read after the label and capped at 99+; true is a dot", () => {
    render(
      <BottomNav>
        <BottomNav.Item icon={<Icon />} label="알림" value="a" badge={3} />
        <BottomNav.Item icon={<Icon />} label="메시지" value="m" badge={120} />
        <BottomNav.Item icon={<Icon />} label="내 정보" value="me" badge />
        <BottomNav.Item icon={<Icon />} label="설정" value="s" badge={0} />
        <BottomNav.Item icon={<Icon />} label={<em>할 일</em>} value="t" badge={2} />
      </BottomNav>,
    );
    // Named by its content (no aria-label: the visible label and the badge stay in the name's source).
    expect(screen.getByRole("button", { name: "알림 새 항목 3개" })).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("button", { name: "할 일 새 항목 2개" })).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("button", { name: /메시지/ }).querySelector(".bottomnav-badge")).toHaveTextContent("99+");
    expect(screen.getByRole("button", { name: "내 정보" }).querySelector(".bottomnav-badge")).toHaveAttribute("data-dot");
    expect(screen.getByRole("button", { name: "설정" }).querySelector(".bottomnav-badge")).toBeNull();
  });

  it("renderLink renders links through the router; inside an AppShell, the shell's renderLink is used", () => {
    const Link = vi.fn((p: { href: string }) => <a {...p} data-router="" />);
    const { unmount } = render(
      <BottomNav renderLink={(p) => <Link {...p} />}>
        <BottomNav.Item icon={<Icon />} label="홈" href="/home" />
      </BottomNav>,
    );
    expect(screen.getByRole("link", { name: "홈" })).toHaveAttribute("data-router");
    unmount();
    render(
      <AppShell sidebar={null} renderLink={(p) => <a {...p} data-shell="" />}>
        <BottomNav>
          <BottomNav.Item icon={<Icon />} label="홈" href="/home" />
        </BottomNav>
      </AppShell>,
    );
    expect(screen.getByRole("link", { name: "홈" })).toHaveAttribute("data-shell");
  });

  it("files its height as --bottomnav-space on :root while shown, and takes it back on unmount", () => {
    const spy = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(65);
    const { unmount } = render(
      <BottomNav>
        <BottomNav.Item icon={<Icon />} label="홈" value="home" />
      </BottomNav>,
    );
    expect(document.documentElement.style.getPropertyValue("--bottomnav-space")).toBe("65px");
    unmount();
    expect(document.documentElement.style.getPropertyValue("--bottomnav-space")).toBe("");
    spy.mockRestore();
  });

  it("hideOnScroll: hides while scrolling down, comes back scrolling up, at the top, or on focus", () => {
    render(
      <BottomNav hideOnScroll>
        <BottomNav.Item icon={<Icon />} label="홈" value="home" />
      </BottomNav>,
    );
    const nav = screen.getByRole("navigation");
    const scrollTo = (y: number) => {
      Object.defineProperty(window, "scrollY", { value: y, configurable: true });
      act(() => void fireEvent.scroll(window));
    };
    scrollTo(4);
    expect(nav).not.toHaveAttribute("data-away");
    scrollTo(60);
    expect(nav).toHaveAttribute("data-away", "");
    scrollTo(56);
    expect(nav).toHaveAttribute("data-away");
    scrollTo(30);
    expect(nav).not.toHaveAttribute("data-away");
    scrollTo(200);
    expect(nav).toHaveAttribute("data-away");
    act(() => screen.getByRole("button", { name: "홈" }).focus());
    expect(nav).not.toHaveAttribute("data-away");
    // While focus is on the bar, scrolling down (focusing it may scroll the page itself) leaves it in place.
    scrollTo(400);
    expect(nav).not.toHaveAttribute("data-away");
    act(() => screen.getByRole("button", { name: "홈" }).blur());
    scrollTo(600);
    expect(nav).toHaveAttribute("data-away", "");
    scrollTo(0);
    expect(nav).not.toHaveAttribute("data-away");
  });

  it("hideAbove: false shows it at every width; another width is watched with matchMedia", () => {
    const listeners: (() => void)[] = [];
    const mq = { matches: true, addEventListener: (_: string, f: () => void) => listeners.push(f), removeEventListener: () => {} };
    const orig = window.matchMedia;
    window.matchMedia = vi.fn(() => mq) as unknown as typeof window.matchMedia;
    const { rerender } = render(<BottomNav hideAbove={600}><BottomNav.Item icon={<Icon />} label="홈" /></BottomNav>);
    expect(window.matchMedia).toHaveBeenCalledWith("(min-width: 600.02px)");
    expect(screen.getByRole("navigation")).toHaveAttribute("data-above");
    mq.matches = false;
    act(() => listeners.forEach((f) => f()));
    expect(screen.getByRole("navigation")).not.toHaveAttribute("data-above");
    rerender(<BottomNav hideAbove={false}><BottomNav.Item icon={<Icon />} label="홈" /></BottomNav>);
    expect(screen.getByRole("navigation")).not.toHaveAttribute("data-hide-above");
    window.matchMedia = orig;
  });

  it("passes className, style and native props, forwards ref; English; renders on the server", () => {
    const ref = { current: null as HTMLElement | null };
    render(
      <LocaleProvider locale="en">
        <BottomNav ref={ref} className="mine" style={{ color: "red" }} data-x="1">
          <BottomNav.Item icon={<Icon />} label="Inbox" value="i" badge={2} className="item" data-y="2" />
        </BottomNav>
      </LocaleProvider>,
    );
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(ref.current).toBe(nav);
    expect(nav).toHaveClass("bottomnav", "mine");
    expect(nav).toHaveAttribute("data-x", "1");
    expect(nav.style.color).toBe("red");
    const item = screen.getByRole("button", { name: "Inbox 2 new" });
    expect(item).toHaveClass("bottomnav-item", "item");
    expect(item).toHaveAttribute("data-y", "2");
    expect(renderToString(<BottomNav><BottomNav.Item icon={<Icon />} label="홈" href="/" current /></BottomNav>)).toContain('aria-current="page"');
  });
});
