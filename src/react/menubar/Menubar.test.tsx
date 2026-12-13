import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { Menu } from "../menu/Menu.js";
import { installNestedPopoverShim } from "../menu/test-nested.js";
import { Menubar } from "./index.js";

beforeAll(installNestedPopoverShim);
// Reduced motion makes a pick close at once (no blink delay).
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

function Editor({ onSelect = () => {} }: { onSelect?: (name: string) => void }) {
  return (
    <Menubar aria-label="편집기">
      <Menubar.Menu label="파일">
        <Menu.Item onSelect={() => onSelect("새 문서")}>새 문서</Menu.Item>
        <Menu.Item onSelect={() => onSelect("열기")}>열기</Menu.Item>
        <Menu.Sub>
          <Menu.SubTrigger>최근 파일</Menu.SubTrigger>
          <Menu.SubContent>
            <Menu.Item onSelect={() => onSelect("기획안")}>기획안.md</Menu.Item>
            <Menu.Item>회의록.md</Menu.Item>
          </Menu.SubContent>
        </Menu.Sub>
      </Menubar.Menu>
      <Menubar.Menu label="편집">
        <Menu.Item>실행 취소</Menu.Item>
        <Menu.Item>다시 실행</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label="공유" disabled>
        <Menu.Item>링크 복사</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label="보기">
        <Menu.CheckboxItem defaultChecked>사이드바</Menu.CheckboxItem>
        <Menu.Item>확대</Menu.Item>
      </Menubar.Menu>
    </Menubar>
  );
}

const trigger = (name: string) => screen.getByRole("menuitem", { name });
const panelOf = (name: string) => document.getElementById(trigger(name).getAttribute("popovertarget")!)!;
const isOpen = (name: string) => panelOf(name).matches(":popover-open");
const focused = () => document.activeElement?.textContent;

describe("Menubar", () => {
  it("is a named menubar of menu buttons with one Tab stop", async () => {
    render(<><button type="button">앞</button><Editor /></>);
    const bar = screen.getByRole("menubar", { name: "편집기" });
    const file = trigger("파일");
    expect(file).toHaveAttribute("aria-haspopup", "menu");
    expect(file).toHaveAttribute("aria-expanded", "false");
    expect(panelOf("파일")).toHaveAttribute("role", "menu");
    expect(panelOf("파일")).toHaveAttribute("aria-labelledby", file.id);
    expect(file.parentElement).toHaveAttribute("role", "none");
    expect(bar.querySelectorAll('.menubar-trigger[tabindex="0"]')).toHaveLength(1);
    expect(file).toHaveAttribute("tabindex", "0");
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(file).toHaveFocus();
  });

  it("←/→ move between the buttons (past a disabled one, wrapping), Home/End; the Tab stop follows", async () => {
    render(<Editor />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(trigger("편집")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(trigger("보기")).toHaveFocus();
    expect(trigger("보기")).toHaveAttribute("tabindex", "0");
    expect(trigger("파일")).toHaveAttribute("tabindex", "-1");
    await userEvent.keyboard("{ArrowRight}");
    expect(trigger("파일")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(trigger("보기")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(trigger("파일")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(trigger("보기")).toHaveFocus();
    expect(isOpen("보기")).toBe(false); // moving opens nothing
  });

  it("↓ opens a menu on its first row; inside, ←/→ move to the menu beside it, open", async () => {
    render(<Editor />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen("파일")).toBe(true);
    expect(trigger("파일")).toHaveAttribute("aria-expanded", "true");
    expect(focused()).toBe("새 문서");
    await userEvent.keyboard("{ArrowRight}");
    expect(isOpen("파일")).toBe(false);
    expect(isOpen("편집")).toBe(true);
    expect(focused()).toBe("실행 취소");
    await userEvent.keyboard("{ArrowRight}"); // 공유 is disabled
    expect(isOpen("보기")).toBe(true);
    expect(focused()).toBe("사이드바");
    await userEvent.keyboard("{ArrowRight}");
    expect(isOpen("파일")).toBe(true);
    await userEvent.keyboard("{ArrowLeft}");
    expect(isOpen("보기")).toBe(true);
    await userEvent.keyboard("{Escape}");
  });

  it("a submenu's row opens it on → and ← closes it first; → in a submenu goes on to the next menu", async () => {
    render(<Editor />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(focused()).toBe("최근 파일");
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()).toBe("기획안.md");
    expect(isOpen("파일")).toBe(true);
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()).toBe("최근 파일");
    expect(isOpen("파일")).toBe(true);
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(isOpen("편집")).toBe(true);
    expect(focused()).toBe("실행 취소");
  });

  it("Escape closes the menu and focus goes back to its button; a pick runs and returns there too", async () => {
    const onSelect = vi.fn();
    render(<Editor onSelect={onSelect} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(isOpen("편집")).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    panelOf("편집").hidePopover(); // the browser's Escape (not in the shim)
    expect(trigger("편집")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowDown}{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith("열기");
    expect(isOpen("파일")).toBe(false);
    expect(trigger("파일")).toHaveFocus();
  });

  it("with a menu open, the pointer resting on another button opens that one at once (not a touch)", async () => {
    render(<Editor />);
    await userEvent.click(trigger("파일"));
    expect(isOpen("파일")).toBe(true);
    fireEvent.pointerEnter(trigger("보기"), { pointerType: "mouse" });
    expect(isOpen("파일")).toBe(false);
    expect(isOpen("보기")).toBe(true);
    fireEvent.pointerEnter(trigger("공유"), { pointerType: "mouse" }); // disabled
    expect(isOpen("보기")).toBe(true);
    fireEvent.pointerEnter(trigger("편집"), { pointerType: "touch" });
    expect(isOpen("보기")).toBe(true);
    panelOf("보기").hidePopover();
    // Nothing open: resting opens nothing.
    fireEvent.pointerEnter(trigger("편집"), { pointerType: "mouse" });
    expect(isOpen("편집")).toBe(false);
  });

  it("menus take Menu's props (controlled open, className on the panel); the bar takes native props and ref", () => {
    const ref = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <Menubar ref={ref} className="mine" data-testid="bar" loop={false}>
        <Menubar.Menu label="도움말" open onOpenChange={onOpenChange} className="help" triggerClassName="help-btn">
          <Menu.Item>단축키</Menu.Item>
        </Menubar.Menu>
      </Menubar>,
    );
    const bar = screen.getByTestId("bar");
    expect(bar).toHaveClass("menubar", "mine");
    expect(ref).toHaveBeenCalledWith(bar);
    expect(panelOf("도움말")).toHaveClass("menu", "help");
    expect(trigger("도움말")).toHaveClass("menubar-trigger", "help-btn");
    expect(isOpen("도움말")).toBe(true);
  });

  it("default name from the locale; loop={false} stops at the ends", async () => {
    render(
      <LocaleProvider locale="en">
        <Menubar loop={false}>
          <Menubar.Menu label="File"><Menu.Item>New</Menu.Item></Menubar.Menu>
          <Menubar.Menu label="Edit"><Menu.Item>Undo</Menu.Item></Menubar.Menu>
        </Menubar>
      </LocaleProvider>,
    );
    expect(screen.getByRole("menubar", { name: "Menu bar" })).toBeInTheDocument();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowLeft}");
    expect(trigger("File")).toHaveFocus();
  });

  it("right to left: ← moves to the next button", async () => {
    render(<div dir="rtl" style={{ direction: "rtl" }}><Editor /></div>);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowLeft}");
    expect(trigger("편집")).toHaveFocus();
  });

  it("server-renders the bar and its buttons", () => {
    const html = renderToString(<Editor />);
    expect(html).toContain('role="menubar"');
    expect(html).toContain('role="menuitem"');
    expect(html).toContain("파일");
  });
});
