import { describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pagination, pageItems } from "./index.js";

const show = (items: ReturnType<typeof pageItems>) => items.map((i) => (typeof i === "number" ? i : "…")).join(" ");

describe("pageItems", () => {
  it("handles no pages and short ranges", () => {
    expect(pageItems(1, 0)).toEqual([]);
    expect(show(pageItems(1, 1))).toBe("1");
    expect(show(pageItems(4, 7))).toBe("1 2 3 4 5 6 7");
  });

  it("keeps a constant length near the start, middle and end", () => {
    expect(show(pageItems(1, 20))).toBe("1 2 3 4 5 … 20");
    expect(show(pageItems(4, 20))).toBe("1 2 3 4 5 … 20");
    expect(show(pageItems(5, 20))).toBe("1 … 4 5 6 … 20");
    expect(show(pageItems(16, 20))).toBe("1 … 15 16 17 … 20");
    expect(show(pageItems(17, 20))).toBe("1 … 16 17 18 19 20");
    expect(show(pageItems(20, 20))).toBe("1 … 16 17 18 19 20");
    for (let p = 1; p <= 20; p++) expect(pageItems(p, 20)).toHaveLength(7);
  });

  it("clamps out-of-range pages and honours siblings/boundaries", () => {
    expect(show(pageItems(99, 20))).toBe(show(pageItems(20, 20)));
    expect(show(pageItems(-3, 20))).toBe(show(pageItems(1, 20)));
    expect(show(pageItems(10, 20, 2, 2))).toBe("1 2 … 8 9 10 11 12 … 19 20");
    expect(show(pageItems(10, 20, 0, 0))).toBe("… 10 …");
  });
});

describe("Pagination", () => {
  it("marks the current page and moves with the arrows (uncontrolled)", async () => {
    const onPageChange = vi.fn();
    render(<Pagination count={12} defaultPage={2} onPageChange={onPageChange} />);
    expect(screen.getByRole("navigation", { name: "페이지 이동" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(screen.getByRole("button", { name: "다음 페이지" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(screen.getByRole("button", { name: "3" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(screen.getByRole("button", { name: "12" }));
    expect(screen.getByText("12 / 12")).toBeInTheDocument();
  });

  it("ends stay focusable and do nothing; the current page does not re-fire", async () => {
    const onPageChange = vi.fn();
    render(<Pagination count={3} defaultPage={2} onPageChange={onPageChange} />);
    const next = screen.getByRole("button", { name: "다음 페이지" });
    next.focus();
    await userEvent.keyboard("{Enter}{Enter}{Enter}");
    expect(onPageChange.mock.calls).toEqual([[3]]);
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(next).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "3" }));
    expect(onPageChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "이전 페이지" })).not.toHaveAttribute("aria-disabled");
  });

  it("controlled: shows the given page and only reports clicks", async () => {
    const onPageChange = vi.fn();
    render(<Pagination count={20} page={10} onPageChange={onPageChange} aria-label="검색 결과 페이지" pageLabel={(p) => `${p}쪽`} />);
    expect(screen.getByRole("navigation", { name: "검색 결과 페이지" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "11쪽" }));
    expect(onPageChange).toHaveBeenCalledWith(11);
    expect(screen.getByRole("button", { name: "10쪽" })).toHaveAttribute("aria-current", "page");
  });

  it("link mode: links with hrefs, the current one aria-current, disabled ends link to the page they stand on", async () => {
    const onPageChange = vi.fn();
    render(<Pagination count={5} defaultPage={1} getHref={(p) => `#page=${p}`} onPageChange={onPageChange} />);
    expect(screen.queryByRole("button")).toBeNull();
    const current = screen.getByRole("link", { name: "1" });
    expect(current).toHaveAttribute("href", "#page=1");
    expect(current).toHaveAttribute("aria-current", "page");
    const prev = screen.getByRole("link", { name: "이전 페이지" });
    expect(prev.tagName).toBe("A");
    expect(prev).toHaveAttribute("href", "#page=1");
    expect(prev).toHaveAttribute("aria-disabled", "true");
    expect(prev).not.toHaveAttribute("role");
    expect(prev).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("link", { name: "다음 페이지" })).toHaveAttribute("href", "#page=2");
    // jsdom doesn't navigate: a plain click reports the page; the current page and modified clicks don't.
    const user = userEvent.setup();
    await user.click(screen.getByRole("link", { name: "3" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(screen.getByRole("link", { name: "3" })).toHaveAttribute("aria-current", "page");
    await user.click(screen.getByRole("link", { name: "3" }));
    await user.keyboard("{Control>}");
    await user.click(screen.getByRole("link", { name: "4" }));
    await user.keyboard("{/Control}");
    expect(onPageChange).toHaveBeenCalledTimes(1);
  });

  it("link mode: a modified click on the current page is left to the browser (new tab); a plain one is not", () => {
    render(<Pagination count={5} page={2} getHref={(p) => `#page=${p}`} />);
    const current = screen.getByRole("link", { name: "2" });
    const click = (init: MouseEventInit) => current.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
    expect(click({ ctrlKey: true })).toBe(true); // not prevented
    expect(click({ metaKey: true })).toBe(true);
    expect(click({ shiftKey: true })).toBe(true);
    expect(click({})).toBe(false);
  });

  it("link mode with onPageChange: a plain left click stays on the page; modified and middle clicks are the browser's", () => {
    const onPageChange = vi.fn();
    render(<Pagination count={5} defaultPage={1} getHref={(p) => `#page=${p}`} onPageChange={onPageChange} />);
    const link = (name: string) => screen.getByRole("link", { name });
    const click = (el: Element, init: MouseEventInit = {}) => fireEvent.click(el, init);
    expect(click(link("3"))).toBe(false); // prevented: the app navigates
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      expect(click(link("4"), init)).toBe(true); // a new tab or window, left alone
    }
    expect(onPageChange).toHaveBeenCalledTimes(1);
    expect(click(link("다음 페이지"))).toBe(false);
    expect(onPageChange).toHaveBeenLastCalledWith(4);
  });

  it("link mode without onPageChange: a plain click follows the href", () => {
    render(<Pagination count={5} defaultPage={1} getHref={(p) => `#page=${p}`} />);
    const three = screen.getByRole("link", { name: "3" });
    expect(fireEvent.click(three)).toBe(true);
    expect(screen.getByRole("link", { name: "3" })).toHaveAttribute("aria-current", "page");
  });

  it("renderItem puts a router's Link in, with every prop it needs", async () => {
    const go = vi.fn();
    const Link = ({ to, onClick, ...props }: { to: string } & ComponentProps<"a">) => (
      <a {...props} href={to} data-router="" onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) { e.preventDefault(); go(to); } }} />
    );
    render(
      <Pagination count={20} page={10} getHref={(p) => `/notices/${p}`} renderItem={({ href, ...props }, p) => <Link to={href ?? ""} {...props} data-page={p} />} />,
    );
    const link = screen.getByRole("link", { name: "11" });
    expect(link).toHaveAttribute("data-router");
    expect(link).toHaveAttribute("data-page", "11");
    expect(link).toHaveClass("pagination-item");
    await userEvent.click(link);
    expect(go).toHaveBeenCalledWith("/notices/11");
    await userEvent.click(screen.getByRole("link", { name: "10" })); // the current page: the click is prevented, the router never runs
    expect(go).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "다음 페이지" })).toHaveAttribute("href", "/notices/11");
  });

  it("disabled ends reach renderItem with an href (a router Link that requires one works) and go nowhere", () => {
    const go = vi.fn();
    const seen: { page: number; href: string; disabled: unknown }[] = [];
    // A Link that throws without a destination, like many routers' do.
    const Link = ({ to, onClick, ...props }: { to: string } & ComponentProps<"a">) => {
      if (!to) throw new Error("Link needs `to`");
      return <a {...props} href={to} onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) { e.preventDefault(); go(to); } }} />;
    };
    render(
      <Pagination
        count={3}
        page={3}
        onPageChange={() => {}}
        getHref={(p) => `/files/${p}`}
        renderItem={({ href, ...props }, p) => { seen.push({ page: p, href, disabled: props["aria-disabled"] }); return <Link to={href} {...props} />; }}
      />,
    );
    expect(seen.find((s) => s.page === 4)).toEqual({ page: 4, href: "/files/3", disabled: true });
    expect(seen.find((s) => s.page === 2)).toEqual({ page: 2, href: "/files/2", disabled: undefined });
    const next = screen.getByRole("link", { name: "다음 페이지" });
    expect(next).toHaveAttribute("href", "/files/3");
    expect(next).toHaveAttribute("aria-disabled", "true");
    // Plain, modified and middle clicks: all prevented, the router never runs.
    expect(fireEvent.click(next)).toBe(false);
    expect(fireEvent.click(next, { ctrlKey: true })).toBe(false);
    expect(fireEvent(next, new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }))).toBe(false);
    expect(go).not.toHaveBeenCalled();
  });
});
