import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandPalette, type CommandItem } from "./index.js";

beforeAll(() => {
  document.documentElement.dataset.motion = "reduce";
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

const make = (log: (id: string) => void): CommandItem[] => [
  { id: "doc", label: "새 문서", group: "만들기", shortcut: "Mod+N", onSelect: () => log("doc") },
  { id: "event", label: "일정 추가", group: "만들기", keywords: ["캘린더"], onSelect: () => log("event") },
  { id: "inbox", label: "알림함으로 이동", group: "이동", onSelect: () => log("inbox") },
  { id: "off", label: "내보내기", group: "이동", disabled: true },
];
const names = () => screen.queryAllByRole("option").map((o) => o.querySelector("span > span")?.textContent);
const active = () => {
  const id = screen.getByRole("combobox").getAttribute("aria-activedescendant");
  return id ? document.getElementById(id)?.querySelector("span > span")?.textContent : null;
};
const ctrlK = () => act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", code: "KeyK", ctrlKey: true, bubbles: true, cancelable: true })));

describe("CommandPalette", () => {
  it("Ctrl+K toggles a named modal with the search focused and items in groups", () => {
    render(<CommandPalette items={make(() => {})} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    ctrlK();
    expect(screen.getByRole("dialog", { name: "명령 팔레트" })).toHaveAttribute("open");
    expect(screen.getByRole("combobox", { name: "명령 팔레트" })).toHaveFocus();
    expect(screen.getByRole("group", { name: "만들기" })).toBeInTheDocument();
    expect(names()).toEqual(["새 문서", "일정 추가", "알림함으로 이동", "내보내기"]);
    // Shortcut hints read Ctrl off Apple platforms (jsdom), and are exposed as aria-keyshortcuts.
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-keyshortcuts", "Control+N");
    expect(screen.getAllByRole("option")[0].querySelector("kbd")).toHaveTextContent("Ctrl");
    ctrlK();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("filters by label and keywords (Hangul initials too); arrows skip disabled items and wrap", async () => {
    render(<CommandPalette items={make(() => {})} defaultOpen />);
    await userEvent.keyboard("캘린");
    expect(names()).toEqual(["일정 추가"]);
    await userEvent.clear(screen.getByRole("combobox"));
    await userEvent.keyboard("ㅇ");
    expect(names()).toEqual(["일정 추가", "알림함으로 이동"]);
    expect(screen.getByRole("status")).toHaveTextContent("명령 2개");
    await userEvent.clear(screen.getByRole("combobox"));
    expect(active()).toBe("새 문서");
    await userEvent.keyboard("{ArrowUp}");
    expect(active()).toBe("알림함으로 이동");
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("새 문서");
    await userEvent.keyboard("없는 명령");
    expect(screen.getByText("일치하는 명령이 없습니다")).toBeInTheDocument();
  });

  it("Enter runs the item after closing and puts it first under 최근 next time; Escape clears, then closes", async () => {
    // Records whether the palette was still open when the command ran.
    const log = vi.fn(() => !!document.querySelector("dialog[open]"));
    const onRecentChange = vi.fn();
    render(<CommandPalette items={make(log)} onRecentChange={onRecentChange} />);
    ctrlK();
    await userEvent.keyboard("알림{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await vi.waitFor(() => expect(log).toHaveBeenCalledWith("inbox"));
    expect(log).toHaveLastReturnedWith(false);
    expect(onRecentChange).toHaveBeenLastCalledWith(["inbox"]);
    ctrlK();
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(screen.getByRole("group", { name: "최근" })).toBeInTheDocument();
    expect(names()).toEqual(["알림함으로 이동", "새 문서", "일정 추가", "내보내기"]);
    await userEvent.keyboard("새");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a click runs the item; a disabled one does nothing", async () => {
    const log = vi.fn();
    render(<CommandPalette items={make(log)} defaultOpen />);
    await userEvent.click(screen.getByRole("option", { name: "내보내기" }));
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    await userEvent.click(screen.getByRole("option", { name: /일정 추가/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await vi.waitFor(() => expect(log).toHaveBeenCalledWith("event"));
  });
});
