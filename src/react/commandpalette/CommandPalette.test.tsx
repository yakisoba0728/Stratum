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
  it("trigger: opens it without state, wired as a dialog opener with the shortcut; focus returns to it", async () => {
    const onOpenChange = vi.fn();
    render(<CommandPalette items={make(() => {})} onOpenChange={onOpenChange} trigger={<button type="button">명령</button>} />);
    const button = screen.getByRole("button", { name: "명령" });
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-keyshortcuts", "Meta+K Control+K");
    await userEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "명령 팔레트" });
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAttribute("aria-controls", dialog.id);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("trigger as a render function; no aria-keyshortcuts with shortcut={false}, and an element's own one wins", async () => {
    const { unmount } = render(
      <CommandPalette items={make(() => {})} shortcut={false} trigger={(p) => <button type="button" {...p}>열기</button>} />,
    );
    const button = screen.getByRole("button", { name: "열기" });
    expect(button).not.toHaveAttribute("aria-keyshortcuts");
    await userEvent.click(button);
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    unmount();
    render(<CommandPalette items={make(() => {})} trigger={<button type="button" aria-keyshortcuts="Control+P">팔레트</button>} />);
    expect(screen.getByRole("button", { name: "팔레트" })).toHaveAttribute("aria-keyshortcuts", "Control+P");
  });

  it("a ⌘K another listener already handled doesn't toggle it", () => {
    const first = (e: KeyboardEvent) => e.preventDefault();
    document.addEventListener("keydown", first);
    try {
      render(<CommandPalette items={make(() => {})} />);
      ctrlK();
      expect(screen.queryByRole("dialog")).toBeNull();
    } finally {
      document.removeEventListener("keydown", first);
    }
  });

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

  it("Ctrl+K goes by the letter typed; the physical K key only counts when that letter isn't Latin", () => {
    render(<CommandPalette items={make(() => {})} />);
    const press = (key: string, code: string) => act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key, code, ctrlKey: true, bubbles: true, cancelable: true })));
    // Colemak types "e" on the K key: that is Ctrl+E.
    press("e", "KeyK");
    expect(screen.queryByRole("dialog")).toBeNull();
    // Dvorak types "k" on the V key.
    press("k", "KeyV");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    press("k", "KeyV");
    // A Hangul layout reports "ㅏ" on the K key.
    press("ㅏ", "KeyK");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
  });

  it("option ids stay unique for item ids that differ only in spaces vs underscores", async () => {
    const log = vi.fn();
    render(<CommandPalette items={[{ id: "a b", label: "첫째", onSelect: () => log("a b") }, { id: "a_b", label: "둘째", onSelect: () => log("a_b") }]} defaultOpen />);
    const [one, two] = screen.getAllByRole("option");
    expect(one.id).not.toBe(two.id);
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("둘째");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(log).toHaveBeenCalledWith("a_b"));
  });

  it("the keyboard's highlight wears the accent wash once a key is pressed; one the pointer picked doesn't", async () => {
    render(<CommandPalette items={make(() => {})} defaultOpen />);
    const hl = document.querySelector(".command-palette-hl")!;
    // Just opened: the first item is only tinted.
    expect(hl).not.toHaveAttribute("data-kbd");
    await userEvent.keyboard("{ArrowUp}"); // round to the last item, away from the one hovered next
    expect(hl).toHaveAttribute("data-kbd");
    await userEvent.hover(screen.getByRole("option", { name: /일정 추가/ }));
    expect(active()).toBe("일정 추가");
    expect(hl).not.toHaveAttribute("data-kbd");
    await userEvent.keyboard("{ArrowDown}");
    expect(hl).toHaveAttribute("data-kbd");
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
