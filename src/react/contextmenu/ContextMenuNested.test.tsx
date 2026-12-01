// Checkbox items, submenus and RTL in a context menu (ContextMenu.test.tsx covers the rest).
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContextMenu, ContextMenuCheckboxItem, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger } from "./index.js";
import { Menu } from "../menu/index.js";
import { installNestedPopoverShim } from "../menu/test-nested.js";

beforeAll(installNestedPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const focused = () => document.activeElement?.textContent;
const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });
const root = () => document.querySelector<HTMLElement>(".menu:not(.menu-sub)")!;
const sub = () => document.querySelector<HTMLElement>(".menu-sub")!;

function Photo({ onSelect = () => {}, onPin = () => {}, dir }: { onSelect?: (name: string) => void; onPin?: (v: boolean) => void; dir?: "rtl" }) {
  return (
    <div dir={dir}>
      <ContextMenu trigger={<div tabIndex={0}>여행 사진.jpg</div>}>
        <ContextMenu.Item onSelect={() => onSelect("열기")}>열기</ContextMenu.Item>
        <ContextMenu.CheckboxItem onCheckedChange={onPin}>즐겨찾기에 고정</ContextMenu.CheckboxItem>
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>이동</ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Item onSelect={() => onSelect("보관함")}>보관함</ContextMenu.Item>
            <ContextMenu.Item onSelect={() => onSelect("가족 앨범")}>가족 앨범</ContextMenu.Item>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>
      </ContextMenu>
    </div>
  );
}

describe("ContextMenu checkbox items and submenus", () => {
  it("are Menu's parts, by name too", () => {
    expect(ContextMenu.CheckboxItem).toBe(Menu.CheckboxItem);
    expect([ContextMenu.Sub, ContextMenu.SubTrigger, ContextMenu.SubContent]).toEqual([Menu.Sub, Menu.SubTrigger, Menu.SubContent]);
    expect([ContextMenuCheckboxItem, ContextMenuSub, ContextMenuSubTrigger, ContextMenuSubContent]).toEqual([Menu.CheckboxItem, Menu.Sub, Menu.SubTrigger, Menu.SubContent]);
  });

  it("a checkbox toggles and the menu stays open", async () => {
    const onPin = vi.fn();
    render(<Photo onPin={onPin} />);
    fireEvent.contextMenu(screen.getByText("여행 사진.jpg"), { clientX: 40, clientY: 40 });
    const pin = screen.getByRole("menuitemcheckbox", { name: "즐겨찾기에 고정" });
    await userEvent.click(pin);
    expect(onPin).toHaveBeenCalledWith(true);
    expect(pin).toHaveAttribute("aria-checked", "true");
    expect(root().matches(":popover-open")).toBe(true);
  });

  it("a submenu opens from the keyboard, and a pick in it closes everything and returns focus to the area", async () => {
    const onSelect = vi.fn();
    render(<Photo onSelect={onSelect} />);
    const area = screen.getByText("여행 사진.jpg");
    area.focus();
    fireEvent.keyDown(area, { key: "F10", shiftKey: true });
    expect(focused()).toBe("열기");
    key("End");
    expect(focused()).toBe("이동");
    key("ArrowRight");
    expect(sub().matches(":popover-open")).toBe(true);
    expect(focused()).toBe("보관함");
    key("ArrowDown");
    fireEvent.click(document.activeElement!); // Enter's click (a keydown alone doesn't click in jsdom)
    expect(onSelect).toHaveBeenCalledWith("가족 앨범");
    expect(root().matches(":popover-open")).toBe(false);
    expect(sub().matches(":popover-open")).toBe(false);
    expect(area).toHaveFocus();
  });

  it("RTL: opens to the left of the point, flipping right near the left edge; ArrowLeft opens a submenu", () => {
    render(<Photo dir="rtl" />);
    Object.defineProperty(root(), "offsetWidth", { value: 200, configurable: true });
    const area = screen.getByText("여행 사진.jpg");
    const anchor = document.querySelector<HTMLElement>(".contextmenu-anchor")!;
    fireEvent.contextMenu(area, { clientX: 500, clientY: 40 });
    expect([anchor.style.left, anchor.style.width]).toEqual(["300px", "200px"]);
    expect(root().style.transformOrigin).toMatch(/^right /);
    fireEvent.contextMenu(area, { clientX: 100, clientY: 40 });
    expect(anchor.style.left).toBe("100px");
    expect(root().style.transformOrigin).toMatch(/^left /);
    key("End");
    key("ArrowLeft");
    expect(focused()).toBe("보관함");
    key("ArrowRight");
    expect(focused()).toBe("이동");
  });

  it("LTR: opens to the right of the point, flipping left near the right edge", () => {
    render(<Photo />);
    Object.defineProperty(root(), "offsetWidth", { value: 200, configurable: true });
    const area = screen.getByText("여행 사진.jpg");
    const anchor = document.querySelector<HTMLElement>(".contextmenu-anchor")!;
    fireEvent.contextMenu(area, { clientX: 500, clientY: 40 });
    expect(anchor.style.left).toBe("500px");
    expect(root().style.transformOrigin).toMatch(/^left /);
    fireEvent.contextMenu(area, { clientX: innerWidth - 50, clientY: 40 });
    expect(anchor.style.left).toBe(`${innerWidth - 250}px`);
    expect(root().style.transformOrigin).toMatch(/^right /);
  });

  it("the room on the right ends at the visible edge: a classic scrollbar (innerWidth counts it) doesn't count", () => {
    const html = document.documentElement;
    Object.defineProperty(html, "clientWidth", { configurable: true, get: () => innerWidth - 17 });
    try {
      render(<Photo />);
      Object.defineProperty(root(), "offsetWidth", { value: 200, configurable: true });
      const anchor = document.querySelector<HTMLElement>(".contextmenu-anchor")!;
      // 200px fit before innerWidth (less the 8px edge), not before the scrollbar: it flips left.
      fireEvent.contextMenu(screen.getByText("여행 사진.jpg"), { clientX: innerWidth - 220, clientY: 40 });
      expect(anchor.style.left).toBe(`${innerWidth - 420}px`);
      expect(root().style.transformOrigin).toMatch(/^right /);
    } finally {
      delete (html as { clientWidth?: number }).clientWidth;
    }
  });
});
