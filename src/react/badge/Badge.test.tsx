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

  it("max caps a number: 99+ above it, the number itself at or below it; text is left alone", () => {
    render(
      <>
        <Badge data-testid="over" count max={99}>{120}</Badge>
        <Badge data-testid="at" count max={99}>{99}</Badge>
        <Badge data-testid="nine" count max={9}>{10}</Badge>
        <Badge data-testid="text" max={9}>새 소식</Badge>
      </>,
    );
    expect(screen.getByTestId("over")).toHaveTextContent(/^99\+$/);
    expect(screen.getByTestId("at")).toHaveTextContent(/^99$/);
    expect(screen.getByTestId("nine")).toHaveTextContent(/^9\+$/);
    expect(screen.getByTestId("text")).toHaveTextContent("새 소식");
  });

  it("puts each run of text in one .badge-label (the box that ends in …); elements stay beside it", () => {
    render(
      <>
        <Badge data-testid="plain">관리자</Badge>
        <Badge data-testid="mixed"><svg data-testid="icon" />{3}개 남음<b>!</b></Badge>
        <Badge data-testid="capped" count max={9}>{12}</Badge>
        <Badge data-testid="empty" dot />
      </>,
    );
    const labels = (id: string) => [...screen.getByTestId(id).children].map((c) => (c.classList.contains("badge-label") ? `[${c.textContent}]` : c.tagName.toLowerCase()));
    expect(labels("plain")).toEqual(["[관리자]"]);
    expect(labels("mixed")).toEqual(["svg", "[3개 남음]", "b"]);
    expect(labels("capped")).toEqual(["[9+]"]);
    expect(labels("empty")).toEqual([]);
  });
});
