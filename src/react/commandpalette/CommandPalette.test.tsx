import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { CommandPalette, type CommandItem, type CommandSearchContext } from "./index.js";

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

  it("a held Ctrl+K toggles once: auto-repeats are swallowed, not toggled", () => {
    render(<CommandPalette items={make(() => {})} />);
    const press = (repeat: boolean) => {
      const e = new KeyboardEvent("keydown", { key: "k", code: "KeyK", ctrlKey: true, repeat, bubbles: true, cancelable: true });
      act(() => void document.dispatchEvent(e));
      return e.defaultPrevented;
    };
    const isOpen = () => !!document.querySelector("dialog[open]");
    press(false);
    expect(isOpen()).toBe(true);
    for (let i = 0; i < 3; i++) {
      expect(press(true)).toBe(true); // still the palette's: the browser's own Ctrl+K stays out
      expect(isOpen()).toBe(true);
    }
    press(false);
    expect(isOpen()).toBe(false);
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

describe("CommandPalette pages", () => {
  const tree = (log: (id: string) => void): CommandItem[] => [
    { id: "doc", label: "새 문서", group: "만들기", onSelect: () => log("doc") },
    {
      id: "project", label: "프로젝트 열기", group: "이동", children: [
        { id: "p-spring", label: "봄 캠페인", onSelect: () => log("p-spring") },
        { id: "p-site", label: "웹사이트 개편", keywords: ["홈페이지"], onSelect: () => log("p-site") },
        {
          id: "p-more", label: "보관된 프로젝트", children: [
            { id: "p-old", label: "2025 워크숍", onSelect: () => log("p-old") },
          ],
        },
      ],
    },
    { id: "theme", label: "테마 바꾸기", group: "설정", onSelect: () => log("theme") },
  ];
  const crumbs = () => [...document.querySelectorAll(".command-palette-crumb")].map((c) => c.textContent);

  it("an item with children opens them as a page with a breadcrumb; it neither runs nor closes", async () => {
    render(<CommandPalette items={tree(() => {})} defaultOpen />);
    expect(screen.getByRole("option", { name: "프로젝트 열기" }).querySelector(".command-palette-more")).not.toBeNull();
    await userEvent.keyboard("프로젝트{Enter}");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(names()).toEqual(["봄 캠페인", "웹사이트 개편", "보관된 프로젝트"]);
    expect(crumbs()).toEqual(["프로젝트 열기"]);
    expect(screen.getByRole("combobox")).toHaveAccessibleDescription("프로젝트 열기");
    expect(screen.getByRole("listbox")).toHaveAccessibleName("프로젝트 열기");
    expect(screen.getByRole("status")).toHaveTextContent("프로젝트 열기: 명령 3개");
    expect(active()).toBe("봄 캠페인");
    // The search is scoped to the page.
    await userEvent.keyboard("홈페이지");
    expect(names()).toEqual(["웹사이트 개편"]);
    await userEvent.clear(screen.getByRole("combobox"));
    await userEvent.keyboard("{ArrowUp}{Enter}");
    expect(crumbs()).toEqual(["프로젝트 열기", "보관된 프로젝트"]);
    expect(names()).toEqual(["2025 워크숍"]);
    expect(document.querySelector(".command-palette-hints")).toHaveTextContent("뒤로");
  });

  it("Backspace in the empty search goes back a page, the highlight on the item that opened it; not with text", async () => {
    render(<CommandPalette items={tree(() => {})} defaultOpen />);
    await userEvent.click(screen.getByRole("option", { name: "프로젝트 열기" }));
    await userEvent.click(screen.getByRole("option", { name: "보관된 프로젝트" }));
    await userEvent.keyboard("20");
    await userEvent.keyboard("{Backspace}");
    expect(crumbs()).toEqual(["프로젝트 열기", "보관된 프로젝트"]);
    await userEvent.keyboard("{Backspace}{Backspace}");
    expect(crumbs()).toEqual(["프로젝트 열기"]);
    expect(active()).toBe("보관된 프로젝트");
    await userEvent.keyboard("{Backspace}");
    expect(crumbs()).toEqual([]);
    expect(active()).toBe("프로젝트 열기");
    expect(names()).toEqual(["새 문서", "프로젝트 열기", "테마 바꾸기"]);
    // At the top Backspace does nothing more.
    await userEvent.keyboard("{Backspace}");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
  });

  it("Escape clears the search, then leaves the page, then closes; the back button goes back too", async () => {
    render(<CommandPalette items={tree(() => {})} defaultOpen />);
    await userEvent.click(screen.getByRole("option", { name: "프로젝트 열기" }));
    await userEvent.keyboard("봄");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(crumbs()).toEqual(["프로젝트 열기"]);
    await userEvent.keyboard("{Escape}");
    expect(crumbs()).toEqual([]);
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    await userEvent.click(screen.getByRole("option", { name: "프로젝트 열기" }));
    await userEvent.click(screen.getByRole("button", { name: "뒤로" }));
    expect(crumbs()).toEqual([]);
    expect(screen.getByRole("combobox")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "뒤로" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a page's item runs and closes; it joins the recent list, found there from the top next time; reopening starts at the top", async () => {
    const log = vi.fn();
    const onRecentChange = vi.fn();
    render(<CommandPalette items={tree(log)} onRecentChange={onRecentChange} />);
    ctrlK();
    await userEvent.click(screen.getByRole("option", { name: "프로젝트 열기" }));
    await userEvent.keyboard("웹{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await vi.waitFor(() => expect(log).toHaveBeenCalledWith("p-site"));
    expect(onRecentChange).toHaveBeenLastCalledWith(["p-site"]);
    ctrlK();
    expect(crumbs()).toEqual([]);
    expect(screen.getByRole("group", { name: "최근" })).toHaveTextContent("웹사이트 개편");
    // A page never goes into the recent list.
    await userEvent.click(screen.getByRole("option", { name: "프로젝트 열기" }));
    ctrlK();
    ctrlK();
    expect(crumbs()).toEqual([]);
    expect(onRecentChange).toHaveBeenCalledTimes(1);
  });
});

describe("CommandPalette search, filter and loading", () => {
  it("filter scores: 0 hides, higher first, ties keep their order; not called without a search", async () => {
    const filter = vi.fn((it: CommandItem, q: string) => (it.label.startsWith(q) ? 2 : it.label.includes(q) ? 1 : 0));
    const items: CommandItem[] = [
      { id: "a", label: "알림 끄기" },
      { id: "b", label: "새 알림" },
      { id: "c", label: "알림함" },
      { id: "d", label: "테마" },
    ];
    render(<CommandPalette items={items} filter={filter} defaultOpen />);
    expect(filter).not.toHaveBeenCalled();
    expect(names()).toEqual(["알림 끄기", "새 알림", "알림함", "테마"]);
    await userEvent.keyboard("알림");
    expect(names()).toEqual(["알림 끄기", "알림함", "새 알림"]);
    expect(active()).toBe("알림 끄기");
  });

  it("filter={false} lists the items as given, and `loading` shows the loading row and says so", () => {
    const items: CommandItem[] = [{ id: "x", label: "서버가 찾은 파일" }];
    const { rerender } = render(<CommandPalette items={[]} filter={false} search="보고서" loading defaultOpen />);
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-busy", "true");
    expect(document.querySelector(".command-palette-loading")).toHaveTextContent("불러오는 중…");
    expect(screen.getByRole("status")).toHaveTextContent("불러오는 중…");
    expect(screen.queryByText("일치하는 명령이 없습니다")).toBeNull();
    rerender(<CommandPalette items={items} filter={false} search="보고서" defaultOpen />);
    expect(names()).toEqual(["서버가 찾은 파일"]);
    expect(screen.getByRole("listbox")).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("status")).toHaveTextContent("명령 1개");
  });

  it("controlled search: typing asks onSearchChange; every open asks for an empty search", async () => {
    function Controlled(props: { onSearchChange: (s: string) => void }) {
      const [s, setS] = useState("");
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>열기</button>
          <CommandPalette items={make(() => {})} open={open} onOpenChange={setOpen} search={s} onSearchChange={(v) => { props.onSearchChange(v); setS(v); }} />
        </>
      );
    }
    const onSearchChange = vi.fn();
    render(<Controlled onSearchChange={onSearchChange} />);
    await userEvent.keyboard("ㅇ");
    expect(onSearchChange).toHaveBeenLastCalledWith("ㅇ");
    expect(names()).toEqual(["일정 추가", "알림함으로 이동"]);
    await userEvent.keyboard("{Escape}");
    expect(onSearchChange).toHaveBeenLastCalledWith("");
    await userEvent.keyboard("새{Escape}{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    onSearchChange.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "열기" }));
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(onSearchChange.mock.calls).toEqual([]);
  });

  it("onSearch: async results after the matches, debounced while typing, stale answers dropped, aborted on a new search", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const calls: { q: string; page?: string; signal: AbortSignal; done: (items: CommandItem[]) => void }[] = [];
      const onSearch = vi.fn((q: string, c: CommandSearchContext) => new Promise<CommandItem[]>((done) => calls.push({ q, page: c.page?.id, signal: c.signal, done })));
      const items: CommandItem[] = [{ id: "new", label: "새 파일 만들기", group: "명령" }, { id: "files", label: "파일 찾기", children: [] }];
      render(<CommandPalette items={items} onSearch={onSearch} searchDelay={200} defaultOpen />);
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(calls.map((c) => c.q)).toEqual([""]);
      expect(document.querySelector(".command-palette-loading")).not.toBeNull();
      await act(async () => calls[0].done([]));
      expect(document.querySelector(".command-palette-loading")).toBeNull();

      fireEvent.change(screen.getByRole("combobox"), { target: { value: "보" } });
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "보고" } });
      await act(() => vi.advanceTimersByTimeAsync(199));
      expect(calls).toHaveLength(1);
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(calls.map((c) => c.q)).toEqual(["", "보고"]);
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "파일" } });
      expect(calls[1].signal.aborted).toBe(true);
      await act(async () => calls[1].done([{ id: "late", label: "늦게 온 결과" }]));
      expect(screen.queryByText("늦게 온 결과")).toBeNull();
      await act(() => vi.advanceTimersByTimeAsync(200));
      await act(async () => calls[2].done([{ id: "r1", label: "보고서.pdf", group: "파일", description: "어제 수정" }, { id: "new", label: "중복" }]));
      // The matching items first, then the async ones (an id already listed isn't repeated).
      expect(names()).toEqual(["새 파일 만들기", "파일 찾기", "보고서.pdf"]);
      expect(screen.getByRole("group", { name: "파일" })).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("명령 3개");

      // A page: the search is asked with the page, and the top's results don't follow into it.
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "" } });
      await act(() => vi.advanceTimersByTimeAsync(0));
      await act(async () => calls.at(-1)!.done([]));
      act(() => screen.getByRole("option", { name: "파일 찾기" }).click());
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(calls.at(-1)).toMatchObject({ q: "", page: "files" });
      expect(names()).toEqual([]);
      await act(async () => calls.at(-1)!.done([{ id: "f1", label: "회의록.docx" }]));
      expect(names()).toEqual(["회의록.docx"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a failed search lists nothing more and stops loading", async () => {
    const onSearch = vi.fn(() => Promise.reject(new Error("오프라인")));
    render(<CommandPalette items={make(() => {})} onSearch={onSearch} searchDelay={0} defaultOpen />);
    await vi.waitFor(() => expect(onSearch).toHaveBeenCalled());
    await vi.waitFor(() => expect(document.querySelector(".command-palette-loading")).toBeNull());
    expect(names()).toEqual(["새 문서", "일정 추가", "알림함으로 이동", "내보내기"]);
  });

  it("a reopened palette doesn't list the last session's async results under its empty search", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const calls: { q: string; done: (items: CommandItem[]) => void }[] = [];
      const onSearch = vi.fn((q: string) => new Promise<CommandItem[]>((done) => calls.push({ q, done })));
      render(<CommandPalette items={[{ id: "new", label: "새 파일" }]} onSearch={onSearch} searchDelay={0} defaultOpen />);
      await act(() => vi.advanceTimersByTimeAsync(0));
      await act(async () => calls[0].done([]));
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "보고" } });
      await act(() => vi.advanceTimersByTimeAsync(0));
      await act(async () => calls.at(-1)!.done([{ id: "r1", label: "보고서.pdf" }]));
      expect(names()).toContain("보고서.pdf");
      ctrlK(); // close
      ctrlK(); // reopen: the search is empty again, its answer still pending
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(screen.getByRole("combobox")).toHaveValue("");
      expect(calls.at(-1)!.q).toBe("");
      expect(names()).toEqual(["새 파일"]);
      await act(async () => calls.at(-1)!.done([{ id: "r2", label: "최근 파일" }]));
      expect(names()).toEqual(["새 파일", "최근 파일"]);
    } finally {
      vi.useRealTimers();
    }
  });
});
