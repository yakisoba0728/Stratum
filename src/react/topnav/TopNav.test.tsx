import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { TopNav } from "./TopNav.js";
import { Button } from "../button/index.js";
import { installPopoverShim } from "../popover/test-popover.js";

// jsdom has no modal <dialog> and no popover: give it just enough.
beforeAll(() => {
  installPopoverShim();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Site(props: Partial<ComponentProps<typeof TopNav>>) {
  return (
    <TopNav menuFooter={<Button href="/signup">무료로 시작</Button>} {...props}>
      <TopNav.Brand href="/" mark="S">스트라텀</TopNav.Brand>
      <TopNav.Links>
        <TopNav.Link href="/features" current>기능</TopNav.Link>
        <TopNav.Link href="/pricing">요금</TopNav.Link>
        <TopNav.Group label="자료">
          <TopNav.Link href="/docs">문서</TopNav.Link>
          <TopNav.Link href="/blog">블로그</TopNav.Link>
        </TopNav.Group>
      </TopNav.Links>
      <TopNav.Actions><Button href="/login" variant="transparent">로그인</Button></TopNav.Actions>
    </TopNav>
  );
}

describe("TopNav", () => {
  it("is a header with a brand link, a named nav of links (the current one aria-current) and the actions", () => {
    render(<Site />);
    const header = screen.getByRole("banner");
    expect(header).toHaveClass("topnav", "topnav-blur");
    expect(header).toHaveAttribute("data-collapse", "md");
    expect(header.firstElementChild).toHaveClass("topnav-inner", "container");
    const brand = screen.getByRole("link", { name: "스트라텀" });
    expect(brand).toHaveAttribute("href", "/");
    expect(brand.querySelector(".topnav-mark")).toHaveAttribute("aria-hidden", "true");
    const nav = screen.getByRole("navigation", { name: "주 메뉴" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["기능", "요금"]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(links[0]).toHaveClass("topnav-link");
    expect(links[1]).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("list")).toHaveClass("topnav-links");
    expect(screen.getByRole("link", { name: "로그인" }).closest(".topnav-actions")).not.toBeNull();
  });

  it("sticky, blur, collapse and size map to classes and attributes", () => {
    render(<Site sticky={false} blur={false} collapse="lg" size="lg" label="사이트" />);
    const header = screen.getByRole("banner");
    expect(header).toHaveClass("topnav", "topnav-static");
    expect(header).not.toHaveClass("topnav-blur");
    expect(header).toHaveAttribute("data-collapse", "lg");
    expect(header.firstElementChild).toHaveClass("container-lg");
    expect(screen.getByRole("navigation", { name: "사이트" })).toBeInTheDocument();
  });

  it("marks itself scrolled once the page scrolls under it", () => {
    let raf: FrameRequestCallback | undefined;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => ((raf = cb), 1));
    render(<Site />);
    const header = screen.getByRole("banner");
    expect(header).not.toHaveAttribute("data-scrolled");
    vi.spyOn(header, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
    vi.stubGlobal("scrollY", 120);
    act(() => { window.dispatchEvent(new Event("scroll")); raf?.(0); });
    expect(header).toHaveAttribute("data-scrolled");
    vi.stubGlobal("scrollY", 0);
    act(() => { window.dispatchEvent(new Event("scroll")); raf?.(0); });
    expect(header).not.toHaveAttribute("data-scrolled");
  });

  it("the menu button opens a drawer with the same links, focuses the current one, and following one closes it", async () => {
    const onOpenChange = vi.fn();
    render(<Site onOpenChange={onOpenChange} />);
    const button = screen.getByRole("button", { name: "메뉴 열기" });
    expect(button).toHaveClass("topnav-menu-btn");
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    const drawer = screen.getByRole("dialog", { name: "메뉴" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    const nav = within(drawer).getByRole("navigation", { name: "주 메뉴" });
    expect(within(nav).getAllByRole("link").map((l) => l.textContent)).toEqual(["기능", "요금", "문서", "블로그"]);
    const current = within(nav).getByRole("link", { name: "기능" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("topnav-drawer-link");
    expect(current).toHaveFocus();
    // The group is a labelled list in the drawer.
    expect(within(nav).getByRole("list", { name: "자료" })).toHaveClass("topnav-drawer-sublist");
    // The footer content.
    expect(within(drawer).getByRole("link", { name: "무료로 시작" })).toHaveAttribute("href", "/signup");
    within(nav).getByRole("link", { name: "요금" }).addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(within(nav).getByRole("link", { name: "요금" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the drawer when the window widens past the fold", () => {
    const listeners: (() => void)[] = [];
    let wide = false;
    vi.stubGlobal("matchMedia", (q: string) => ({ media: q, get matches() { return wide; }, addEventListener: (_: string, fn: () => void) => listeners.push(fn), removeEventListener() {} }));
    const onOpenChange = vi.fn();
    render(<Site defaultOpen onOpenChange={onOpenChange} collapse="sm" />);
    expect(screen.getByRole("dialog", { name: "메뉴" })).toBeInTheDocument();
    wide = true;
    act(() => listeners.forEach((l) => l()));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("collapseOn=\"container\": data-collapse-on, and the drawer closes when the bar itself widens past the fold (not the window)", () => {
    let observed: ResizeObserverCallback | undefined;
    vi.stubGlobal("ResizeObserver", class { constructor(cb: ResizeObserverCallback) { observed = cb; } observe() {} disconnect() {} });
    const media = vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("matchMedia", media);
    let width = 500;
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { top: 0, width: this.classList.contains("topnav") ? width : 0 } as DOMRect;
    });
    const onOpenChange = vi.fn();
    render(<Site defaultOpen onOpenChange={onOpenChange} collapseOn="container" />);
    const header = screen.getByRole("banner");
    expect(header).toHaveAttribute("data-collapse-on", "container");
    // A wide window says nothing: the bar is 500px, under md's 768.
    expect(media).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "메뉴" })).toBeInTheDocument();
    width = 800;
    act(() => observed?.([], {} as ResizeObserver));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    rect.mockRestore();
  });

  it("follows the nearest scrolling ancestor: scrolled once it has scrolled with the bar at its top edge", () => {
    let raf: FrameRequestCallback | undefined;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => ((raf = cb), 1));
    render(<div data-testid="panel" style={{ overflowY: "auto", height: 300 }}><Site /><div style={{ height: 2000 }} /></div>);
    const panel = screen.getByTestId("panel");
    const header = screen.getByRole("banner");
    vi.spyOn(panel, "getBoundingClientRect").mockReturnValue({ top: 100 } as DOMRect);
    const bar = vi.spyOn(header, "getBoundingClientRect").mockReturnValue({ top: 100 } as DOMRect);
    const scroll = (top: number) => act(() => { panel.scrollTop = top; panel.dispatchEvent(new Event("scroll")); raf?.(0); });
    scroll(240);
    expect(header).toHaveAttribute("data-scrolled");
    // Not at the panel's top (a static bar that scrolled away, say): not "scrolled under".
    bar.mockReturnValue({ top: 300 } as DOMRect);
    scroll(260);
    expect(header).not.toHaveAttribute("data-scrolled");
    bar.mockReturnValue({ top: 100 } as DOMRect);
    scroll(0);
    expect(header).not.toHaveAttribute("data-scrolled");
    // The page still counts too.
    vi.stubGlobal("scrollY", 50);
    bar.mockReturnValue({ top: 0 } as DOMRect);
    act(() => { window.dispatchEvent(new Event("scroll")); raf?.(0); });
    expect(header).toHaveAttribute("data-scrolled");
  });

  it("scrollTarget: a scroller the bar is not inside (element or ref) marks it scrolled once that has scrolled", () => {
    let raf: FrameRequestCallback | undefined;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => ((raf = cb), 1));
    const main = document.createElement("main");
    document.body.append(main);
    const { rerender } = render(<Site scrollTarget={main} />);
    const header = screen.getByRole("banner");
    vi.spyOn(header, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
    const scroll = (top: number) => act(() => { main.scrollTop = top; main.dispatchEvent(new Event("scroll")); raf?.(0); });
    scroll(10);
    expect(header).toHaveAttribute("data-scrolled");
    scroll(0);
    expect(header).not.toHaveAttribute("data-scrolled");
    // The page scrolling doesn't count while a target is given.
    vi.stubGlobal("scrollY", 80);
    act(() => { window.dispatchEvent(new Event("scroll")); raf?.(0); });
    expect(header).not.toHaveAttribute("data-scrolled");
    rerender(<Site scrollTarget={{ current: main }} />);
    scroll(30);
    expect(header).toHaveAttribute("data-scrolled");
    main.remove();
  });

  it("a group is a menu button in the bar; picking a link follows it with onNavigate", async () => {
    const onNavigate = vi.fn();
    render(<Site onNavigate={onNavigate} />);
    const trigger = screen.getByRole("button", { name: "자료" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveClass("topnav-link", "topnav-group-btn");
    await userEvent.click(trigger);
    const menu = screen.getByRole("menu", { name: "자료" });
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["문서", "블로그"]);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "블로그" }));
    expect(onNavigate).toHaveBeenCalledWith("/blog");
  });

  it("a group holding the current page is marked current; its item has aria-current", async () => {
    render(
      <TopNav>
        <TopNav.Links>
          <TopNav.Group label="제품"><TopNav.Link href="/a">일정</TopNav.Link><TopNav.Link href="/b" current>파일</TopNav.Link></TopNav.Group>
        </TopNav.Links>
      </TopNav>,
    );
    const trigger = screen.getByRole("button", { name: "제품" });
    expect(trigger).toHaveAttribute("data-current", "");
    await userEvent.click(trigger);
    expect(screen.getByRole("menuitem", { name: "파일" })).toHaveAttribute("aria-current", "page");
  });

  it("renders links with renderLink (bar, drawer and brand), and without Links has no menu button", async () => {
    const renderLink = vi.fn((p: ComponentProps<"a"> & { href: string }) => <a data-router="" {...p} />);
    const { unmount } = render(<Site renderLink={renderLink} defaultOpen />);
    expect(screen.getAllByRole("link", { name: "요금" }).every((l) => l.hasAttribute("data-router"))).toBe(true);
    expect(screen.getAllByRole("link", { name: "요금" })).toHaveLength(2);
    expect(screen.getByRole("link", { name: "스트라텀" })).toHaveAttribute("data-router");
    unmount();
    render(<TopNav><TopNav.Brand>앱</TopNav.Brand><TopNav.Actions><Button>로그인</Button></TopNav.Actions></TopNav>);
    expect(screen.queryByRole("button", { name: "메뉴 열기" })).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByText("앱").closest(".topnav-brand")?.tagName).toBe("SPAN");
  });

  it("parts outside a TopNav throw a clear error", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TopNav.Link href="/">홈</TopNav.Link>)).toThrow("<TopNav.Link> must be inside <TopNav>");
  });
});
