import { useState } from "react";
import { Button, Field, Kbd, RichTextEditor, sanitizeHtml, type RichTextTool } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, Section } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const TOOLSETS: Record<string, (RichTextTool | "|")[] | false | undefined> = {
  full: undefined,
  compact: ["bold", "italic", "code", "link", "|", "bulletList"],
  none: false,
};

const controls = {
  tools: ctl.radio("tools", ["full", "compact", "none"], "full", { description: tr("툴바 구성(없어도 단축키·Markdown은 됩니다).", "The toolbar (shortcuts and Markdown work without one).") }),
  inputRules: ctl.bool("inputRules", true, { description: tr("## · - · **굵게** 같은 Markdown 입력.", "Markdown as you type: ##, -, **bold**.") }),
  maxLength: ctl.bool("maxLength", false, { description: tr("300자 제한과 글자 수.", "A 300-character limit with a count.") }),
  readOnly: ctl.bool("readOnly", false),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

const START = tr(
  "<h2>출시 노트</h2><p>이번 판에서는 <strong>검색</strong>이 빨라지고, 설정 화면이 <em>한 장</em>으로 합쳐졌습니다.</p><ul><li><p>목록에서 Tab으로 들여쓰기</p></li><li><p><code>⌘K</code>로 링크</p></li></ul>",
  "<h2>Release notes</h2><p>This release makes <strong>search</strong> faster and folds settings into <em>one page</em>.</p><ul><li><p>Tab indents in a list</p></li><li><p><code>⌘K</code> for a link</p></li></ul>",
);

const DIRTY = `<p style="font-weight:700" onclick="steal()">${tr("굵은 글", "Bold text")}</p><script>alert(1)</script><a href="javascript:alert(1)">${tr("링크", "link")}</a><img src="x" onerror="alert(1)"><h1>${tr("제목", "Title")}</h1>`;

function Comment() {
  const [draft, setDraft] = useState("");
  const [posted, setPosted] = useState<string[]>([]);
  return (
    <div className="grid w-full max-w-lg gap-3">
      {posted.map((html, i) => (
        <div key={i} className="rte-content rounded-md bg-surface-1" style={{ minHeight: 0 }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
      ))}
      <RichTextEditor
        aria-label={tr("댓글", "Comment")}
        value={draft}
        onValueChange={setDraft}
        tools={["bold", "italic", "code", "link", "|", "bulletList"]}
        placeholder={tr("댓글 쓰기", "Write a comment")}
        minHeight={64}
        toolbarEnd={
          <Button size="sm" variant="primary" disabled={!draft} onMouseDown={(e) => e.preventDefault()} onClick={() => (setPosted((p) => [...p, draft]), setDraft(""))}>
            {tr("댓글 달기", "Comment")}
          </Button>
        }
      />
    </div>
  );
}

function Shortcuts() {
  const rows: [string, string][] = [
    ["Mod+B", tr("굵게", "Bold")], ["Mod+I", tr("기울임", "Italic")], ["Mod+U", tr("밑줄", "Underline")], ["Mod+Shift+X", tr("취소선", "Strikethrough")],
    ["Mod+E", tr("인라인 코드", "Inline code")], ["Mod+K", tr("링크", "Link")], ["Mod+Alt+2", tr("제목 2", "Heading 2")], ["Mod+Alt+3", tr("제목 3", "Heading 3")],
    ["Mod+Alt+0", tr("본문", "Paragraph")], ["Mod+Shift+8", tr("글머리 기호 목록", "Bulleted list")], ["Mod+Shift+7", tr("번호 목록", "Numbered list")],
    ["Mod+Shift+9", tr("인용", "Quote")], ["Mod+Z", tr("실행 취소", "Undo")], ["Mod+Shift+Z", tr("다시 실행(Windows는 Ctrl+Y도)", "Redo (also Ctrl+Y on Windows)")],
    ["Tab", tr("목록 항목 들여쓰기(Shift+Tab 내어쓰기)", "Indent a list item (Shift+Tab: outdent)")], ["Escape", tr("다음 Tab은 편집기 밖으로", "The next Tab leaves the editor")],
    ["Shift+Enter", tr("줄 바꿈(새 문단 없이)", "Line break (no new paragraph)")],
  ];
  const md: [string, string][] = [
    ["## ", tr("제목 2 (### 는 제목 3)", "Heading 2 (### for heading 3)")], ["- ", tr("글머리 기호 목록", "Bulleted list")], ["1. ", tr("번호 목록", "Numbered list")],
    ["> ", tr("인용", "Quote")], ["```", tr("코드 블록", "Code block")], ["---", tr("구분선", "Divider")],
    ["**굵게**", tr("굵게", "Bold")], ["*기울임* · _기울임_", tr("기울임", "Italic")], ["~~취소~~", tr("취소선", "Strikethrough")], ["`코드`", tr("인라인 코드", "Inline code")],
  ];
  return (
    <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
      <table className="table table-compact">
        <caption className="sr-only">{tr("단축키", "Shortcuts")}</caption>
        <thead><tr><th scope="col">{tr("키", "Keys")}</th><th scope="col">{tr("동작", "Action")}</th></tr></thead>
        <tbody>{rows.map(([k, a]) => <tr key={k}><td><Kbd keys={k} /></td><td>{a}</td></tr>)}</tbody>
      </table>
      <table className="table table-compact">
        <caption className="sr-only">{tr("Markdown 입력 규칙", "Markdown input rules")}</caption>
        <thead><tr><th scope="col">{tr("입력", "Type")}</th><th scope="col">{tr("결과", "Result")}</th></tr></thead>
        <tbody>{md.map(([k, a]) => <tr key={k}><td><code>{k}</code></td><td>{a}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export default function RichTextEditorPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "글을 고르고 툴바나 단축키로 서식을 겁니다. 줄 처음에 ## · - · 1. · > 를 쓰거나 **굵게** 처럼 감싸도 됩니다. 한글을 조합하는 동안에는 규칙·단축키가 끼어들지 않습니다.",
          "Select text and format it from the toolbar or with shortcuts, or type Markdown: ##, -, 1. or > at a line's start, **bold** around words. Nothing fires while an IME is composing.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full max-w-2xl">
              <RichTextEditor
                key={`${v.tools}`}
                aria-label={tr("출시 노트", "Release notes")}
                defaultValue={START}
                tools={TOOLSETS[v.tools]}
                inputRules={v.inputRules}
                maxLength={v.maxLength ? 300 : undefined}
                readOnly={v.readOnly}
                disabled={v.disabled}
                maxHeight={420}
              />
            </div>
          </Dir>
        )}
        code={(v) => snippet(["RichTextEditor"], dirCode(v.rtl, jsx("RichTextEditor", {
          "aria-label": tr("출시 노트", "Release notes"), value: raw("html"), onValueChange: raw("setHtml"),
          tools: v.tools === "full" ? undefined : v.tools === "none" ? raw("false") : raw('["bold", "italic", "code", "link", "|", "bulletList"]'),
          inputRules: v.inputRules ? undefined : raw("false"), maxLength: v.maxLength ? 300 : undefined,
          readOnly: v.readOnly, disabled: unless(v.disabled, false), maxHeight: 420,
        })))}
      />

      <Examples>
        <Example
          title={tr("폼과 Field", "In a form, with a Field")}
          description={tr("name으로 HTML을 보내고, 폼을 초기화하면 처음 글로 돌아갑니다. Field의 레이블·설명·오류를 받고, 비어 있거나 maxLength를 넘으면 제출을 막습니다.", "It submits its HTML under name and goes back to its first text on a form reset. It takes the Field's label, description and error, and blocks the submit while empty or over maxLength.")}
          code={`<form action="/posts" method="post">
  <Field label="${tr("본문", "Body")}" required description="${tr("Markdown으로도 쓸 수 있습니다.", "Markdown works too.")}">
    <RichTextEditor name="body" maxLength={2000} placeholder="${tr("무엇을 바꿨나요?", "What changed?")}" />
  </Field>
  <Button type="submit" variant="primary">${tr("올리기", "Post")}</Button>
</form>`}
        >
          <form className="grid w-full max-w-lg gap-3" onSubmit={(e) => e.preventDefault()}>
            <Field label={tr("본문", "Body")} required description={tr("Markdown으로도 쓸 수 있습니다.", "Markdown works too.")}>
              <RichTextEditor name="body" maxLength={2000} placeholder={tr("무엇을 바꿨나요?", "What changed?")} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="reset" variant="transparent">{tr("처음으로", "Reset")}</Button>
              <Button type="submit" variant="primary">{tr("올리기", "Post")}</Button>
            </div>
          </form>
        </Example>

        <Example
          title={tr("댓글 상자", "A comment box")}
          description={tr("도구를 줄이고 toolbarEnd에 보내기 버튼을 둡니다. 보낸 HTML은 sanitizeHtml로 같은 허용 목록을 거쳐 보여 줍니다.", "Fewer tools, and a send button in toolbarEnd. Sent HTML is shown through sanitizeHtml, the same allowlist.")}
          code={`<RichTextEditor
  aria-label="${tr("댓글", "Comment")}"
  value={draft}
  onValueChange={setDraft}
  tools={["bold", "italic", "code", "link", "|", "bulletList"]}
  minHeight={64}
  toolbarEnd={<Button size="sm" variant="primary" onClick={send}>${tr("댓글 달기", "Comment")}</Button>}
/>`}
        >
          <Comment />
        </Example>

        <Example
          title={tr("붙여넣기와 값 정리", "Paste and stored values")}
          description={tr("붙여넣은 HTML, 바깥에서 넣은 value, sanitizeHtml은 모두 같은 허용 목록을 거칩니다: 문단·제목 2–3·목록·인용·코드·구분선과 굵게·기울임·밑줄·취소선·코드·링크(http·https·mailto·tel·상대 주소)만 남고, script·style·iframe·on* 속성·javascript: 주소·style은 모두 사라집니다.", "Pasted HTML, a value set from outside and sanitizeHtml all go through one allowlist: paragraphs, headings 2–3, lists, quotes, code, dividers, and bold, italic, underline, strikethrough, code and links (http, https, mailto, tel, relative). Scripts, styles, iframes, on* handlers, javascript: links and style attributes are gone.")}
          code={`sanitizeHtml(${JSON.stringify(DIRTY)})
// → ${JSON.stringify(sanitizeHtmlSafe(DIRTY))}`}
        >
          <code className="block w-full overflow-x-auto rounded-md bg-surface-1 p-3 text-sm">{sanitizeHtmlSafe(DIRTY)}</code>
        </Example>
      </Examples>

      <Section title={tr("키보드", "Keyboard")} description={tr("⌘는 Windows·Linux에서 Ctrl입니다. 한글·일본어를 조합하는 동안에는 아무것도 끼어들지 않습니다.", "⌘ is Ctrl on Windows and Linux. Nothing fires while an IME is composing.")}>
        <Shortcuts />
      </Section>

      <Props>
        <PropsTable
          title="RichTextEditor"
          note={tr("id·aria-label·aria-labelledby·aria-describedby는 role=\"textbox\"인 편집 영역으로, 나머지 네이티브 속성은 바깥 상자로 갑니다.", "id, aria-label, aria-labelledby and aria-describedby go to the editing area (role=\"textbox\"); other native attributes go to the outer box.")}
          rows={[
            { name: "value · defaultValue", type: "string", default: '""', description: tr("HTML(제어/비제어). 들어온 값은 허용 목록으로 정리되고, 비면 \"\".", "HTML (controlled or not). Whatever comes in is cleaned to the allowlist; empty is \"\".") },
            { name: "onValueChange", type: "(html: string) => void", description: tr("글이 바뀔 때마다 정리된 HTML.", "The cleaned HTML on every change.") },
            { name: "tools", type: '(RichTextTool | "|")[] | false', default: "defaultRichTextTools", description: tr("툴바 도구와 순서, \"|\"는 묶음 사이. false면 툴바 없음.", "The toolbar's tools in order, \"|\" between groups; false for none.") },
            { name: "toolbarEnd", type: "ReactNode", description: tr("툴바 끝의 컨트롤(보내기·메뉴).", "Controls at the toolbar's end (send, a menu).") },
            { name: "inputRules", type: "boolean", default: "true", description: tr("Markdown 입력 규칙.", "Markdown input rules.") },
            { name: "placeholder", type: "string", description: tr("비었을 때 보이는 글.", "Shown while empty.") },
            { name: "maxLength · showCount", type: "number · boolean", description: tr("보이는 글자 수 제한(넘으면 유효하지 않음)과 글자 수 표시(maxLength가 있으면 기본으로 켜짐).", "A limit on the characters a reader sees (going over makes it invalid) and the count (on by default with maxLength).") },
            { name: "minHeight · maxHeight", type: "number | string", description: tr("편집 영역 높이. 그 사이에서 늘고, 넘으면 스크롤.", "The editing area's height: it grows between them, then scrolls.") },
            { name: "name · form", type: "string", description: tr("폼으로 HTML을 보낼 이름과 폼 id.", "The name the HTML is submitted under, and a form id.") },
            { name: "required · disabled · readOnly", type: "boolean", description: tr("필수 / 비활성 / 읽기 전용(툴바 없음, 선택·복사는 됨).", "Required / disabled / read-only (no toolbar; text can still be selected and copied).") },
            { name: "autoFocus", type: "boolean", description: tr("처음 그릴 때 포커스.", "Focus on first render.") },
            { name: "labels", type: "Partial<messages.richTextEditor>", description: tr("도구 이름·힌트·링크 팝오버·글자 수 문구 바꾸기.", "Replace tool names, the hint, the link popover's text or the count.") },
            { name: "handleRef", type: "Ref<RichTextEditorHandle>", description: tr("focus, run(command), insert({ html | text }), undo, redo, getHTML, getText.", "focus, run(command), insert({ html | text }), undo, redo, getHTML, getText.") },
          ]}
        />
        <PropsTable
          title="sanitizeHtml · safeHref"
          rows={[
            { name: "sanitizeHtml(html)", type: "(html: string) => string", description: tr("편집기와 같은 허용 목록으로 정리한 HTML. 저장된 글을 보여 줄 때. DOM이 있어야 합니다(브라우저·jsdom).", "HTML cleaned to the editor's allowlist, for showing stored text. Needs a DOM (a browser or jsdom).") },
            { name: "safeHref(href)", type: "(href) => string | null", description: tr("http·https·mailto·tel·상대 주소면 그대로, 아니면 null.", "The address if it is http, https, mailto, tel or relative; else null.") },
          ]}
        />
      </Props>
    </>
  );
}

/** sanitizeHtml needs a DOM: the site renders on the client, but stay safe if a page is ever prerendered. */
function sanitizeHtmlSafe(html: string) {
  return typeof document === "undefined" ? "" : sanitizeHtml(html);
}
