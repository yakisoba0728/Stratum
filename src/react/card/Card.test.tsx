import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Card, CardBody, CardDescription, CardFooter, CardHeader, CardTitle } from "./index.js";

describe("Card", () => {
  it("is a plain div with variant, padding and interactive as classes, and passes native props", () => {
    render(
      <>
        <Card data-testid="a">이번 달 사용량</Card>
        <Card data-testid="b" variant="elevated" padding="lg" interactive aria-label="요금제">프로</Card>
        <Card data-testid="c" padding="none" className="mt-4" />
      </>,
    );
    expect(screen.getByTestId("a").tagName).toBe("DIV");
    expect(screen.getByTestId("a").className).toBe("card");
    expect(screen.getByTestId("b")).toHaveClass("card", "card-elevated", "card-p-lg", "card-interactive");
    expect(screen.getByTestId("b")).toHaveAttribute("aria-label", "요금제");
    expect(screen.getByTestId("c")).toHaveClass("card", "card-p-none", "mt-4");
  });

  it("composes header, title, description, body and footer, by dot or by name", () => {
    render(
      <Card data-testid="card">
        <Card.Header>
          <Card.Title>디자인 팀</Card.Title>
          <CardDescription>팀원 8명 · 파일 124개</CardDescription>
          <span data-testid="badge">관리자</span>
        </Card.Header>
        <CardBody>다음 회의는 목요일 오후 2시입니다.</CardBody>
        <CardFooter><button>초대</button></CardFooter>
      </Card>,
    );
    const card = screen.getByTestId("card");
    expect([...card.children].map((c) => c.className)).toEqual(["card-header", "card-body", "card-footer"]);
    expect(screen.getByRole("heading", { level: 3, name: "디자인 팀" })).toHaveClass("card-title");
    expect(Card.Header).toBe(CardHeader);
    expect(Card.Title).toBe(CardTitle);
  });

  it("takes a heading level for the title", () => {
    render(<CardTitle level={2}>결제 내역</CardTitle>);
    expect(screen.getByRole("heading", { level: 2, name: "결제 내역" })).toHaveClass("card-title");
  });
});
