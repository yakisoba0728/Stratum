import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installLayout, uninstallLayout } from "../virtual/test-layout.js";
import { useAnnouncer } from "../virtual/announce.js";
import { LogViewer, detectLevel, type LogLine } from "./LogViewer.js";
import { useLogBuffer } from "./useLogBuffer.js";

// The log's box is 200px; lines are 20px (the estimate): 10 in view.
beforeEach(() => installLayout({ scrollers: ["log-viewer-scroller"], lists: ["log-viewer-lines"] }));
afterEach(() => {
  uninstallLayout();
  vi.useRealTimers();
});

const E = "\x1b";
const log = () => screen.getByRole("log");
const numbers = () => [...document.querySelectorAll<HTMLElement>(".log-line-number")].map((b) => Number(b.querySelector("[aria-hidden]")!.textContent));
const lineEl = (i: number) => document.querySelector<HTMLElement>(`.log-line[data-line="${i}"]`)!;
const make = (n: number, f = (i: number) => `INFO request ${i + 1} ok`) => Array.from({ length: n }, (_, i) => f(i));

describe("LogViewer", () => {
  it("a named log whose lines aren't read out; only the lines near the view, starting at the end", () => {
    render(<LogViewer lines={make(100_000)} style={{ height: 240 }} />);
    expect(log()).toHaveAccessibleName("로그");
    expect(log()).toHaveAttribute("aria-live", "off");
    const shown = numbers();
    expect(shown.length).toBeLessThan(40);
    expect(shown.at(-1)).toBe(100_000);
    // Named by its content (a hidden "100000번 줄"; the visible number is hidden from the name), not an aria-label.
    expect(screen.getByRole("button", { name: "100000번 줄" })).not.toHaveAttribute("aria-label");
    // The numbers column is as wide as the largest number.
    expect(document.querySelector<HTMLElement>(".log-viewer")!.style.getPropertyValue("--log-digits")).toBe("6");
  });

  it("levels: read from the text or given, shown by a mark and hidden text as well as colour", () => {
    const lines: LogLine[] = ["2024-01-01 ERROR db down", "WARN slow query", "level=debug cache hit", { text: "plain", level: "error" }, "INFO ok", "nothing"];
    render(<LogViewer lines={lines} follow={false} />);
    expect(lineEl(0)).toHaveAttribute("data-level", "error");
    expect(lineEl(0)).toHaveTextContent("오류 2024-01-01 ERROR db down");
    expect(lineEl(1)).toHaveAttribute("data-level", "warn");
    expect(lineEl(1).querySelector("svg")).toBeInTheDocument();
    expect(lineEl(2)).toHaveAttribute("data-level", "debug");
    expect(lineEl(3)).toHaveAttribute("data-level", "error");
    expect(lineEl(4)).toHaveAttribute("data-level", "info");
    expect(lineEl(4)).not.toHaveTextContent("정보");
    expect(lineEl(5)).not.toHaveAttribute("data-level");
    expect(detectLevel("an error happened")).toBeUndefined();
    expect(detectLevel("[FATAL] out of memory")).toBe("error");
  });

  it("ANSI colours are drawn, or only stripped with the toggle off", async () => {
    render(<LogViewer lines={[`${E}[31mred${E}[0m and ${E}[1mbold${E}[0m`]} />);
    const red = screen.getByText("red");
    expect(red.style.color).toBe("var(--log-ansi-1)");
    expect(screen.getByText("bold").style.fontWeight).toBe("600");
    await userEvent.click(screen.getByRole("button", { name: "ANSI 색" }));
    expect(screen.getByRole("button", { name: "ANSI 색" })).toHaveAttribute("aria-pressed", "false");
    expect(lineEl(0).querySelector(".log-line-text")!.textContent).toBe("red and bold");
    expect(lineEl(0).querySelector(".log-line-text [style]")).toBeNull();
  });

  it("search: marks every match, a counter, Enter and Shift+Enter go through them; case and regex options", async () => {
    const user = userEvent.setup();
    render(<LogViewer lines={["GET /api 200", "get /login", "POST /api 500", "GET /health"]} follow={false} />);
    const box = screen.getByRole("searchbox", { name: "로그에서 찾기" });
    await user.type(box, "get");
    expect(box).toHaveAccessibleDescription("1 / 3");
    expect(document.querySelectorAll("mark.log-mark")).toHaveLength(3);
    expect(document.querySelector("mark[data-current]")!.closest(".log-line")).toBe(lineEl(0));
    await user.keyboard("{Enter}");
    expect(box).toHaveAccessibleDescription("2 / 3");
    expect(document.querySelector("mark[data-current]")!.closest(".log-line")).toBe(lineEl(1));
    await user.keyboard("{Shift>}{Enter}{Enter}{/Shift}");
    expect(box).toHaveAccessibleDescription("3 / 3");
    await user.click(screen.getByRole("button", { name: "대소문자 구분" }));
    expect(box).toHaveAccessibleDescription("1 / 1");
    await user.click(screen.getByRole("button", { name: "대소문자 구분" }));
    expect(box).toHaveAccessibleDescription("1 / 3");
    await user.click(screen.getByRole("button", { name: "다음 결과" }));
    expect(box).toHaveAccessibleDescription("2 / 3");
    await user.clear(box);
    await user.click(screen.getByRole("button", { name: "정규식" }));
    await user.type(box, "\\d{{3}$");
    expect(box).toHaveAccessibleDescription("1 / 2");
    expect(document.querySelector("mark")).toHaveTextContent("200");
    await user.clear(box);
    await user.type(box, "[[(");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveAccessibleDescription("정규식 오류");
    await user.clear(box);
    await user.type(box, "nope");
    expect(box).toHaveAccessibleDescription("결과 없음");
    // Escape empties the field.
    await user.keyboard("{Escape}");
    expect(box).toHaveValue("");
  });

  it("⌘F / Ctrl+F reach the search field only while focus is in the viewer", () => {
    render(
      <>
        <button>outside</button>
        <LogViewer lines={make(20)} follow={false} />
      </>,
    );
    const outside = screen.getByRole("button", { name: "outside" });
    act(() => outside.focus());
    expect(fireEvent.keyDown(outside, { key: "f", ctrlKey: true })).toBe(true); // not taken: the browser's find
    const line = screen.getByRole("button", { name: "1번 줄" });
    act(() => line.focus());
    expect(fireEvent.keyDown(line, { key: "f", metaKey: true })).toBe(false);
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("selects lines: a click, Shift+click for a range, again to clear; reported with the lines", async () => {
    const user = userEvent.setup();
    const onLineSelect = vi.fn();
    const lines = make(30);
    render(<LogViewer lines={lines} follow={false} onLineSelect={onLineSelect} />);
    await user.click(screen.getByRole("button", { name: "3번 줄" }));
    expect(onLineSelect).toHaveBeenLastCalledWith({ start: 2, end: 2 }, [lines[2]]);
    expect(screen.getByRole("button", { name: "3번 줄" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "선택한 1줄 복사" })).toBeInTheDocument();
    await user.keyboard("{Shift>}");
    await user.click(screen.getByRole("button", { name: "6번 줄" }));
    await user.keyboard("{/Shift}");
    expect(onLineSelect).toHaveBeenLastCalledWith({ start: 2, end: 5 }, lines.slice(2, 6));
    expect(lineEl(4)).toHaveAttribute("data-selected");
    expect(screen.getByRole("button", { name: "선택한 4줄 복사" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "4번 줄" }));
    await user.click(screen.getByRole("button", { name: "4번 줄" }));
    expect(onLineSelect).toHaveBeenLastCalledWith(null, []);
    expect(screen.getByRole("button", { name: "로그 복사" })).toBeInTheDocument();
  });

  it("the keyboard: one Tab stop in the numbers, arrows move it, Shift+arrows select, Escape clears", async () => {
    const user = userEvent.setup();
    render(<LogViewer lines={make(50)} follow={false} toolbar={false} />);
    const stops = [...document.querySelectorAll(".log-line-number")].filter((b) => b.getAttribute("tabindex") === "0");
    expect(stops).toHaveLength(1);
    await user.tab();
    expect(screen.getByRole("button", { name: "1번 줄" })).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("button", { name: "3번 줄" })).toHaveFocus();
    await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    expect(screen.getByRole("button", { name: "5번 줄" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "3번 줄" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "5번 줄" })).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    expect(document.querySelectorAll('.log-line-number[aria-pressed="true"]')).toHaveLength(0);
    // End goes to the last line, rendered and focused.
    await user.keyboard("{End}");
    expect(screen.getByRole("button", { name: "50번 줄" })).toHaveFocus();
    expect(log().scrollTop).toBe(50 * 20 - 200);
  });

  it("follows the end; scrolled up, a jump button counts the lines that came since", async () => {
    function Live() {
      const [lines, setLines] = useState(() => make(40));
      return (
        <>
          <button onClick={() => setLines((l) => [...l, ...make(5, (i) => `INFO new ${l.length + i}`)])}>more</button>
          <LogViewer lines={lines} />
        </>
      );
    }
    render(<Live />);
    expect(log().scrollTop).toBe(40 * 20 - 200);
    fireEvent.click(screen.getByText("more"));
    expect(log().scrollTop).toBe(45 * 20 - 200);
    expect(screen.queryByRole("button", { name: /맨 아래로/ })).toBeNull();
    act(() => {
      log().scrollTop = 100;
      fireEvent.scroll(log());
    });
    expect(screen.getByRole("button", { name: "맨 아래로" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("more"));
    expect(log().scrollTop).toBe(100);
    expect(screen.getByRole("button", { name: "맨 아래로 · 새 줄 5개" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "맨 아래로 · 새 줄 5개" }));
    expect(log().scrollTop).toBe(50 * 20 - 200);
    expect(screen.queryByRole("button", { name: /맨 아래로/ })).toBeNull();
  });

  it("announces new lines as a count, at most once per interval", () => {
    vi.useFakeTimers();
    function Live() {
      const [lines, setLines] = useState(() => make(10));
      return (
        <>
          <button onClick={() => setLines((l) => [...l, "INFO a", "ERROR b"])}>more</button>
          <LogViewer lines={lines} announceInterval={1000} />
        </>
      );
    }
    render(<Live />);
    const status = document.querySelector(".log-viewer-status")!;
    expect(status).toHaveAttribute("role", "status");
    fireEvent.click(screen.getByText("more"));
    fireEvent.click(screen.getByText("more"));
    act(() => void vi.advanceTimersByTime(500));
    expect(status).toHaveTextContent("");
    act(() => void vi.advanceTimersByTime(700));
    expect(status).toHaveTextContent("새 줄 4개, 오류 2개");
  });

  it("wrap and timestamps toggles", async () => {
    const t = Date.UTC(2024, 0, 2, 3, 4, 5, 678);
    render(<LogViewer lines={[{ text: "INFO boot", time: t }]} formatTime={(d) => `T${d.getTime()}`} />);
    expect(document.querySelector("time")).toHaveTextContent(`T${t}`);
    expect(document.querySelector("time")).toHaveAttribute("datetime", new Date(t).toISOString());
    await userEvent.click(screen.getByRole("button", { name: "시각" }));
    expect(document.querySelector(".log-viewer-lines")).not.toHaveAttribute("data-timestamps");
    await userEvent.click(screen.getByRole("button", { name: "줄 바꿈" }));
    expect(document.querySelector(".log-viewer")).toHaveAttribute("data-wrap");
  });

  it("an empty log", () => {
    render(<LogViewer lines={[]} />);
    expect(log()).toHaveTextContent("로그가 없습니다");
    expect(log()).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "로그 복사" })).toBeDisabled();
  });
});

describe("useLogBuffer", () => {
  it("adds lines once per frame, all at once, and keeps only the last `limit`", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useLogBuffer<string>({ limit: 5, initial: ["a"] }));
    act(() => {
      result.current.append("b", "c");
      result.current.append("d");
    });
    expect(result.current.lines).toEqual(["a"]);
    act(() => void vi.advanceTimersToNextFrame());
    expect(result.current.lines).toEqual(["a", "b", "c", "d"]);
    act(() => {
      result.current.append("e", "f", "g");
      vi.advanceTimersToNextFrame();
    });
    expect(result.current.lines).toEqual(["c", "d", "e", "f", "g"]);
    expect(result.current.dropped).toBe(2);
    act(() => {
      for (let i = 0; i < 12; i++) result.current.append(String(i));
      vi.advanceTimersToNextFrame();
    });
    expect(result.current.lines).toEqual(["7", "8", "9", "10", "11"]);
    act(() => result.current.clear());
    expect(result.current.lines).toEqual([]);
  });
});

describe("useAnnouncer", () => {
  it("says a message in its region, and with `every` holds the next back, saying only the last", () => {
    vi.useFakeTimers();
    let say: (t: string) => void = () => {};
    function Speaker() {
      const [region, announce] = useAnnouncer("sr", 1000);
      say = announce;
      return region;
    }
    render(<Speaker />);
    const region = screen.getByRole("status");
    act(() => say("one"));
    act(() => void vi.advanceTimersByTime(100));
    expect(region).toHaveTextContent("one");
    act(() => {
      say("two");
      say("three");
    });
    act(() => void vi.advanceTimersByTime(500));
    expect(region).toHaveTextContent("one");
    act(() => void vi.advanceTimersByTime(700));
    expect(region).toHaveTextContent("three");
    // Cleared after a while, so a later review of the page doesn't find it.
    act(() => void vi.advanceTimersByTime(6000));
    expect(region).toHaveTextContent("");
  });
});
