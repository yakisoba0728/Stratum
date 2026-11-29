import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EmptyState } from "./EmptyState.js";

describe("EmptyState", () => {
  it("renders the slots it is given, in order, and passes native props", () => {
    const { container } = render(
      <EmptyState data-testid="e" icon={<svg />} title="알림이 없습니다" description="새 소식이 오면 여기에 표시됩니다." actions={<button>설정 열기</button>} />,
    );
    const root = screen.getByTestId("e");
    expect(root).toHaveClass("empty-state");
    expect([...root.children].map((c) => c.className)).toEqual(["empty-state-icon", "empty-state-title", "empty-state-description", "empty-state-actions"]);
    expect(container.querySelector(".empty-state-icon")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "설정 열기" })).toBeInTheDocument();
  });

  it("the title is a paragraph by default, a heading of `level` when given", () => {
    const { unmount } = render(<EmptyState title="일정이 없습니다" />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("일정이 없습니다").tagName).toBe("P");
    unmount();
    render(<EmptyState title="일정이 없습니다" level={3} />);
    const h = screen.getByRole("heading", { level: 3, name: "일정이 없습니다" });
    expect(h).toHaveClass("empty-state-title");
  });

  it("leaves out empty slots", () => {
    render(<EmptyState data-testid="e" title="파일이 없습니다" />);
    expect(screen.getByTestId("e").children).toHaveLength(1);
  });
});
