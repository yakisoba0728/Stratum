import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Field } from "../form/Field.js";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { normalizeHref, RichTextEditor, type RichTextEditorHandle } from "./RichTextEditor.js";

beforeAll(installPopoverShim);

const editor = () => screen.getByRole("textbox");

/** Selects `text` in the editor (its first text node that has it), or puts the caret after it with `caret`. */
function select(text: string, caret = false) {
  const el = editor();
  const walker = document.createTreeWalker(el, 4);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const i = (n as Text).data.indexOf(text);
    if (i < 0) continue;
    act(() => {
      el.focus();
      if (caret) getSelection()!.collapse(n, i + text.length);
      else getSelection()!.setBaseAndExtent(n!, i, n!, i + text.length);
      document.dispatchEvent(new Event("selectionchange"));
    });
    return;
  }
  throw new Error(`no "${text}" in the editor`);
}
function caretAtEnd() {
  const el = editor();
  act(() => {
    el.focus();
    const blocks = el.querySelectorAll("p, h2, h3, pre");
    const last = blocks[blocks.length - 1]!;
    const t = [...last.childNodes].reverse().find((n) => n.nodeType === 3) as Text | undefined;
    if (t) getSelection()!.collapse(t, t.length);
    else getSelection()!.collapse(last, 0);
    document.dispatchEvent(new Event("selectionchange"));
  });
}
/** Types as a browser does: the text goes into the DOM at the caret, then an `input` event says what happened. */
function typeText(text: string, composing = false) {
  const el = editor();
  for (const ch of text) {
    act(() => {
      const sel = getSelection()!;
      const r = sel.getRangeAt(0);
      if (r.startContainer.nodeType === 3) {
        const t = r.startContainer as Text, at = r.startOffset;
        t.insertData(at, ch);
        sel.collapse(t, at + 1);
      } else {
        const t = document.createTextNode(ch);
        const br = r.startContainer.childNodes[r.startOffset];
        r.startContainer.insertBefore(t, br?.nodeName === "BR" ? br : (br ?? null));
        if (br?.nodeName === "BR") br.remove();
        sel.collapse(t, 1);
      }
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: composing ? "insertCompositionText" : "insertText", data: ch, isComposing: composing }));
    });
  }
}
const key = (init: KeyboardEventInit & { keyCode?: number }) => fireEvent.keyDown(editor(), init);

describe("RichTextEditor", () => {
  it("is a multi-line textbox named by its Field, with a formatting toolbar of toggles", () => {
    render(
      <Field label="본문">
        <RichTextEditor defaultValue="<p>안녕</p>" />
      </Field>,
    );
    const box = editor();
    expect(box.getAttribute("aria-multiline")).toBe("true");
    expect(box.getAttribute("contenteditable")).toBe("true");
    expect(box.getAttribute("aria-labelledby")).toBe(screen.getByText("본문").id);
    expect(screen.getByRole("toolbar", { name: "서식" }).getAttribute("aria-controls")).toBe(box.id);
    expect(screen.getByRole("button", { name: "굵게" }).getAttribute("aria-pressed")).toBe("false");
    expect(box.innerHTML).toBe("<p>안녕</p>");
    // The hint (Markdown, Tab, Esc) describes it.
    expect(box.getAttribute("aria-describedby")).toContain(document.getElementById(box.getAttribute("aria-describedby")!.split(" ").pop()!)!.id);
  });

  it("cleans the value it is given: no script, no handler, no javascript: link", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue={'<p onclick="x()">a<script>bad()</script><a href="javascript:alert(1)">b</a><a href="https://ok.dev">c</a></p><img src=x onerror="bad()">'} onValueChange={onValueChange} />);
    expect(editor().innerHTML).toBe('<p>ab<a href="https://ok.dev">c</a></p>');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("Ctrl+B bolds the selection, reports the HTML, and presses the toolbar's Bold", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>hello world</p>" onValueChange={onValueChange} />);
    select("world");
    key({ key: "b", code: "KeyB", ctrlKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith("<p>hello <strong>world</strong></p>");
    expect(screen.getByRole("button", { name: "굵게" }).getAttribute("aria-pressed")).toBe("true");
    key({ key: "b", code: "KeyB", ctrlKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith("<p>hello world</p>");
  });

  it("a toolbar toggle formats the selection without taking focus from the editor", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>hello world</p>" onValueChange={onValueChange} />);
    select("hello");
    const italic = screen.getByRole("button", { name: "기울임" });
    expect(fireEvent.mouseDown(italic)).toBe(false); // prevented: the editor keeps focus and selection
    fireEvent.click(italic);
    expect(onValueChange).toHaveBeenLastCalledWith("<p><em>hello</em> world</p>");
    fireEvent.click(screen.getByRole("button", { name: "제목 2" }));
    expect(onValueChange).toHaveBeenLastCalledWith("<h2><em>hello</em> world</h2>");
    fireEvent.click(screen.getByRole("button", { name: "글머리 기호 목록" }));
    expect(onValueChange).toHaveBeenLastCalledWith("<ul><li><p><em>hello</em> world</p></li></ul>");
  });

  it("while an IME composes: no shortcut, no Enter split, no Markdown rule", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>가</p>" onValueChange={onValueChange} />);
    select("가");
    const box = editor();
    fireEvent.compositionStart(box);
    expect(key({ key: "b", code: "KeyB", ctrlKey: true, isComposing: true })).toBe(true); // not prevented
    expect(key({ key: "Enter", code: "Enter", isComposing: true })).toBe(true);
    expect(key({ key: "Process", keyCode: 229, ctrlKey: true })).toBe(true);
    caretAtEnd();
    typeText(" ## ", true);
    expect(box.innerHTML).toBe("<p>가 ## </p>");
    fireEvent.compositionEnd(box);
    expect(onValueChange).toHaveBeenLastCalledWith("<p>가 ## </p>");
    expect(box.querySelector("strong, h2")).toBeNull();
    // Composition over: the shortcut works again.
    select("가");
    key({ key: "b", code: "KeyB", ctrlKey: true });
    expect(box.querySelector("strong")?.textContent).toBe("가");
  });

  it("Markdown as you type, each rule one undo step", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" onValueChange={onValueChange} />);
    caretAtEnd();
    typeText("## ");
    expect(editor().innerHTML).toBe("<h2><br></h2>");
    typeText("Title");
    expect(onValueChange).toHaveBeenLastCalledWith("<h2>Title</h2>");
    key({ key: "z", code: "KeyZ", ctrlKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith("<h2></h2>");
    key({ key: "z", code: "KeyZ", ctrlKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith("<p>## </p>");
    key({ key: "y", code: "KeyY", ctrlKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith("<h2></h2>");
    key({ key: "z", code: "KeyZ", ctrlKey: true, shiftKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith("<h2>Title</h2>");
  });

  it("inline rules: **bold** and `code`, typing after them is plain", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" onValueChange={onValueChange} />);
    caretAtEnd();
    typeText("**굵게** 그리고 `x` 끝");
    expect(onValueChange).toHaveBeenLastCalledWith("<p><strong>굵게</strong> 그리고 <code>x</code> 끝</p>");
  });

  it("inputRules={false} leaves Markdown as text", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" inputRules={false} onValueChange={onValueChange} />);
    caretAtEnd();
    typeText("- **a**");
    expect(onValueChange).toHaveBeenLastCalledWith("<p>- **a**</p>");
  });

  it("the undo and redo buttons follow the history", () => {
    render(<RichTextEditor aria-label="본문" defaultValue="<p>a</p>" />);
    const undo = screen.getByRole("button", { name: "실행 취소" }) as HTMLButtonElement;
    const redo = screen.getByRole("button", { name: "다시 실행" }) as HTMLButtonElement;
    expect(undo.disabled).toBe(true);
    caretAtEnd();
    typeText("b");
    expect(undo.disabled).toBe(false);
    fireEvent.click(undo);
    expect(editor().innerHTML).toBe("<p>a</p>");
    expect(redo.disabled).toBe(false);
    fireEvent.click(redo);
    expect(editor().innerHTML).toBe("<p>ab</p>");
  });

  it("the browser's own undo and formatting (beforeinput) go through the editor", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>a</p>" onValueChange={onValueChange} />);
    caretAtEnd();
    typeText("b");
    const undo = new InputEvent("beforeinput", { inputType: "historyUndo", cancelable: true, bubbles: true });
    act(() => void editor().dispatchEvent(undo));
    expect(undo.defaultPrevented).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith("<p>a</p>");
    select("a");
    const color = new InputEvent("beforeinput", { inputType: "formatFontColor", cancelable: true, bubbles: true });
    act(() => void editor().dispatchEvent(color));
    expect(color.defaultPrevented).toBe(true);
    const bold = new InputEvent("beforeinput", { inputType: "formatBold", cancelable: true, bubbles: true });
    act(() => void editor().dispatchEvent(bold));
    expect(onValueChange).toHaveBeenLastCalledWith("<p><strong>a</strong></p>");
  });

  it("paste is cleaned against the allowlist", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>x</p>" onValueChange={onValueChange} />);
    caretAtEnd();
    const html = '<meta charset="utf-8"><p style="font-weight:700" onclick="x()">hi <script>bad()</script><a href="javascript:alert(1)">l</a><iframe src="//evil"></iframe></p>';
    const prevented = !fireEvent.paste(editor(), { clipboardData: { getData: (t: string) => (t === "text/html" ? html : "hi l") } });
    expect(prevented).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith("<p>x<strong>hi l</strong></p>");
    expect(editor().querySelector("script, iframe, [onclick], [style]")).toBeNull();
  });

  it("Enter splits, Shift+Enter breaks the line, Tab nests a list item; Esc then Tab leaves", () => {
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<ul><li><p>a</p></li><li><p>b</p></li></ul>" onValueChange={onValueChange} />);
    select("b", true);
    expect(key({ key: "Tab", code: "Tab" })).toBe(false);
    expect(onValueChange).toHaveBeenLastCalledWith("<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>");
    expect(key({ key: "Tab", code: "Tab", shiftKey: true })).toBe(false);
    expect(onValueChange).toHaveBeenLastCalledWith("<ul><li><p>a</p></li><li><p>b</p></li></ul>");
    key({ key: "Escape", code: "Escape" });
    expect(key({ key: "Tab", code: "Tab" })).toBe(true); // not taken: focus moves on
    select("b", true);
    key({ key: "Enter", code: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith("<ul><li><p>a</p></li><li><p>b</p></li><li><p></p></li></ul>");
    key({ key: "Enter", code: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith("<ul><li><p>a</p></li><li><p>b</p></li></ul><p></p>");
    typeText("c");
    key({ key: "Enter", code: "Enter", shiftKey: true });
    typeText("d");
    expect(onValueChange).toHaveBeenLastCalledWith("<ul><li><p>a</p></li><li><p>b</p></li></ul><p>c<br>d</p>");
    // Outside a list Tab isn't trapped.
    expect(key({ key: "Tab", code: "Tab" })).toBe(true);
  });

  it("the link popover inside a form: no form of its own; Enter applies and never submits the form around", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <RichTextEditor aria-label="본문" name="body" defaultValue="<p>see docs</p>" />
      </form>,
    );
    select("docs");
    key({ key: "k", code: "KeyK", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: "링크" });
    expect(dialog.querySelector("form")).toBeNull();
    const url = screen.getByRole("textbox", { name: "주소" });
    await waitFor(() => expect(document.activeElement).toBe(url));
    await user.type(url, "javascript:alert(1){Enter}");
    expect(dialog.textContent).toContain("http·https·mailto·tel");
    await user.clear(url);
    await user.type(url, "example.com{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(editor().querySelector("a")).toHaveAttribute("href", "https://example.com");
  });

  it("the link popover: Ctrl+K, a bare host gets https://, unsafe addresses are refused, a link can be removed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>see docs</p>" onValueChange={onValueChange} />);
    select("docs");
    key({ key: "k", code: "KeyK", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: "링크" });
    const url = screen.getByRole("textbox", { name: "주소" });
    await waitFor(() => expect(document.activeElement).toBe(url));
    await user.type(url, "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "적용" }));
    expect(dialog.textContent).toContain("http·https·mailto·tel");
    await user.clear(url);
    await user.type(url, "example.com/docs");
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith('<p>see <a href="https://example.com/docs">docs</a></p>');
    expect(document.activeElement).toBe(editor());
    // Again in the link: it opens with the address and can take it off.
    select("doc", true);
    key({ key: "k", code: "KeyK", ctrlKey: true });
    expect((screen.getByRole("textbox", { name: "주소" }) as HTMLInputElement).value).toBe("https://example.com/docs");
    await user.click(screen.getByRole("button", { name: "링크 없애기" }));
    expect(onValueChange).toHaveBeenLastCalledWith("<p>see docs</p>");
  });

  it("a caret with no selection: the link popover asks for the text too", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>go</p>" onValueChange={onValueChange} />);
    caretAtEnd();
    typeText(" ");
    key({ key: "k", code: "KeyK", ctrlKey: true });
    await user.type(await screen.findByRole("textbox", { name: "주소" }), "mailto:a@b.dev");
    await user.type(screen.getByRole("textbox", { name: "표시할 글자" }), "메일");
    await user.click(screen.getByRole("button", { name: "적용" }));
    expect(onValueChange).toHaveBeenLastCalledWith('<p>go <a href="mailto:a@b.dev">메일</a></p>');
  });

  it("submits its HTML under `name`; a form reset brings back the first value", async () => {
    render(
      <form data-testid="f">
        <RichTextEditor aria-label="본문" name="body" defaultValue="<p>a</p>" />
      </form>,
    );
    caretAtEnd();
    typeText("b");
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(new FormData(form).get("body")).toBe("<p>ab</p>");
    act(() => form.reset());
    await waitFor(() => expect(editor().innerHTML).toBe("<p>a</p>"));
    expect(new FormData(form).get("body")).toBe("<p>a</p>");
    expect((screen.getByRole("button", { name: "실행 취소" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("required in a Field: an empty editor fails the form with its message and takes focus", async () => {
    render(
      <form data-testid="f">
        <Field label="내용" required>
          <RichTextEditor />
        </Field>
      </form>,
    );
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(editor().getAttribute("aria-required")).toBe("true");
    act(() => void form.checkValidity());
    expect(await screen.findByText("내용을 입력하세요.")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(editor()));
    expect(editor().getAttribute("aria-invalid")).toBe("true");
  });

  it("counts characters; over maxLength it is invalid", () => {
    render(<RichTextEditor aria-label="본문" defaultValue="<p>abcd</p>" maxLength={5} />);
    expect(screen.getByText("4 / 5자")).toBeTruthy();
    caretAtEnd();
    typeText("ef");
    expect(screen.getByText("6 / 5자").getAttribute("data-tone")).toBe("danger");
    expect(editor().getAttribute("aria-invalid")).toBe("true");
    const input = document.querySelector<HTMLInputElement>(".rte-value")!;
    expect(input.validationMessage).toBe("5자를 넘었습니다. 1자를 줄이세요.");
  });

  it("read-only: not editable, no toolbar; disabled: toolbar off, not focusable", () => {
    const { rerender } = render(<RichTextEditor aria-label="본문" defaultValue="<p>a</p>" readOnly />);
    expect(editor().getAttribute("contenteditable")).toBe("false");
    expect(editor().getAttribute("aria-readonly")).toBe("true");
    expect(screen.queryByRole("toolbar")).toBeNull();
    rerender(<RichTextEditor aria-label="본문" defaultValue="<p>a</p>" disabled />);
    expect(editor().getAttribute("aria-disabled")).toBe("true");
    expect(editor().hasAttribute("tabindex")).toBe(false);
    expect((screen.getByRole("button", { name: "굵게" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("controlled: a new value from outside replaces the document; a change the parent refuses is undone", () => {
    function Controlled({ accept }: { accept: boolean }) {
      const [v, setV] = useState("<p>one</p>");
      return (
        <>
          <RichTextEditor aria-label="본문" value={v} onValueChange={(n) => accept && setV(n)} />
          <button onClick={() => setV("<h2>two</h2>")}>set</button>
          <output>{v}</output>
        </>
      );
    }
    const { unmount } = render(<Controlled accept />);
    caretAtEnd();
    typeText("!");
    expect(screen.getByRole("status").textContent).toBe("<p>one!</p>");
    fireEvent.click(screen.getByRole("button", { name: "set" }));
    expect(editor().innerHTML).toBe("<h2>two</h2>");
    unmount();
    render(<Controlled accept={false} />);
    caretAtEnd();
    typeText("!");
    expect(editor().innerHTML).toBe("<p>one</p>");
  });

  it("handleRef runs commands and reads the value", () => {
    const ref = createRef<RichTextEditorHandle>();
    render(<RichTextEditor aria-label="본문" defaultValue="<p>a</p><p>b</p>" handleRef={ref} />);
    select("b");
    act(() => ref.current!.run("quote"));
    expect(ref.current!.getHTML()).toBe("<p>a</p><blockquote><p>b</p></blockquote>");
    act(() => ref.current!.insert({ html: "<b>!</b>" }));
    expect(ref.current!.getHTML()).toBe("<p>a</p><blockquote><p><strong>!</strong></p></blockquote>");
    expect(ref.current!.getText()).toBe("a\n!");
  });

  it("a custom toolbar, extra controls at its end, and overridden labels", () => {
    render(<RichTextEditor aria-label="본문" tools={["bold", "|", "undo"]} toolbarEnd={<button>저장</button>} labels={{ bold: "진하게" }} />);
    expect(screen.getByRole("button", { name: "진하게" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "기울임" })).toBeNull();
    expect(screen.getByRole("toolbar").querySelectorAll('[role="separator"]').length).toBe(1);
    expect(screen.getByRole("button", { name: "저장" })).toBeTruthy();
  });

  it("English from LocaleProvider; shortcuts in the tool titles", () => {
    render(
      <LocaleProvider locale="en">
        <RichTextEditor />
      </LocaleProvider>,
    );
    expect(screen.getByRole("textbox", { name: "Text" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bold" }).getAttribute("title")).toBe("Bold (Ctrl+B)");
  });

  it("renders on the server without a DOM (empty until it hydrates)", () => {
    const html = renderToString(<RichTextEditor aria-label="본문" defaultValue="<p>x</p>" name="b" maxLength={10} />);
    expect(html).toContain('role="textbox"');
    expect(html).toMatch(/contenteditable="true"/i);
    expect(html).toContain("1 / 10자");
  });
});

describe("normalizeHref", () => {
  it("adds https:// to a bare host and refuses what safeHref refuses", () => {
    expect(normalizeHref("example.com")).toBe("https://example.com");
    expect(normalizeHref("sub.예시.한국/경로?q=1")).toBe("https://sub.예시.한국/경로?q=1");
    expect(normalizeHref("/docs#a")).toBe("/docs#a");
    expect(normalizeHref("mailto:a@b.dev")).toBe("mailto:a@b.dev");
    expect(normalizeHref("  ")).toBeNull();
    expect(normalizeHref("javascript:alert(1)")).toBeNull();
    expect(normalizeHref("data:text/html,x")).toBeNull();
  });
});
