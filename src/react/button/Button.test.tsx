import type { ComponentProps } from "react";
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

describe("IconButton", () => {
  it("is sm by default (no size class), md and xs add one", () => {
    render(<><IconButton label="기본" icon={<svg />} /><IconButton label="크게" icon={<svg />} size="md" /></>);
    expect(screen.getByRole("button", { name: "기본" }).className).toBe("icon-btn");
    expect(screen.getByRole("button", { name: "크게" })).toHaveClass("icon-btn", "icon-btn-md");
  });

  it("loading swaps the icon for Button's spinner, stays focusable and ignores clicks", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<IconButton label="동기화" icon={<svg data-testid="icon" />} onClick={onClick} />);
    const b = screen.getByRole("button", { name: "동기화" });
    await userEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
    b.focus();
    rerender(<IconButton label="동기화" icon={<svg data-testid="icon" />} onClick={onClick} loading />);
    expect(b).toHaveFocus();
    expect(b).toBeEnabled();
    expect(b).toHaveAttribute("aria-busy", "true");
    expect(b).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByTestId("icon")).toBeNull();
    expect(b.querySelector(".btn-spinner")).toHaveAttribute("aria-hidden", "true");
    // The name doesn't change while it works.
    expect(screen.getByRole("button", { name: "동기화" })).toBe(b);
    await userEvent.click(b);
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledOnce();
    rerender(<IconButton label="동기화" icon={<svg data-testid="icon" />} onClick={onClick} />);
    expect(b).not.toHaveAttribute("aria-busy");
    expect(b).not.toHaveAttribute("aria-disabled");
    expect(screen.getByTestId("icon")).toBeInTheDocument();
  });

  it("a loading submit icon button doesn't submit; disabled wins over aria-disabled", async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    const { rerender } = render(<form onSubmit={onSubmit}><IconButton type="submit" label="보내기" icon={<svg />} loading /></form>);
    const b = screen.getByRole("button", { name: "보내기" });
    await userEvent.click(b);
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(<form onSubmit={onSubmit}><IconButton type="submit" label="보내기" icon={<svg />} loading disabled /></form>);
    expect(b).toBeDisabled();
    expect(b).not.toHaveAttribute("aria-disabled");
    expect(b).toHaveAttribute("aria-busy", "true");
  });
});

describe("Button and IconButton with href", () => {
  it("render a link with the button classes, and pass anchor props", () => {
    render(<><Button href="/pricing" variant="secondary" size="sm" target="_blank" rel="noopener">요금 보기</Button><IconButton href="/help" label="도움말" icon={<svg />} size="md" /></>);
    const a = screen.getByRole("link", { name: "요금 보기" });
    expect(a.tagName).toBe("A");
    expect(a).toHaveAttribute("href", "/pricing");
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).toHaveClass("btn", "btn-secondary", "btn-sm");
    expect(a).not.toHaveAttribute("type");
    expect(a).not.toHaveAttribute("aria-disabled");
    const i = screen.getByRole("link", { name: "도움말" });
    expect(i).toHaveAttribute("href", "/help");
    expect(i).toHaveClass("icon-btn", "icon-btn-md");
    expect(i).toHaveAttribute("title", "도움말");
  });

  it("a disabled link has no href, is announced as a disabled link and leaves the tab order", async () => {
    const onClick = vi.fn();
    render(<><Button href="/a" disabled onClick={onClick}>내보내기</Button><IconButton href="/b" label="공유" icon={<svg />} disabled /><button>다음</button></>);
    const a = screen.getByRole("link", { name: "내보내기" });
    expect(a).not.toHaveAttribute("href");
    expect(a).toHaveAttribute("aria-disabled", "true");
    expect(a).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("link", { name: "공유" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(a);
    expect(onClick).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "다음" })).toHaveFocus();
  });

  it("a loading link keeps its tab stop and its name but goes nowhere; it is a link again when done", async () => {
    const onClick = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    const { rerender } = render(<Button href="/download" onClick={onClick}>받기</Button>);
    const a = screen.getByRole("link", { name: "받기" });
    a.focus();
    rerender(<Button href="/download" onClick={onClick} loading>받기</Button>);
    expect(a).toHaveFocus();
    expect(a).not.toHaveAttribute("href");
    expect(a).toHaveAttribute("tabindex", "0");
    expect(a).toHaveAttribute("aria-busy", "true");
    expect(a).toHaveAttribute("aria-disabled", "true");
    expect(a.querySelector(".btn-spinner")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: "받기" })).toBe(a);
    await userEvent.click(a);
    await userEvent.keyboard("{Enter}");
    expect(onClick).not.toHaveBeenCalled();
    rerender(<Button href="/download" onClick={onClick}>받기</Button>);
    expect(a).toHaveAttribute("href", "/download");
    expect(a).not.toHaveAttribute("aria-disabled");
    expect(a).not.toHaveAttribute("tabindex");
    await userEvent.click(a);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("keeps type safety: href picks the anchor props, and the ref and handlers follow", () => {
    // @ts-expect-error a link has no `form`
    void (<Button href="/x" form="f">x</Button>);
    // @ts-expect-error a button has no `target`
    void (<Button target="_blank">x</Button>);
    // `ComponentProps<typeof Button>` is still the button's props (the last overload), as before href existed.
    const props: ComponentProps<typeof Button> = { type: "submit", form: "f" };
    void props;
    const ref = { current: null as HTMLAnchorElement | null };
    let seen = "";
    render(<Button href="/x" ref={ref} onClick={(e) => { e.preventDefault(); seen = e.currentTarget.tagName; }}>참조</Button>);
    expect(ref.current?.tagName).toBe("A");
    ref.current!.click();
    expect(seen).toBe("A");
  });
});
