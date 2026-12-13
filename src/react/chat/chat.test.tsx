import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installLayout, measure, uninstallLayout } from "../virtual/test-layout.js";
import { Composer } from "./Composer.js";
import { messageGroups } from "./group.js";
import { Message, MessageBubble } from "./Message.js";
import { MessageList } from "./MessageList.js";
import { MessageAttachment, MessageDivider, TypingIndicator } from "./parts.js";
import { StreamingText } from "./StreamingText.js";

afterEach(() => vi.useRealTimers());

type Msg = { id: number; from: string; text: string; time?: number };
const T0 = Date.UTC(2024, 4, 14, 3, 0);

describe("messageGroups", () => {
  it("runs from one author, broken by another author, a long pause or a new day", () => {
    const list: Msg[] = [
      { id: 1, from: "a", text: "", time: T0 },
      { id: 2, from: "a", text: "", time: T0 + 60_000 },
      { id: 3, from: "a", text: "", time: T0 + 120_000 },
      { id: 4, from: "b", text: "", time: T0 + 130_000 },
      { id: 5, from: "a", text: "", time: T0 + 140_000 },
      { id: 6, from: "a", text: "", time: T0 + 140_000 + 10 * 60_000 },
      { id: 7, from: "a", text: "", time: T0 + 140_000 + 11 * 60_000 },
    ];
    expect(messageGroups(list, { author: (m) => m.from, time: (m) => m.time! })).toEqual(["first", "middle", "last", "single", "single", "first", "last"]);
    expect(messageGroups(list, { author: (m) => m.from })).toEqual(["first", "middle", "last", "single", "first", "middle", "last"]);
    expect(messageGroups([], { author: () => 1 })).toEqual([]);
  });
});

describe("Message", () => {
  it("received: avatar and name once per run, time and the author read before each message", () => {
    const { rerender } = render(
      <Message author="김하나" avatar={<span data-testid="av" />} time={T0} timeZone="UTC" group="first">
        안녕하세요
      </Message>,
    );
    expect(screen.getByText("김하나")).toHaveClass("message-author");
    expect(screen.queryByTestId("av")).toBeNull(); // the avatar sits by the run's last bubble
    expect(screen.getByText("안녕하세요")).toHaveClass("message-bubble");
    expect(document.querySelector("time")).toBeNull(); // the time too
    rerender(
      <Message author="김하나" avatar={<span data-testid="av" />} time={T0} timeZone="UTC" group="last">
        <MessageBubble>둘째</MessageBubble>
        <MessageBubble>셋째</MessageBubble>
      </Message>,
    );
    expect(screen.getByTestId("av")).toBeInTheDocument();
    expect(screen.getByText("김하나")).toHaveClass("chat-sr");
    const time = document.querySelector("time")!;
    expect(time).toHaveAttribute("datetime", new Date(T0).toISOString());
    expect(time.textContent).toMatch(/3:00/);
    expect(time.title).toMatch(/2024/);
  });

  it("sent: on the other side, read as 나, with a delivery status; a failed one offers a retry", async () => {
    const onRetry = vi.fn();
    const { rerender, container } = render(<Message side="sent" status="read" time={T0}>보냈어요</Message>);
    const msg = container.querySelector(".message")!;
    expect(msg).toHaveAttribute("data-side", "sent");
    expect(msg).toHaveTextContent(/^나/);
    expect(within(msg as HTMLElement).getByText("읽음")).toHaveClass("chat-sr");
    rerender(<Message side="sent" status="failed" onRetry={onRetry} group="middle">보냈어요</Message>);
    // Failed shows even mid-run, in words.
    expect(screen.getByText("보내지 못했습니다")).not.toHaveClass("chat-sr");
    await userEvent.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe("parts", () => {
  it("MessageAttachment: a file card with its size, an upload's progress and cancel, an image preview", async () => {
    const onCancel = vi.fn();
    const { rerender } = render(<MessageAttachment name="보고서.pdf" size={1_258_291} href="/f/1" />);
    expect(screen.getByRole("link", { name: "보고서.pdf" })).toHaveAttribute("href", "/f/1");
    expect(screen.getByText(/1\.2\s?MB/)).toBeInTheDocument();
    rerender(<MessageAttachment name="보고서.pdf" progress={42} onCancel={onCancel} />);
    expect(screen.getByRole("progressbar", { name: "보고서.pdf 올리는 중" })).toHaveAttribute("aria-valuenow", "42");
    expect(screen.getByText("올리는 중 42%")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "보고서.pdf 올리기 취소" }));
    expect(onCancel).toHaveBeenCalled();
    rerender(<MessageAttachment name="사진.jpg" preview="blob:x" onRemove={() => {}} />);
    expect(screen.getByRole("img", { name: "사진.jpg" })).toHaveAttribute("src", "blob:x");
    expect(screen.getByRole("button", { name: "사진.jpg 빼기" })).toBeInTheDocument();
  });

  it("TypingIndicator: a polite status that says who", () => {
    const { rerender } = render(<TypingIndicator names={["김하나"]} />);
    expect(screen.getByRole("status")).toHaveTextContent("김하나님이 입력 중");
    rerender(<TypingIndicator names={["김하나", "이도윤", "박서연"]} showLabel />);
    expect(screen.getByText("김하나 외 2명이 입력 중")).toHaveClass("typing-label");
    expect(document.querySelectorAll(".typing-dot")).toHaveLength(3);
  });

  it("MessageDivider: today, yesterday, a date; the server without `now` says the date", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2024, 4, 14, 12));
    const { rerender } = render(<MessageDivider date={new Date(2024, 4, 14, 9)} />);
    expect(screen.getByText("오늘")).toBeInTheDocument();
    rerender(<MessageDivider date={new Date(2024, 4, 13, 9)} />);
    expect(screen.getByText("어제")).toBeInTheDocument();
    rerender(<MessageDivider date={new Date(2024, 2, 1, 9)} />);
    expect(screen.getByText(/3월 1일/)).toBeInTheDocument();
    rerender(<MessageDivider>읽지 않은 메시지</MessageDivider>);
    expect(screen.getByText("읽지 않은 메시지")).toBeInTheDocument();
    expect(renderToString(<MessageDivider date={Date.UTC(2024, 4, 14)} />)).toContain("2024년 5월 14일");
    expect(renderToString(<MessageDivider date={Date.UTC(2024, 4, 14)} now={Date.UTC(2024, 4, 14, 9)} />)).toContain("오늘");
  });
});

describe("Composer", () => {
  it("Enter sends and empties; Shift+Enter is a new line; nothing to send, nothing sent", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<Composer onSend={onSend} />);
    const box = screen.getByRole("textbox", { name: "메시지" });
    expect(box).toHaveAccessibleDescription("Enter로 보내고 Shift+Enter로 줄을 바꿉니다");
    expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
    await user.type(box, "   {Enter}");
    expect(onSend).not.toHaveBeenCalled();
    await user.clear(box);
    await user.type(box, "첫 줄{Shift>}{Enter}{/Shift}둘째 줄");
    expect(box).toHaveValue("첫 줄\n둘째 줄");
    await user.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledWith("첫 줄\n둘째 줄");
    expect(box).toHaveValue("");
    expect(box).toHaveFocus();
  });

  it("the Enter that ends an IME composition doesn't send", () => {
    const onSend = vi.fn();
    render(<Composer onSend={onSend} defaultValue="안녕" />);
    const box = screen.getByRole("textbox");
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    fireEvent.keyDown(box, { key: "Enter", keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSend).toHaveBeenCalledWith("안녕");
  });

  it("mod-enter; false keeps the text; a promise keeps it until it resolves (busy meanwhile)", async () => {
    const user = userEvent.setup();
    let resolve!: () => void;
    const onSend = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(new Promise<void>((r) => (resolve = r)));
    render(<Composer onSend={onSend} sendOn="mod-enter" defaultValue="초안" />);
    const box = screen.getByRole("textbox");
    await user.click(box);
    await user.keyboard("{Enter}");
    expect(onSend).not.toHaveBeenCalled();
    expect(box).toHaveValue("초안\n");
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(box).toHaveValue("초안\n");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    expect(onSend).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "보내기" })).toHaveAttribute("aria-disabled", "true");
    await act(async () => resolve());
    expect(box).toHaveValue("");
  });

  it("attachments and slots; a name for forms; a form reset empties it", async () => {
    render(
      <form data-testid="f">
        <Composer onSend={() => {}} name="body" defaultValue="" leading={<button type="button">첨부</button>} attachments={<MessageAttachment name="a.png" onRemove={() => {}} />} canSend />
      </form>,
    );
    const box = screen.getByRole("textbox");
    expect(box).toHaveAttribute("name", "body");
    expect(screen.getByRole("button", { name: "보내기" })).toBeEnabled(); // attachments alone can go
    await userEvent.type(box, "내용");
    expect(new FormData(screen.getByTestId("f") as HTMLFormElement).get("body")).toBe("내용");
    vi.useFakeTimers();
    fireEvent.reset(screen.getByTestId("f"));
    act(() => void vi.runAllTimers());
    expect(box).toHaveValue("");
  });
});

describe("StreamingText", () => {
  it("shows what was there at once, catches up with what arrives, and reads finished sentences", () => {
    vi.useFakeTimers();
    const { rerender } = render(<StreamingText text="안녕하세요." streaming />);
    const visible = () => document.querySelector(".streaming-text > span")!.textContent;
    expect(visible()).toBe("안녕하세요.");
    expect(document.querySelector(".streaming-caret")).toBeInTheDocument();
    rerender(<StreamingText text="안녕하세요. 오늘은 날씨가 맑습니다. 내일은" streaming />);
    expect(visible()!.length).toBeLessThan(26);
    for (let i = 0; i < 30; i++) act(() => void vi.advanceTimersByTime(16));
    expect(visible()).toBe("안녕하세요. 오늘은 날씨가 맑습니다. 내일은");
    const log = screen.getByRole("log");
    expect(log).toHaveTextContent("");
    act(() => void vi.advanceTimersByTime(1100 - 30 * 16 + 500));
    // The finished sentence, not the unfinished one.
    expect(log).toHaveTextContent("오늘은 날씨가 맑습니다.");
    expect(log).not.toHaveTextContent("내일은");
    rerender(<StreamingText text="안녕하세요. 오늘은 날씨가 맑습니다. 내일은 비가 옵니다." streaming={false} />);
    act(() => void vi.advanceTimersByTime(100));
    expect(log).toHaveTextContent("내일은 비가 옵니다.");
    expect(document.querySelector(".streaming-caret")).toBeNull();
    for (let i = 0; i < 10; i++) act(() => void vi.advanceTimersByTime(16));
    act(() => void vi.advanceTimersByTime(5100));
    expect(log).toHaveTextContent("");
    expect(visible()).toBe("안녕하세요. 오늘은 날씨가 맑습니다. 내일은 비가 옵니다.");
  });

  it("under reduced motion the text shows as it comes", () => {
    document.documentElement.dataset.motion = "reduce";
    const { rerender } = render(<StreamingText text="a" streaming />);
    rerender(<StreamingText text="abcdefghijklmnopqrstuvwxyz" streaming />);
    expect(document.querySelector(".streaming-text > span")!.textContent).toBe("abcdefghijklmnopqrstuvwxyz");
    delete document.documentElement.dataset.motion;
  });
});

describe("MessageList", () => {
  beforeEach(() => installLayout({ scrollers: ["message-list-scroller"], lists: ["message-list-items"] }));
  afterEach(uninstallLayout);
  const scroller = () => document.querySelector<HTMLElement>(".message-list-scroller")!;
  const msgs = (n: number, from = 0): Msg[] => Array.from({ length: n }, (_, i) => ({ id: from + i, from: i % 3 ? "me" : "하나", text: `메시지 ${from + i}` }));

  function Chat({ initial = 30, onLoadOlder }: { initial?: number; onLoadOlder?: () => void }) {
    const [list, setList] = useState(() => msgs(initial, 100));
    const [typing, setTyping] = useState(false);
    return (
      <>
        <button onClick={() => setList((l) => [...l, { id: l.at(-1)!.id + 1, from: "하나", text: "새 소식" }])}>incoming</button>
        <button onClick={() => setList((l) => [...l, { id: l.at(-1)!.id + 1, from: "하나", text: "a" }, { id: l.at(-1)!.id + 2, from: "하나", text: "b" }])}>two</button>
        <button onClick={() => setList((l) => [...msgs(20, l[0]!.id - 20), ...l])}>older</button>
        <button onClick={() => setTyping((t) => !t)}>typing</button>
        <MessageList
          messages={list}
          getKey={(m) => m.id}
          announce={(m) => (m.from === "me" ? null : `${m.from}: ${m.text}`)}
          onLoadOlder={onLoadOlder}
          footer={typing ? <TypingIndicator names={["하나"]} /> : null}
        >
          {(m) => <Message side={m.from === "me" ? "sent" : "received"} author={m.from}>{m.text}</Message>}
        </MessageList>
      </>
    );
  }

  it("a log that opens at the newest message, and follows new ones while there", () => {
    render(<Chat />);
    const log = screen.getByRole("log", { name: "메시지" });
    expect(log).toHaveAttribute("aria-live", "off");
    expect(scroller().scrollTop).toBe(30 * 64 - 200);
    expect(screen.getByText("메시지 129")).toBeInTheDocument();
    fireEvent.click(screen.getByText("incoming"));
    expect(scroller().scrollTop).toBe(31 * 64 - 200);
    expect(screen.queryByRole("button", { name: /새 메시지|맨 아래로/ })).toBeNull();
    // A message that grows (a streamed answer) is followed too.
    measure({ 30: 200 });
    expect(scroller().scrollTop).toBe(30 * 64 + 200 - 200);
  });

  it("scrolled up: arrivals don't move the view and are counted on a button that goes back down", () => {
    render(<Chat />);
    act(() => {
      scroller().scrollTop = 300;
      fireEvent.scroll(scroller());
    });
    expect(screen.getByRole("button", { name: "맨 아래로" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("incoming"));
    fireEvent.click(screen.getByText("two"));
    expect(scroller().scrollTop).toBe(300);
    fireEvent.click(screen.getByRole("button", { name: "새 메시지 3개" }));
    expect(scroller().scrollTop).toBe(33 * 64 - 200);
    expect(screen.queryByRole("button", { name: /새 메시지/ })).toBeNull();
  });

  it("older messages load at the top without moving what is read", () => {
    const onLoadOlder = vi.fn();
    render(<Chat onLoadOlder={onLoadOlder} />);
    act(() => {
      scroller().scrollTop = 64;
      fireEvent.scroll(scroller());
    });
    expect(onLoadOlder).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("older"));
    expect(scroller().scrollTop).toBe(64 + 20 * 64);
  });

  it("announces arrivals: one by its text, several as a count; own sends not at all", () => {
    vi.useFakeTimers();
    render(<Chat />);
    const status = document.querySelector(".message-list > [role=status]")!;
    fireEvent.click(screen.getByText("incoming"));
    act(() => void vi.advanceTimersByTime(600));
    expect(status).toHaveTextContent("하나: 새 소식");
    fireEvent.click(screen.getByText("two"));
    act(() => void vi.advanceTimersByTime(600));
    expect(status).toHaveTextContent("새 메시지 2개");
  });

  it("the footer (typing) is in view while at the end", () => {
    render(<Chat />);
    const stick = vi.spyOn(scroller(), "scrollTop", "set");
    fireEvent.click(screen.getByText("typing"));
    expect(stick).toHaveBeenCalled();
  });
});
