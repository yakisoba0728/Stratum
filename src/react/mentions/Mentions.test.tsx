import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Field } from "../form/index.js";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { Mentions, type MentionOption } from "./Mentions.js";
import { findMention, parseMentions } from "./text.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const people: MentionOption[] = [
  { value: "김하나", description: "디자인" },
  { value: "이도윤", description: "프론트엔드" },
  { value: "박서준", description: "백엔드" },
  { value: "kim.dev", label: "Kim Dev", description: "Platform" },
];
const channels: MentionOption[] = [{ value: "디자인" }, { value: "배포" }];

const box = () => screen.getByRole("textbox") as HTMLTextAreaElement;
const list = () => document.querySelector<HTMLElement>(".mentions .combobox-list")!;
const isOpen = () => list().matches(":popover-open");
const shown = () => screen.queryAllByRole("option").map((o) => o.querySelector(".mentions-option")?.textContent);

describe("findMention", () => {
  it("the nearest prefix at a word's start, with no space before the caret", () => {
    expect(findMention("hi @ki", 6, ["@"])).toEqual({ trigger: "@", start: 3, query: "ki" });
    expect(findMention("@", 1, ["@"])).toEqual({ trigger: "@", start: 0, query: "" });
    expect(findMention("(@김", 3, ["@"])).toEqual({ trigger: "@", start: 1, query: "김" });
    expect(findMention("hi @ki there", 12, ["@"])).toBeNull(); // a space ended it
    expect(findMention("mail a@b.com", 12, ["@"])).toBeNull(); // inside a word: an email
    expect(findMention("@kim", 2, ["@"])).toEqual({ trigger: "@", start: 0, query: "k" }); // up to the caret
    expect(findMention("#ch @p", 3, ["@", "#"])).toEqual({ trigger: "#", start: 0, query: "ch" });
    expect(findMention("@@x", 3, ["@", "@@"])).toEqual({ trigger: "@@", start: 0, query: "x" }); // the longer prefix first
  });
});

describe("parseMentions", () => {
  it("every mention in a value, for each prefix; not emails", () => {
    expect(parseMentions("@김하나 님, #디자인 채널에 (a@b.com) 공유 (@이도윤)", ["@", "#"])).toEqual([
      { trigger: "@", value: "김하나", start: 0, end: 4 },
      { trigger: "#", value: "디자인", start: 8, end: 12 },
      { trigger: "@", value: "이도윤", start: 31, end: 35 },
    ]);
    expect(parseMentions("no mentions")).toEqual([]);
  });
});

describe("Mentions", () => {
  it("@ opens suggestions at the caret; the textarea points at the highlighted one", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" options={people} />);
    await user.type(box(), "안녕 @");
    expect(isOpen()).toBe(true);
    expect(shown()).toEqual(["김하나", "이도윤", "박서준", "Kim Dev"]);
    const t = box();
    expect(t.getAttribute("aria-autocomplete")).toBe("list");
    expect(t.getAttribute("aria-haspopup")).toBe("listbox");
    expect(t.getAttribute("aria-controls")).toBe(screen.getByRole("listbox", { name: "제안" }).id);
    expect(t.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0]!.id);
    expect(screen.getByRole("status").textContent).toBe("제안 4개");
  });

  it("filters as the name is typed, Korean initials too", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" options={people} />);
    await user.type(box(), "@ㄱㅎ");
    expect(shown()).toEqual(["김하나"]);
    await user.clear(box());
    await user.type(box(), "@이도");
    expect(shown()).toEqual(["이도윤"]);
    await user.clear(box());
    await user.type(box(), "@kim");
    expect(shown()).toEqual(["Kim Dev"]);
    await user.type(box(), "zz");
    expect(screen.getByText("맞는 항목이 없습니다")).toBeTruthy();
  });

  it("↓ and Enter insert the mention with a space, the caret after it; onSelect hears it", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onValueChange = vi.fn();
    render(<Mentions aria-label="댓글" options={people} onSelect={onSelect} onValueChange={onValueChange} />);
    await user.type(box(), "확인 부탁 @");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(box().value).toBe("확인 부탁 @이도윤 ");
    expect(box().selectionStart).toBe(box().value.length);
    expect(onSelect).toHaveBeenCalledWith(people[1], "@");
    expect(onValueChange).toHaveBeenLastCalledWith("확인 부탁 @이도윤 ");
    expect(isOpen()).toBe(false);
    // Enter with the list closed is a new line again.
    await user.keyboard("{Enter}");
    expect(box().value).toBe("확인 부탁 @이도윤 \n");
  });

  it("keys pressed right after the @, before the browser's queued toggle event: ↑ goes to the last, Enter picks", () => {
    // Browsers fire beforetoggle at once and queue toggle; held back here until the keys are in.
    const held: Event[] = [];
    const hold = (e: Event) => {
      e.stopImmediatePropagation();
      held.push(e);
    };
    window.addEventListener("toggle", hold, true);
    try {
      render(<Mentions aria-label="댓글" options={people} />);
      const t = box();
      t.focus();
      fireEvent.change(t, { target: { value: "@", selectionStart: 1, selectionEnd: 1 } });
      expect(isOpen()).toBe(true);
      expect(held).toHaveLength(1);
      fireEvent.keyDown(t, { key: "ArrowUp" });
      fireEvent.keyDown(t, { key: "Enter" });
      expect(t.value).toBe("@kim.dev ");
    } finally {
      window.removeEventListener("toggle", hold, true);
    }
  });

  it("a key pressed right after Escape, before the browser's queued toggle event, is the textarea's: ↓ doesn't reopen", () => {
    const hold = (e: Event) => {
      if ((e as Event & { newState: string }).newState !== "closed") return;
      e.stopImmediatePropagation();
    };
    window.addEventListener("toggle", hold, true);
    try {
      render(<Mentions aria-label="댓글" options={people} />);
      const t = box();
      t.focus();
      fireEvent.change(t, { target: { value: "@", selectionStart: 1, selectionEnd: 1 } });
      expect(isOpen()).toBe(true);
      fireEvent.keyDown(t, { key: "Escape" });
      expect(isOpen()).toBe(false);
      expect(fireEvent.keyDown(t, { key: "ArrowDown" })).toBe(true);
      expect(isOpen()).toBe(false);
    } finally {
      window.removeEventListener("toggle", hold, true);
    }
  });

  it("Tab inserts too; a mention typed in the middle of the text keeps what follows", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" options={people} defaultValue="님 확인" />);
    box().focus();
    box().setSelectionRange(0, 0);
    await user.keyboard("@박");
    await user.keyboard("{Tab}");
    expect(box().value).toBe("@박서준 님 확인");
    expect(document.activeElement).toBe(box());
  });

  it("a click on a suggestion inserts it and keeps focus in the textarea", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" options={people} />);
    await user.type(box(), "@");
    await user.click(screen.getByRole("option", { name: /김하나/ }));
    expect(box().value).toBe("@김하나 ");
    expect(document.activeElement).toBe(box());
  });

  it("Escape closes it until the caret leaves that mention; a new @ opens again", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" options={people} />);
    await user.type(box(), "@김");
    await user.keyboard("{Escape}");
    expect(isOpen()).toBe(false);
    await user.type(box(), "하");
    expect(isOpen()).toBe(false);
    await user.type(box(), " @");
    expect(isOpen()).toBe(true);
  });

  it("an email doesn't open it", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" options={people} />);
    await user.type(box(), "me@");
    expect(isOpen()).toBe(false);
  });

  it("several prefixes, a list for each", async () => {
    const user = userEvent.setup();
    render(<Mentions aria-label="댓글" prefix={["@", "#"]} options={{ "@": people, "#": channels }} />);
    await user.type(box(), "#");
    expect(shown()).toEqual(["디자인", "배포"]);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(box().value).toBe("#배포 ");
  });

  it("while an IME composes it doesn't open, and Enter is the IME's", () => {
    render(<Mentions aria-label="댓글" options={people} />);
    const t = box();
    act(() => t.focus());
    fireEvent.compositionStart(t);
    fireEvent.change(t, { target: { value: "@ㄱ", selectionStart: 2, selectionEnd: 2 } });
    expect(isOpen()).toBe(false);
    fireEvent.compositionEnd(t);
    expect(isOpen()).toBe(true);
    expect(shown()).toEqual(["김하나"]);
    // Composing again with the list open: it keeps filtering by the syllable being typed, Enter doesn't pick.
    fireEvent.compositionStart(t);
    fireEvent.change(t, { target: { value: "@기", selectionStart: 2, selectionEnd: 2 } });
    expect(shown()).toEqual(["김하나"]);
    fireEvent.keyDown(t, { key: "Enter", isComposing: true });
    fireEvent.keyDown(t, { key: "Enter", keyCode: 229 });
    expect(t.value).toBe("@기");
    fireEvent.compositionEnd(t);
    fireEvent.keyDown(t, { key: "Enter" });
    expect(t.value).toBe("@김하나 ");
  });

  it("async: loads after a pause, aborts the query it replaced, shows loading meanwhile", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const signals: AbortSignal[] = [];
    const loadOptions = vi.fn((q: string, _t: string, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<MentionOption[]>((resolve) => setTimeout(() => resolve(people.filter((p) => p.value.includes(q))), 300));
    });
    render(<Mentions aria-label="댓글" loadOptions={loadOptions} />);
    await user.type(box(), "@하");
    expect(screen.getByText("찾는 중…")).toBeTruthy();
    expect(screen.getByRole("listbox").getAttribute("aria-busy")).toBe("true");
    await act(async () => void vi.advanceTimersByTime(600));
    await waitFor(() => expect(shown()).toEqual(["김하나"]));
    // Only the last query was asked for: "@" alone was replaced before its pause ended.
    expect(loadOptions.mock.calls.map((c) => c[0])).toEqual(["하"]);
    await user.type(box(), "나");
    await act(async () => void vi.advanceTimersByTime(250));
    await user.type(box(), "x");
    expect(signals.at(-2)?.aborted).toBe(true);
    vi.useRealTimers();
  });

  it("onSearch + loading for options the app loads itself", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<Mentions aria-label="댓글" options={[]} loading onSearch={onSearch} />);
    await user.type(box(), "@ab");
    expect(onSearch.mock.calls.map((c) => c[0])).toEqual(["", "a", "ab"]);
    expect(screen.getByText("찾는 중…")).toBeTruthy();
  });

  it("a Field names it; it submits under name and a form reset brings back the first text", async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="f">
        <Field label="메모" description="동료를 @로 부르세요">
          <Mentions name="memo" options={people} defaultValue="초안" />
        </Field>
      </form>,
    );
    const t = screen.getByRole("textbox", { name: "메모" }) as HTMLTextAreaElement;
    expect(t.getAttribute("aria-describedby")).toContain(screen.getByText("동료를 @로 부르세요").id);
    await user.type(t, " @김{Enter}");
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(new FormData(form).get("memo")).toBe("초안 @김하나 ");
    act(() => form.reset());
    await waitFor(() => expect(t.value).toBe("초안"));
  });

  it("English from LocaleProvider; renders on the server", () => {
    render(
      <LocaleProvider locale="en">
        <Mentions aria-label="Note" options={people} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("listbox", { hidden: true }).getAttribute("aria-label")).toBe("Suggestions");
    expect(renderToString(<Mentions aria-label="댓글" options={people} name="c" />)).toContain('aria-autocomplete="list"');
  });
});
