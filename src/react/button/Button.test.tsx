import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, IconButton } from "./Button.js";

describe("Button", () => {
  it("maps variant and size to classes and defaults to type=button", () => {
    render(<Button variant="danger" size="sm">삭제</Button>);
    const b = screen.getByRole("button", { name: "삭제" });
    expect(b).toHaveClass("btn", "btn-danger", "btn-sm");
    expect(b).toHaveAttribute("type", "button");
  });

  it("is busy and ignores clicks while loading, without losing its label", async () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>저장</Button>);
    const b = screen.getByRole("button", { name: "저장" });
    expect(b).toHaveAttribute("aria-busy", "true");
    expect(b).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps focus when it starts loading, and a loading submit button doesn't submit", async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    const { rerender } = render(<form onSubmit={onSubmit}><Button type="submit">저장</Button></form>);
    const b = screen.getByRole("button", { name: "저장" });
    b.focus();
    rerender(<form onSubmit={onSubmit}><Button type="submit" loading>저장</Button></form>);
    expect(b).toHaveFocus();
    expect(b).toBeEnabled();
    await userEvent.click(b);
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(<form onSubmit={onSubmit}><Button type="submit" disabled>저장</Button></form>);
    expect(b).toBeDisabled();
    expect(b).not.toHaveAttribute("aria-disabled");
  });

  it("gives an icon button its accessible name", () => {
    render(<IconButton label="새로 고침" icon={<svg />} size="xs" />);
    expect(screen.getByRole("button", { name: "새로 고침" })).toHaveClass("icon-btn", "icon-btn-xs");
  });
});
