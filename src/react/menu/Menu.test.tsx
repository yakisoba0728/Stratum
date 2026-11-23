import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Menu, matchesTypeahead } from "./Menu.js";
import { installPopoverShim } from "../popover/test-popover.js";

beforeAll(installPopoverShim);
// Reduced motion makes a pick close at once (no blink delay) and avoids matchMedia, which jsdom lacks.
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

function Actions({ onSelect = () => {} }: { onSelect?: (name: string) => void }) {
  return (
    <Menu trigger={<button>동작</button>} align="end">
      <Menu.Label>파일</Menu.Label>
      <Menu.Item shortcut="⌘E" onSelect={() => onSelect("편집")}>편집</Menu.Item>
      <Menu.Item onSelect={() => onSelect("복제")}>복제</Menu.Item>
      <Menu.Item disabled>보관</Menu.Item>
      <Menu.Separator />
      <Menu.Item tone="danger" onSelect={() => onSelect("삭제")}>삭제</Menu.Item>
    </Menu>
  );
}

function Theme() {
  const [v, setV] = useState("system");
  return (
    <>
      <Menu trigger={(p) => <button {...p}>테마</button>}>
        <Menu.RadioGroup aria-label="테마" value={v} onValueChange={setV}>
          <Menu.RadioItem value="system">시스템</Menu.RadioItem>
          <Menu.RadioItem value="light">라이트</Menu.RadioItem>
          <Menu.RadioItem value="dark">다크</Menu.RadioItem>
        </Menu.RadioGroup>
      </Menu>
      <output>{v}</output>
    </>
  );
}

const focused = () => document.activeElement?.textContent;

describe("Menu", () => {
  it("wires the trigger to its own popover menu", () => {
    render(<Actions />);
    const trigger = screen.getByRole("button", { name: "동작" });
    const menu = document.getElementById(trigger.getAttribute("popovertarget")!)!;
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(menu).toHaveAttribute("popover", "auto");
    expect(menu).toHaveAttribute("role", "menu");
    expect(menu).toHaveAttribute("aria-labelledby", trigger.id);
  });

  it("is named by a trigger that brings its own id", () => {
    render(<Menu trigger={<button id="share-btn">공유</button>}><Menu.Item>링크 복사</Menu.Item></Menu>);
    const trigger = screen.getByRole("button", { name: "공유" });
    expect(trigger.id).toBe("share-btn");
    expect(document.getElementById(trigger.getAttribute("popovertarget")!)).toHaveAttribute("aria-labelledby", "share-btn");
  });

  it("opens on click, focuses the first item, and moves with arrows, wrapping and skipping disabled", async () => {
    render(<Actions />);
    const trigger = screen.getByRole("button", { name: "동작" });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(focused()).toBe("편집⌘E");
    const menu = screen.getByRole("menu", { hidden: true });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(focused()).toBe("삭제");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(focused()).toBe("편집⌘E");
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(focused()).toBe("삭제");
    fireEvent.keyDown(menu, { key: "Home" });
    expect(focused()).toBe("편집⌘E");
  });

  it("ArrowUp on the trigger opens on the last item", () => {
    render(<Actions />);
    const trigger = screen.getByRole("button", { name: "동작" });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(focused()).toBe("삭제");
  });

  it("a pick closes the menu, returns focus to the trigger, then runs onSelect", async () => {
    const onSelect = vi.fn((_name: string) => expect(document.activeElement).toBe(screen.getByRole("button", { name: "동작" })));
    render(<Actions onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: "동작" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "복제", hidden: true }));
    expect(onSelect).toHaveBeenCalledWith("복제");
    expect(screen.getByRole("button", { name: "동작" })).toHaveAttribute("aria-expanded", "false");
  });

  it("radio items reflect and change the group value; the menu opens on the checked one", async () => {
    render(<Theme />);
    const trigger = screen.getByRole("button", { name: "테마" });
    await userEvent.click(trigger);
    expect(screen.getByRole("menuitemradio", { name: "시스템", hidden: true })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("menuitemradio", { name: "다크", hidden: true }));
    expect(screen.getByRole("status")).toHaveTextContent("dark");
    await userEvent.click(trigger);
    expect(focused()).toBe("다크");
  });

  it("typeahead matches a Hangul initial consonant", async () => {
    render(<Theme />);
    await userEvent.click(screen.getByRole("button", { name: "테마" }));
    fireEvent.keyDown(screen.getByRole("menu", { hidden: true }), { key: "ㄹ" });
    expect(focused()).toBe("라이트");
    expect(matchesTypeahead("다크", "ㄷ")).toBe(true);
    expect(matchesTypeahead("English", "en")).toBe(true);
    expect(matchesTypeahead("라이트", "ㄷ")).toBe(false);
  });

  it("opening another menu closes the first", async () => {
    render(<><Actions /><Theme /></>);
    await userEvent.click(screen.getByRole("button", { name: "동작" }));
    await userEvent.click(screen.getByRole("button", { name: "테마" }));
    expect(screen.getByRole("button", { name: "동작" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "테마" })).toHaveAttribute("aria-expanded", "true");
  });
});

describe("Menu ref, id and open state", () => {
  it("passes a ref and an id to the menu without losing its trigger", async () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Menu ref={ref} id="row-actions" trigger={<button>더 보기</button>}>
        <Menu.Item>이름 바꾸기</Menu.Item>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "더 보기" });
    expect(ref.current).toBe(document.getElementById("row-actions"));
    expect(trigger).toHaveAttribute("popovertarget", "row-actions");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "더 보기" })).toBe(ref.current);
    expect(screen.getByRole("menuitem", { name: "이름 바꾸기" })).toHaveFocus();
  });

  it("uncontrolled defaultOpen, and controlled open that reports picks", async () => {
    const { unmount } = render(<Menu defaultOpen trigger={<button>보기</button>}><Menu.Item>목록</Menu.Item></Menu>);
    expect(screen.getByRole("button", { name: "보기" })).toHaveAttribute("aria-expanded", "true");
    unmount();

    const onOpenChange = vi.fn();
    const ui = (open: boolean) => (
      <Menu open={open} onOpenChange={onOpenChange} trigger={<button>정렬</button>}>
        <Menu.Item>이름순</Menu.Item>
      </Menu>
    );
    const { rerender } = render(ui(true));
    const trigger = screen.getByRole("button", { name: "정렬" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(onOpenChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("menuitem", { name: "이름순" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    rerender(ui(false));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });
});
