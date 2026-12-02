import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContextMenu } from "./ContextMenu.js";
import { installPopoverShim } from "../popover/test-popover.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

function Files({ onSelect = () => {} }: { onSelect?: (name: string) => void }) {
  return (
    <ContextMenu trigger={<ul aria-label="파일"><li tabIndex={0}>회의록.docx</li></ul>}>
      <ContextMenu.Item onSelect={() => onSelect("열기")}>열기</ContextMenu.Item>
      <ContextMenu.Item onSelect={() => onSelect("이름 바꾸기")}>이름 바꾸기</ContextMenu.Item>
      <ContextMenu.Separator />
      <ContextMenu.Item tone="danger" onSelect={() => onSelect("삭제")}>삭제</ContextMenu.Item>
    </ContextMenu>
  );
}
const menu = () => screen.getByRole("menu", { hidden: true });
const isOpen = () => menu().matches(":popover-open");
const focused = () => document.activeElement?.textContent;

describe("ContextMenu", () => {
  it("is a named menu, closed until asked", () => {
    render(<Files />);
    expect(menu()).toHaveAttribute("popover", "auto");
    expect(isOpen()).toBe(false);
    fireEvent.contextMenu(screen.getByText("회의록.docx"));
    expect(screen.getByRole("menu", { name: "바로 가기 메뉴" })).toBe(menu());
  });

  it("its anchor is out of the reading order: no text, aria-hidden (the menu's name is its own aria-label)", () => {
    const { container } = render(<Files />);
    const anchor = document.querySelector<HTMLElement>(".contextmenu-anchor")!;
    expect(anchor).toHaveAttribute("aria-hidden", "true");
    expect(anchor.textContent).toBe("");
    expect(container.textContent).not.toContain("바로 가기 메뉴");
    fireEvent.contextMenu(screen.getByText("회의록.docx"));
    expect(menu()).toHaveAccessibleName("바로 가기 메뉴");
    expect(menu()).not.toHaveAttribute("aria-labelledby");
  });

  it("keeps its own name when Shift+F10 opens it from a row that has an id", () => {
    render(
      <ContextMenu label="파일 메뉴" trigger={<ul aria-label="파일"><li id="file-1" tabIndex={0}>회의록.docx</li></ul>}>
        <ContextMenu.Item>열기</ContextMenu.Item>
      </ContextMenu>,
    );
    const row = screen.getByText("회의록.docx");
    row.focus();
    fireEvent.keyDown(row, { key: "F10", shiftKey: true });
    expect(isOpen()).toBe(true);
    expect(menu()).not.toHaveAttribute("aria-labelledby");
    expect(menu()).toHaveAttribute("aria-label", "파일 메뉴");
  });

  it("a right-click opens it at the pointer, suppresses the browser's menu and focuses the first item", () => {
    render(<Files />);
    const item = screen.getByText("회의록.docx");
    const event = fireEvent.contextMenu(item, { clientX: 120, clientY: 80 });
    expect(event).toBe(false); // default prevented
    expect(isOpen()).toBe(true);
    expect(focused()).toBe("열기");
    const anchor = document.querySelector<HTMLElement>(".contextmenu-anchor")!;
    expect([anchor.style.left, anchor.style.top]).toEqual(["120px", "80px"]);
  });

  it("inside a transformed ancestor (the anchor's containing block) the anchor is mapped back so its box is at the pointer", () => {
    render(<Files />);
    const anchor = document.querySelector<HTMLElement>(".contextmenu-anchor")!;
    // jsdom has no layout: as an ancestor with translate(30px, 20px) scale(0.5) would show the anchor.
    const box = () => {
      const s = anchor.style, w = parseFloat(s.width) || 0, h = s.height === "100px" ? 100 : 0;
      const left = 30 + 0.5 * parseFloat(s.left), top = 20 + 0.5 * parseFloat(s.top);
      return { left, top, right: left + 0.5 * w, bottom: top + 0.5 * h, width: 0.5 * w, height: 0.5 * h, x: left, y: top, toJSON() {} };
    };
    anchor.getBoundingClientRect = box;
    fireEvent.contextMenu(screen.getByText("회의록.docx"), { clientX: 200, clientY: 100 });
    expect(isOpen()).toBe(true);
    expect([anchor.style.left, anchor.style.top, anchor.style.height]).toEqual(["340px", "160px", ""]);
    expect([box().left, box().top]).toEqual([200, 100]);
    // The menu (in the top layer) follows that box: at the pointer, a small gap below it.
    expect([menu().style.left, menu().style.top]).toEqual(["200px", "104px"]);
  });

  it("a contextmenu handler that prevents default lets the browser's menu through", () => {
    render(
      <ContextMenu trigger={<div onContextMenu={(e) => e.preventDefault()}>영역</div>}>
        <ContextMenu.Item>복사</ContextMenu.Item>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText("영역"));
    expect(isOpen()).toBe(false);
  });

  it("Shift+F10 and the ContextMenu key open it from the focused element; the menu's keys are Menu's", () => {
    render(<Files />);
    const item = screen.getByText("회의록.docx");
    item.focus();
    fireEvent.keyDown(item, { key: "F10", shiftKey: true });
    expect(isOpen()).toBe(true);
    // The contextmenu event the same key sends right after doesn't open it twice.
    fireEvent.contextMenu(item);
    fireEvent.keyDown(menu(), { key: "ArrowDown" });
    expect(focused()).toBe("이름 바꾸기");
    fireEvent.keyDown(menu(), { key: "End" });
    expect(focused()).toBe("삭제");
    fireEvent.keyDown(menu(), { key: "ㅇ" }); // typeahead, Hangul initial
    expect(focused()).toBe("열기");
    menu().hidePopover();
    expect(document.activeElement).toBe(item);
    fireEvent.keyDown(item, { key: "ContextMenu" });
    expect(isOpen()).toBe(true);
  });

  it("a pick closes it, puts focus back where it was, then runs onSelect", async () => {
    const item = () => screen.getByText("회의록.docx");
    const onSelect = vi.fn((_name: string) => expect(document.activeElement).toBe(item()));
    render(<Files onSelect={onSelect} />);
    item().focus();
    fireEvent.contextMenu(item(), { clientX: 10, clientY: 10 });
    await userEvent.click(screen.getByRole("menuitem", { name: "이름 바꾸기", hidden: true }));
    expect(onSelect).toHaveBeenCalledWith("이름 바꾸기");
    expect(isOpen()).toBe(false);
  });

  it("a touch long press opens it and swallows the click that follows", () => {
    vi.useFakeTimers();
    try {
      const onClick = vi.fn();
      render(
        <ContextMenu trigger={<div onClick={onClick}>사진</div>}>
          <ContextMenu.Item>공유</ContextMenu.Item>
        </ContextMenu>,
      );
      const area = screen.getByText("사진");
      fireEvent.pointerDown(area, { pointerType: "touch", isPrimary: true, clientX: 40, clientY: 40, pointerId: 3 });
      vi.advanceTimersByTime(300);
      expect(isOpen()).toBe(false);
      vi.advanceTimersByTime(200);
      expect(isOpen()).toBe(true);
      fireEvent.pointerUp(area, { pointerType: "touch", pointerId: 3 });
      fireEvent.click(area);
      expect(onClick).not.toHaveBeenCalled();
      // A finger that moves is scrolling, not pressing.
      menu().hidePopover();
      fireEvent.pointerDown(area, { pointerType: "touch", isPrimary: true, clientX: 40, clientY: 40, pointerId: 4 });
      fireEvent.pointerMove(area, { pointerType: "touch", clientX: 40, clientY: 70, pointerId: 4 });
      vi.advanceTimersByTime(600);
      expect(isOpen()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the area's own handlers", () => {
    const onKeyDown = vi.fn(), onPointerDown = vi.fn();
    render(
      <ContextMenu trigger={<div tabIndex={0} onKeyDown={onKeyDown} onPointerDown={onPointerDown}>목록</div>}>
        <ContextMenu.Item>복사</ContextMenu.Item>
      </ContextMenu>,
    );
    fireEvent.keyDown(screen.getByText("목록"), { key: "a" });
    fireEvent.pointerDown(screen.getByText("목록"));
    expect(onKeyDown).toHaveBeenCalled();
    expect(onPointerDown).toHaveBeenCalled();
  });
});

// Type-level: placement props are Menu's, not a context menu's (it opens at the pointer); `npm run typecheck` checks these.
void [
  // @ts-expect-error side
  <ContextMenu key="a" trigger={<div />} side="top">{null}</ContextMenu>,
  // @ts-expect-error sideOffset
  <ContextMenu key="b" trigger={<div />} sideOffset={8}>{null}</ContextMenu>,
  // @ts-expect-error alignOffset
  <ContextMenu key="c" trigger={<div />} alignOffset={8}>{null}</ContextMenu>,
  // @ts-expect-error arrow
  <ContextMenu key="d" trigger={<div />} arrow>{null}</ContextMenu>,
];
