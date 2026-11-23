import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pagination, pageItems } from "./Pagination.js";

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
});
