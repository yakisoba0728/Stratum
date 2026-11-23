import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./Badge.js";

describe("Badge", () => {
  it("maps tone, dot and count to classes and passes native props", () => {
    render(<><Badge data-testid="a">관리자</Badge><Badge data-testid="b" tone="success" dot title="결제 완료">완료</Badge><Badge data-testid="c" tone="accent" count>12</Badge></>);
    expect(screen.getByTestId("a")).toHaveClass("badge");
    expect(screen.getByTestId("a").className).toBe("badge");
    expect(screen.getByTestId("b")).toHaveClass("badge", "badge-success", "badge-dot");
    expect(screen.getByTestId("b")).toHaveAttribute("title", "결제 완료");
    expect(screen.getByTestId("c")).toHaveClass("badge-accent", "badge-count");
  });
});
