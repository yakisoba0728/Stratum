import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { ButtonGroup } from "./ButtonGroup.js";
import { Button, IconButton } from "../button/index.js";
import { Toolbar } from "../toolbar/index.js";

const icon = <svg aria-hidden />;

describe("ButtonGroup", () => {
  it("a named role=group that hands its size and variant to the buttons inside; theirs win", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <ButtonGroup aria-label="기간" size="sm" ref={ref} className="extra" data-testid="g">
        <Button>일</Button>
        <Button variant="primary">주</Button>
        <IconButton label="다음 기간" icon={icon} />
        <IconButton label="이전" icon={icon} size="xs" />
      </ButtonGroup>,
    );
    const group = screen.getByRole("group", { name: "기간" });
    expect(group).toBe(ref.current);
    expect(group).toHaveClass("btn-group", "extra");
    expect(group).toHaveAttribute("data-variant", "secondary");
    expect(group).toHaveAttribute("data-size", "sm");
    expect(screen.getByRole("button", { name: "일" })).toHaveClass("btn", "btn-secondary", "btn-sm");
    const week = screen.getByRole("button", { name: "주" });
    expect(week).toHaveClass("btn-sm");
    expect(week).not.toHaveClass("btn-secondary");
    expect(screen.getByRole("button", { name: "다음 기간" })).not.toHaveClass("icon-btn-md", "icon-btn-xs");
    expect(screen.getByRole("button", { name: "이전" })).toHaveClass("icon-btn-xs");
  });

  it("md group: IconButtons grow to md beside md buttons", () => {
    render(<ButtonGroup aria-label="확대" size="md"><IconButton label="축소" icon={icon} /><Button>100%</Button></ButtonGroup>);
    expect(screen.getByRole("button", { name: "축소" })).toHaveClass("icon-btn-md");
    expect(screen.getByRole("button", { name: "100%" })).not.toHaveClass("btn-sm");
  });

  it("vertical and detached are classes; buttons outside a group are untouched", () => {
    render(
      <>
        <ButtonGroup aria-label="정렬" orientation="vertical" attached={false} variant="transparent"><Button>왼쪽</Button></ButtonGroup>
        <Button>밖</Button>
      </>,
    );
    expect(screen.getByRole("group")).toHaveClass("btn-group", "btn-group-vertical", "btn-group-detached");
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveClass("btn-transparent");
    expect(screen.getByRole("button", { name: "밖" })).toHaveClass("btn");
    expect(screen.getByRole("button", { name: "밖" })).not.toHaveClass("btn-secondary");
  });

  it("disabled disables every button, unless one says disabled={false}; links lose their href", () => {
    const onClick = vi.fn();
    render(
      <ButtonGroup aria-label="내보내기" disabled>
        <Button onClick={onClick}>CSV</Button>
        <Button disabled={false}>PDF</Button>
        <IconButton label="공유" icon={icon} />
        <Button href="/report">보고서</Button>
      </ButtonGroup>,
    );
    expect(screen.getByRole("button", { name: "CSV" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "PDF" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "공유" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "보고서" })).not.toHaveAttribute("href");
    fireEvent.click(screen.getByRole("button", { name: "CSV" }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("each button keeps its own Tab stop; inside a Toolbar they join its arrow-key order", () => {
    render(
      <Toolbar aria-label="서식">
        <ButtonGroup aria-label="실행 취소"><Button>되돌리기</Button><Button>다시 하기</Button></ButtonGroup>
        <Button>저장</Button>
      </Toolbar>,
    );
    const undo = screen.getByRole("button", { name: "되돌리기" });
    undo.focus();
    fireEvent.keyDown(undo, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "다시 하기" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "저장" })).toHaveFocus();
  });

  it("without a Toolbar every button is in the Tab order", () => {
    render(<ButtonGroup aria-label="보기"><Button>목록</Button><Button>보드</Button></ButtonGroup>);
    for (const b of screen.getAllByRole("button")) expect(b).not.toHaveAttribute("tabindex");
  });
});
