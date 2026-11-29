// Checkbox items, submenus and RTL (Menu.test.tsx covers the rest of Menu).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Menu, MenuCheckboxItem, MenuSub, MenuSubContent, MenuSubTrigger } from "./index.js";
import { placeBeside } from "../popover/place.js";
import { installNestedPopoverShim } from "./test-nested.js";

beforeAll(installNestedPopoverShim);
// Reduced motion makes a pick close at once (no blink delay).
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const focused = () => document.activeElement?.textContent;
const isOpen = (el: Element) => el.matches(":popover-open");
const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });

function View({ onCheckedChange }: { onCheckedChange?: (v: boolean) => void }) {
  const [grid, setGrid] = useState(false);
  return (
    <>
      <Menu trigger={<button>보기</button>}>
        <Menu.CheckboxItem defaultChecked onCheckedChange={onCheckedChange}>사이드바</Menu.CheckboxItem>
        <Menu.CheckboxItem checked={grid} onCheckedChange={setGrid}>격자 표시</Menu.CheckboxItem>
        <Menu.CheckboxItem checked={false}>잠긴 설정</Menu.CheckboxItem>
        <Menu.CheckboxItem closeOnSelect>전체 화면</Menu.CheckboxItem>
      </Menu>
      <output>{String(grid)}</output>
    </>
  );
}

function Share({ onSelect = () => {}, dir }: { onSelect?: (name: string) => void; dir?: "rtl" }) {
  return (
    <div dir={dir}>
      <Menu trigger={<button>파일</button>}>
        <Menu.Item onSelect={() => onSelect("열기")}>열기</Menu.Item>
        <Menu.Sub>
          <Menu.SubTrigger>공유</Menu.SubTrigger>
          <Menu.SubContent>
            <Menu.Item onSelect={() => onSelect("링크 복사")}>링크 복사</Menu.Item>
            <Menu.Item onSelect={() => onSelect("메일")}>메일로 보내기</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger>팀에 보내기</Menu.SubTrigger>
              <Menu.SubContent>
                <Menu.Item onSelect={() => onSelect("디자인")}>디자인 팀</Menu.Item>
                <Menu.Item onSelect={() => onSelect("결제")}>결제 팀</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.SubContent>
        </Menu.Sub>
        <Menu.Item onSelect={() => onSelect("메모")}>메모 남기기</Menu.Item>
        <Menu.Item onSelect={() => onSelect("삭제")}>삭제</Menu.Item>
      </Menu>
    </div>
  );
}
const subTrigger = (name = "공유") => screen.getByRole("menuitem", { name, hidden: true });
const subMenu = (name = "공유") => document.getElementById(subTrigger(name).getAttribute("aria-controls")!)!;
const rootMenu = () => document.getElementById(screen.getByRole("button", { name: "파일" }).getAttribute("popovertarget")!)!;
const openRoot = async () => {
  await userEvent.click(screen.getByRole("button", { name: "파일" }));
  expect(focused()).toBe("열기");
};

describe("Menu.CheckboxItem", () => {
  it("is a menuitemcheckbox whose tick follows aria-checked", async () => {
    render(<View />);
    await userEvent.click(screen.getByRole("button", { name: "보기" }));
    const side = screen.getByRole("menuitemcheckbox", { name: "사이드바" });
    expect(side).toHaveAttribute("aria-checked", "true");
    expect(side.querySelector("svg.menu-check")).not.toBeNull();
    expect(screen.getByRole("menuitemcheckbox", { name: "격자 표시" })).toHaveAttribute("aria-checked", "false");
    // A checked checkbox doesn't pull the opening focus as a checked radio does.
    expect(focused()).toBe("사이드바");
  });

  it("toggles, reports, and keeps the menu open with focus on the row", async () => {
    const onCheckedChange = vi.fn();
    render(<View onCheckedChange={onCheckedChange} />);
    const trigger = screen.getByRole("button", { name: "보기" });
    await userEvent.click(trigger);
    const side = screen.getByRole("menuitemcheckbox", { name: "사이드바" });
    await userEvent.click(side);
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    expect(side).toHaveAttribute("aria-checked", "false");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(side).toHaveFocus();
    // From the keyboard too: Enter on the focused row.
    await userEvent.keyboard("{Enter}");
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    expect(side).toHaveAttribute("aria-checked", "true");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("controlled: follows checked, and a parent that doesn't take the change keeps it", async () => {
    render(<View />);
    await userEvent.click(screen.getByRole("button", { name: "보기" }));
    const grid = screen.getByRole("menuitemcheckbox", { name: "격자 표시" });
    await userEvent.click(grid);
    expect(grid).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("status")).toHaveTextContent("true");
    const locked = screen.getByRole("menuitemcheckbox", { name: "잠긴 설정" });
    await userEvent.click(locked);
    expect(locked).toHaveAttribute("aria-checked", "false");
  });

  it("closeOnSelect closes the menu after the toggle and returns focus", async () => {
    render(<View />);
    const trigger = screen.getByRole("button", { name: "보기" });
    await userEvent.click(trigger);
    const full = screen.getByRole("menuitemcheckbox", { name: "전체 화면" });
    await userEvent.click(full);
    expect(full).toHaveAttribute("aria-checked", "true");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("blinks the highlight on a toggle when motion is on", async () => {
    document.documentElement.dataset.motion = "";
    render(<View />);
    await userEvent.click(screen.getByRole("button", { name: "보기" }));
    const side = screen.getByRole("menuitemcheckbox", { name: "사이드바" });
    await userEvent.click(side);
    expect(side.closest(".menu-inner")!.querySelector(".menu-hl")).toHaveClass("menu-hl-flash");
    expect(screen.getByRole("button", { name: "보기" })).toHaveAttribute("aria-expanded", "true");
  });

  it("is exported by name too", () => {
    expect(MenuCheckboxItem).toBe(Menu.CheckboxItem);
    expect([MenuSub, MenuSubTrigger, MenuSubContent]).toEqual([Menu.Sub, Menu.SubTrigger, Menu.SubContent]);
  });
});

describe("Menu.RadioItem closeOnSelect", () => {
  it("false keeps the menu open while the tick moves", async () => {
    function Density() {
      const [v, setV] = useState("md");
      return (
        <Menu trigger={<button>밀도</button>}>
          <Menu.RadioGroup aria-label="밀도" value={v} onValueChange={setV}>
            <Menu.RadioItem value="sm" closeOnSelect={false}>촘촘하게</Menu.RadioItem>
            <Menu.RadioItem value="md" closeOnSelect={false}>보통</Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu>
      );
    }
    render(<Density />);
    const trigger = screen.getByRole("button", { name: "밀도" });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole("menuitemradio", { name: "촘촘하게" }));
    expect(screen.getByRole("menuitemradio", { name: "촘촘하게" })).toHaveAttribute("aria-checked", "true");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });
});

describe("Menu.Sub", () => {
  it("wires its row to a nested menu", () => {
    render(<Share />);
    const t = subTrigger();
    const sub = subMenu();
    expect(t).toHaveAttribute("aria-haspopup", "menu");
    expect(t).toHaveAttribute("aria-expanded", "false");
    expect(t).toHaveAttribute("popovertarget", sub.id);
    expect(sub).toHaveAttribute("role", "menu");
    expect(sub).toHaveAttribute("popover", "auto");
    expect(sub).toHaveAttribute("aria-labelledby", t.id);
    // Nested in the menu's DOM, so the browser's popover stack keeps the menu open under it.
    expect(rootMenu().contains(sub)).toBe(true);
  });

  it("keeps the row and its rows pointing at each other when either is given an id", async () => {
    render(
      <Menu trigger={<button>파일</button>}>
        <Menu.Sub>
          <Menu.SubTrigger id="share-row">공유</Menu.SubTrigger>
          <Menu.SubContent id="share-menu">
            <Menu.Item>링크 복사</Menu.Item>
          </Menu.SubContent>
        </Menu.Sub>
        <Menu.Sub>
          <Menu.SubTrigger>이동</Menu.SubTrigger>
          <Menu.SubContent id="move-menu">
            <Menu.Item>보관함</Menu.Item>
          </Menu.SubContent>
        </Menu.Sub>
        <Menu.Sub>
          <Menu.SubTrigger id="tag-row">태그</Menu.SubTrigger>
          <Menu.SubContent>
            <Menu.Item>중요</Menu.Item>
          </Menu.SubContent>
        </Menu.Sub>
      </Menu>,
    );
    for (const [name, sub] of [["공유", "share-menu"], ["이동", "move-menu"], ["태그", null]] as const) {
      const t = subTrigger(name), menu = subMenu(name);
      expect(menu).not.toBeNull();
      if (sub) expect(menu.id).toBe(sub);
      expect(t).toHaveAttribute("popovertarget", menu.id);
      expect(menu).toHaveAttribute("aria-labelledby", t.id);
    }
    expect(subTrigger("공유").id).toBe("share-row");
    expect(subTrigger("태그").id).toBe("tag-row");
    // Opened by its row.
    await userEvent.click(screen.getByRole("button", { name: "파일" }));
    expect(focused()).toBe("공유");
    key("ArrowDown");
    expect(focused()).toBe("이동");
    key("ArrowRight");
    expect(isOpen(subMenu("이동"))).toBe(true);
    expect(subTrigger("이동")).toHaveAttribute("aria-expanded", "true");
  });

  it("ArrowRight, Enter and Space open it on its first row; ArrowLeft closes it back to its row", async () => {
    render(<Share />);
    await openRoot();
    for (const k of ["ArrowRight", "Enter", " "]) {
      key("ArrowDown");
      expect(focused()).toBe("공유");
      key(k);
      expect(isOpen(subMenu())).toBe(true);
      expect(isOpen(rootMenu())).toBe(true);
      expect(subTrigger()).toHaveAttribute("aria-expanded", "true");
      expect(focused()).toBe("링크 복사");
      expect(subMenu().querySelector(".menu-hl")).toHaveAttribute("data-kbd");
      key("ArrowLeft");
      expect(isOpen(subMenu())).toBe(false);
      expect(isOpen(rootMenu())).toBe(true);
      expect(subTrigger()).toHaveFocus();
      expect(subTrigger()).toHaveAttribute("aria-expanded", "false");
      expect(rootMenu().querySelector(":scope > .menu-inner > .menu-hl")).toHaveAttribute("data-kbd");
      key("Home");
    }
  });

  it("keys and typeahead stay inside the submenu, and the menu's own skip its rows", async () => {
    render(<Share />);
    await openRoot();
    // The root's rows: 열기, 공유, 메모 남기기, 삭제 (the submenu's aren't in its list).
    key("End");
    expect(focused()).toBe("삭제");
    key("ArrowDown");
    expect(focused()).toBe("열기");
    key("ㅁ");
    expect(focused()).toBe("메모 남기기");
    key("ArrowUp");
    key("ArrowRight");
    expect(focused()).toBe("링크 복사");
    key("ArrowDown");
    key("ArrowDown");
    expect(focused()).toBe("팀에 보내기");
    key("ArrowDown"); // wraps within the submenu
    expect(focused()).toBe("링크 복사");
    key("ArrowUp");
    expect(focused()).toBe("팀에 보내기");
    key("ㅁ"); // 메일로 보내기 here, not the root's 메모 남기기
    expect(focused()).toBe("메일로 보내기");
    // A level deeper, and back.
    key("ArrowDown");
    key("ArrowRight");
    expect(focused()).toBe("디자인 팀");
    expect(isOpen(subMenu("팀에 보내기"))).toBe(true);
    key("ㄱ");
    expect(focused()).toBe("결제 팀");
    key("ArrowLeft");
    expect(focused()).toBe("팀에 보내기");
    expect(isOpen(subMenu())).toBe(true);
  });

  it("a pick in a submenu closes the whole menu, returns focus to the menu's trigger and runs onSelect", async () => {
    const onSelect = vi.fn((_: string) => expect(screen.getByRole("button", { name: "파일" })).toHaveFocus());
    render(<Share onSelect={onSelect} />);
    await openRoot();
    key("ArrowDown");
    key("ArrowRight");
    key("End");
    key("ArrowRight");
    await userEvent.click(screen.getByRole("menuitem", { name: "결제 팀" }));
    expect(onSelect).toHaveBeenCalledWith("결제");
    expect(isOpen(rootMenu())).toBe(false);
    expect(isOpen(subMenu())).toBe(false);
    expect(isOpen(subMenu("팀에 보내기"))).toBe(false);
    expect(screen.getByRole("button", { name: "파일" })).toHaveAttribute("aria-expanded", "false");
  });

  it("Escape in the menu (not the submenu) closes the open submenu first, so the browser's Escape closes the menu", async () => {
    render(<Share />);
    await openRoot();
    key("ArrowDown");
    key("ArrowRight");
    key("ArrowLeft");
    // Reopen by hand, leaving focus on the row in the menu.
    subMenu().showPopover();
    expect(subTrigger()).toHaveFocus();
    key("Escape");
    expect(isOpen(subMenu())).toBe(false);
  });

  it("Tab in a submenu closes the whole menu", async () => {
    render(<Share />);
    await openRoot();
    key("ArrowDown");
    key("ArrowRight");
    key("Tab");
    expect(isOpen(subMenu())).toBe(false);
    expect(isOpen(rootMenu())).toBe(false);
  });

  it("a submenu inside one that flipped to the inline start keeps going that way, not back over the menu", async () => {
    render(<Share />);
    await openRoot();
    key("ArrowDown");
    key("ArrowRight");
    // 공유 opened to the left of the menu, with room to its right only over the menu itself.
    const share = subMenu();
    share.dataset.side = "left";
    share.getBoundingClientRect = () => ({ x: 600, y: 50, left: 600, top: 50, width: 200, height: 150, right: 800, bottom: 200, toJSON() {} }) as DOMRect;
    key("End");
    key("ArrowRight");
    expect(subMenu("팀에 보내기").dataset.side).toBe("left");
    key("ArrowLeft");
    // Where the menu itself went right, its submenu's submenu goes right too.
    share.dataset.side = "right";
    key("ArrowRight");
    expect(subMenu("팀에 보내기").dataset.side).toBe("right");
  });

  it("a mouse click opens it with focus left on its row; a tap or a screen reader's click goes in", async () => {
    render(<Share />);
    await openRoot();
    await userEvent.click(subTrigger());
    expect(isOpen(subMenu())).toBe(true);
    expect(subTrigger()).toHaveFocus();
    // Clicking it again doesn't shut it (popovertargetaction="show").
    await userEvent.click(subTrigger());
    expect(isOpen(subMenu())).toBe(true);
    key("ArrowLeft"); // focus is on the row: nothing to close from here
    subMenu().hidePopover();
    fireEvent.click(subTrigger()); // detail 0: a keyboard or assistive-technology click
    expect(focused()).toBe("링크 복사");
    subMenu().hidePopover();
    fireEvent.pointerDown(subTrigger(), { pointerType: "touch" });
    fireEvent.click(subTrigger(), { detail: 1 });
    expect(focused()).toBe("링크 복사");
  });

  it("the pointer resting on its row opens it after a short delay, without taking focus in", async () => {
    render(<Share />);
    await openRoot();
    vi.useFakeTimers();
    fireEvent.pointerMove(subTrigger(), { pointerType: "mouse", clientX: 50, clientY: 40 });
    expect(subTrigger()).toHaveFocus();
    expect(subTrigger()).toHaveAttribute("data-current");
    vi.advanceTimersByTime(100);
    expect(isOpen(subMenu())).toBe(false);
    vi.advanceTimersByTime(60);
    expect(isOpen(subMenu())).toBe(true);
    expect(subTrigger()).toHaveFocus();
    // Moving on to another row (not toward the submenu) closes it.
    fireEvent.pointerMove(screen.getByRole("menuitem", { name: "열기" }), { pointerType: "mouse", clientX: 50, clientY: 10 });
    expect(isOpen(subMenu())).toBe(false);
    expect(focused()).toBe("열기");
    // Passing over the row on the way elsewhere doesn't open it.
    fireEvent.pointerMove(subTrigger(), { pointerType: "mouse", clientX: 50, clientY: 40 });
    vi.advanceTimersByTime(50);
    fireEvent.pointerMove(screen.getByRole("menuitem", { name: "메모 남기기" }), { pointerType: "mouse", clientX: 50, clientY: 70 });
    vi.advanceTimersByTime(500);
    expect(isOpen(subMenu())).toBe(false);
    // Touch has no hover.
    fireEvent.pointerMove(subTrigger(), { pointerType: "touch", clientX: 50, clientY: 40 });
    vi.advanceTimersByTime(500);
    expect(isOpen(subMenu())).toBe(false);
  });

  it("the pointer crossing other rows toward the open submenu keeps it open (safe triangle), until it stays", async () => {
    render(<Share />);
    await openRoot();
    vi.useFakeTimers();
    // The row at y 30–50, its submenu to the right at x 200–360, y 26–200.
    const rect = (x: number, y: number, w: number, h: number) => () => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON() {} }) as DOMRect;
    subTrigger().getBoundingClientRect = rect(0, 30, 200, 20);
    subMenu().getBoundingClientRect = rect(200, 26, 160, 174);
    fireEvent.pointerMove(subTrigger(), { pointerType: "mouse", clientX: 100, clientY: 40 });
    vi.advanceTimersByTime(200);
    expect(isOpen(subMenu())).toBe(true);
    const memo = screen.getByRole("menuitem", { name: "메모 남기기" });
    // Down and to the right, toward the submenu, across 메모 남기기.
    fireEvent.pointerMove(memo, { pointerType: "mouse", clientX: 140, clientY: 60 });
    expect(isOpen(subMenu())).toBe(true);
    expect(subTrigger()).toHaveAttribute("data-current");
    // It reaches the submenu: the wait is off.
    fireEvent.pointerMove(screen.getByRole("menuitem", { name: "메일로 보내기" }), { pointerType: "mouse", clientX: 220, clientY: 70 });
    expect(focused()).toBe("메일로 보내기");
    vi.advanceTimersByTime(1000);
    expect(isOpen(subMenu())).toBe(true);
    expect(subTrigger()).toHaveAttribute("data-current");
    // Back on the row, then across toward the submenu again, but the pointer stops on the other row: it takes over.
    fireEvent.pointerMove(subTrigger(), { pointerType: "mouse", clientX: 100, clientY: 40 });
    fireEvent.pointerMove(memo, { pointerType: "mouse", clientX: 140, clientY: 60 });
    vi.advanceTimersByTime(250);
    expect(isOpen(subMenu())).toBe(true);
    vi.advanceTimersByTime(100);
    expect(isOpen(subMenu())).toBe(false);
    expect(focused()).toBe("메모 남기기");
    // Straight down (away from the submenu) closes it at once.
    fireEvent.pointerMove(subTrigger(), { pointerType: "mouse", clientX: 100, clientY: 40 });
    vi.advanceTimersByTime(200);
    expect(isOpen(subMenu())).toBe(true);
    fireEvent.pointerMove(memo, { pointerType: "mouse", clientX: 100, clientY: 60 });
    expect(isOpen(subMenu())).toBe(false);
  });

  it("arrowing to another row of the menu closes a submenu the pointer opened", async () => {
    render(<Share />);
    await openRoot();
    vi.useFakeTimers();
    fireEvent.pointerMove(subTrigger(), { pointerType: "mouse", clientX: 50, clientY: 40 });
    vi.advanceTimersByTime(200);
    expect(isOpen(subMenu())).toBe(true);
    key("ArrowDown");
    expect(focused()).toBe("메모 남기기");
    expect(isOpen(subMenu())).toBe(false);
  });

  it("the pointer leaving the menu while a submenu is open keeps its row lit", async () => {
    render(<Share />);
    await openRoot();
    key("ArrowDown");
    key("ArrowRight");
    fireEvent.pointerLeave(rootMenu().querySelector(".menu-inner")!);
    expect(subTrigger()).toHaveAttribute("data-current");
    expect(isOpen(subMenu())).toBe(true);
  });

  it("RTL: ArrowLeft opens it and ArrowRight closes it", async () => {
    render(<Share dir="rtl" />);
    await openRoot();
    key("ArrowDown");
    key("ArrowRight");
    expect(isOpen(subMenu())).toBe(false);
    key("ArrowLeft");
    expect(isOpen(subMenu())).toBe(true);
    expect(focused()).toBe("링크 복사");
    key("ArrowLeft");
    expect(isOpen(subMenu())).toBe(true);
    key("ArrowRight");
    expect(isOpen(subMenu())).toBe(false);
    expect(subTrigger()).toHaveFocus();
  });

  it("on the phone sheet it has a back row on top; focus goes past it, and it goes back", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("520px"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(<Share />);
    await openRoot();
    const back = subMenu().querySelector(".menu-back")!;
    expect(back).toHaveAttribute("role", "menuitem");
    expect(back).toHaveTextContent("뒤로");
    fireEvent.pointerDown(subTrigger(), { pointerType: "touch" });
    fireEvent.click(subTrigger(), { detail: 1 });
    expect(focused()).toBe("링크 복사");
    key("ArrowUp");
    expect(focused()).toBe("뒤로");
    fireEvent.click(back);
    expect(isOpen(subMenu())).toBe(false);
    expect(isOpen(rootMenu())).toBe(true);
    expect(subTrigger()).toHaveFocus();
  });

  it("names the back row from backLabel", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} }));
    render(
      <Menu trigger={<button>더 보기</button>}>
        <MenuSub>
          <MenuSubTrigger>이동</MenuSubTrigger>
          <MenuSubContent backLabel="Back" aria-label="이동할 곳"><Menu.Item>보관함</Menu.Item></MenuSubContent>
        </MenuSub>
      </Menu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "이동" }));
    const sub = screen.getByRole("menu", { name: "이동할 곳" });
    expect(sub).not.toHaveAttribute("aria-labelledby");
    expect(sub.querySelector(".menu-back")).toHaveTextContent("Back");
  });

  it("a SubTrigger outside a Sub says so", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Menu trigger={<button>x</button>}><Menu.SubTrigger>공유</Menu.SubTrigger></Menu>)).toThrow(/Menu\.Sub/);
  });
});

describe("placeBeside", () => {
  const box = (x: number, y: number, w: number, h: number) => ({ getBoundingClientRect: () => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }) }) as unknown as HTMLElement;
  const panel = (w: number, h: number, dir?: "rtl") => {
    const el = document.createElement("div");
    Object.defineProperty(el, "offsetWidth", { value: w });
    Object.defineProperty(el, "scrollHeight", { value: h });
    if (dir) el.dir = dir;
    document.body.append(el);
    return el;
  };
  const row = (x: number, y: number, w: number, dir?: "rtl") => {
    const el = document.createElement("button");
    if (dir) el.dir = dir;
    document.body.append(el);
    el.getBoundingClientRect = box(x, y, w, 36).getBoundingClientRect;
    return el;
  };
  // jsdom's window is 1024×768.
  it("opens toward the inline end, flips where there is no room, and stays inside the viewport", () => {
    let p = panel(200, 150);
    expect(placeBeside(p, row(100, 100, 200), true, box(96, 50, 208, 300))).toBe("end");
    expect([p.style.left, p.style.top, p.dataset.side, p.style.transformOrigin]).toEqual(["304px", "100px", "right", "left top"]);
    p = panel(200, 150);
    expect(placeBeside(p, row(700, 700, 200), true, box(696, 600, 208, 160))).toBe("start");
    expect([p.style.left, p.style.top, p.dataset.side, p.style.transformOrigin]).toEqual(["496px", "610px", "left", "right top"]);
  });

  it('prefer "start" tries the inline start first, and still flips where that has no room', () => {
    let p = panel(200, 150);
    expect(placeBeside(p, row(500, 100, 200), true, box(496, 50, 208, 300), "start")).toBe("start");
    expect([p.style.left, p.dataset.side]).toEqual(["296px", "left"]);
    p = panel(200, 150);
    expect(placeBeside(p, row(60, 100, 200), true, box(56, 50, 208, 300), "start")).toBe("end");
    expect([p.style.left, p.dataset.side]).toEqual(["264px", "right"]);
  });

  it("RTL: inline end is the left, and it flips to the right", () => {
    let p = panel(200, 150);
    expect(placeBeside(p, row(500, 100, 200, "rtl"), true, box(496, 50, 208, 300))).toBe("end");
    expect([p.style.left, p.dataset.side]).toEqual(["296px", "left"]);
    p = panel(200, 150);
    expect(placeBeside(p, row(60, 100, 200, "rtl"), true, box(56, 50, 208, 300))).toBe("start");
    expect([p.style.left, p.dataset.side]).toEqual(["264px", "right"]);
  });
});
