import { useRef } from "react";
import { TableOfContents } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const sections = () => [
  { h: tr("시작하기", "Getting started"), subs: [] as string[] },
  { h: tr("프로젝트 만들기", "Create a project"), subs: [tr("템플릿 고르기", "Pick a template"), tr("권한 정하기", "Set permissions")] },
  { h: tr("작업 관리", "Manage tasks"), subs: [tr("담당자와 마감", "Owners and due dates")] },
  { h: tr("연동", "Integrations"), subs: [] },
  { h: tr("결제", "Billing"), subs: [tr("영수증 받기", "Receipts")] },
];

const para = () =>
  tr(
    "설정 화면의 오른쪽 위에서 바꿉니다. 바꾼 내용은 바로 저장되고 팀원에게도 곧 보입니다. 되돌리려면 기록 탭에서 이전 상태를 고릅니다.",
    "Change it from the top right of the settings screen. Changes save at once and soon show for the whole team. To undo, pick an earlier state in the History tab.",
  );

const controls = {
  selector: ctl.select("selector", ["h3", "h3, h4"], "h3, h4", { description: tr("모을 제목. 단계가 깊으면 들여 씁니다.", "Which headings to collect. Deeper levels indent.") }),
  title: ctl.text("title", tr("이 문서", "On this page"), { description: tr("목록 위 제목이자 nav의 이름. 비우면 aria-label \"목차\".", "A title above the list that also names the nav. Empty: aria-label \"On this page\".") }),
  offset: ctl.number("offset", 0, { min: 0, max: 80, step: 8, description: tr("제목 위 여유(px). 붙어 있는 머리글 높이만큼.", "Room above a heading in px: a sticky header's height.") }),
  rtl: rtlControl,
};

function Article({ selector, title, offset }: { selector: string; title?: string; offset: number }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 168px", gap: 24, width: "100%" }}>
      {/* Nothing focusable inside: a named region in the Tab order, so the keys can scroll it. */}
      <div ref={box} role="region" aria-label={tr("문서 본문", "Article")} tabIndex={0} style={{ height: 320, overflowY: "auto", paddingInlineEnd: 8 }}>
        {sections().map((s) => (
          <section key={s.h}>
            <h3 style={{ margin: "4px 0 8px", fontSize: "var(--text-title)", fontWeight: 600 }}>{s.h}</h3>
            <p style={{ margin: "0 0 16px", color: "var(--color-text-hint)" }}>{para()}</p>
            {s.subs.map((t) => (
              <div key={t}>
                <h4 style={{ margin: "4px 0 8px", fontWeight: 600 }}>{t}</h4>
                <p style={{ margin: "0 0 16px", color: "var(--color-text-hint)" }}>{para()}</p>
              </div>
            ))}
          </section>
        ))}
        <div style={{ height: 160 }} />
      </div>
      <TableOfContents title={title} root={() => box.current} selector={selector} scrollContainer={box} offset={offset} />
    </div>
  );
}

export default function TableOfContentsPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("왼쪽 글을 스크롤하면 표시선이 따라오고, 목차를 누르면 그 제목으로 부드럽게 갑니다.", "Scroll the text and the line follows; press an entry to glide to its heading.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Article selector={v.selector} title={v.title || undefined} offset={v.offset} />
          </Dir>
        )}
        code={(v) =>
          snippet(["TableOfContents"], dirCode(v.rtl, jsx("TableOfContents", {
            title: v.title || undefined,
            root: raw("() => article.current"),
            selector: v.selector,
            scrollContainer: raw("article"),
            offset: v.offset ? raw(String(v.offset)) : undefined,
          })))
        }
      />

      <Examples>
        <Example
          title={tr("항목을 직접 주기", "Given items")}
          description={tr("제목이 이미 데이터로 있으면 items로 줍니다. level이 깊은 항목은 들여 씁니다. 창 전체가 스크롤하는 문서라면 scrollContainer를 비웁니다.", "When the headings already exist as data, pass items. Deeper levels indent. For a page the window scrolls, leave scrollContainer out.")}
          code={`<TableOfContents
  title="${tr("설정", "Settings")}"
  offset={64}
  items={[
    { id: "profile", label: "${tr("프로필", "Profile")}" },
    { id: "notify", label: "${tr("알림", "Notifications")}" },
    { id: "email", label: "${tr("메일 알림", "Email")}", level: 3 },
    { id: "security", label: "${tr("보안", "Security")}" },
  ]}
  onActiveChange={(id) => setSection(id)}
/>`}
        >
          <TableOfContents
            title={tr("설정", "Settings")}
            items={[
              { id: "toc-demo-profile", label: tr("프로필", "Profile") },
              { id: "toc-demo-notify", label: tr("알림", "Notifications") },
              { id: "toc-demo-email", label: tr("메일 알림", "Email"), level: 3 },
              { id: "toc-demo-security", label: tr("보안", "Security") },
            ]}
            style={{ width: 200 }}
          />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="TableOfContents"
          note={tr("네이티브 속성은 <nav>로 갑니다. 제목을 모을 때 id가 없는 제목에는 글자로 만든 id를 붙입니다.", "Native attributes go to the <nav>. A collected heading without an id gets one made from its text.")}
          rows={[
            { name: "items", type: "{ id, label, level? }[]", description: tr("보여 줄 제목. 없으면 selector로 모읍니다.", "The headings to list. Without them, they're collected with selector.") },
            { name: "selector", type: "string", default: '"h2, h3"', description: tr("모을 요소. 내용이 바뀌면 다시 모읍니다.", "Which elements to collect. Collected again when the content changes.") },
            { name: "root", type: tr("Element | ref | () => Element", "Element | ref | () => Element"), default: "document.body", description: tr("어디에서 모을지.", "Where to collect them from.") },
            { name: "scrollContainer", type: tr("Element | ref | () => Element", "Element | ref | () => Element"), default: tr("첫 제목의 스크롤 조상, 없으면 창", "The first heading's scrolling ancestor, else the window"), description: tr("제목을 스크롤하는 요소. 지금 항목이 그 스크롤을 따르고, 누르면 그것을 스크롤합니다.", "What scrolls the headings: the current entry follows it, and a click scrolls it.") },
            { name: "offset", type: "number", default: "0", description: tr("제목 위 여유(px). 붙어 있는 머리글 높이만큼 주면 제목이 그 아래에 섭니다.", "Room above a heading in px. Give a sticky header's height and headings land below it.") },
            { name: "title", type: "ReactNode", description: tr("목록 위 제목. nav의 이름이 됩니다.", "A title above the list; it names the nav.") },
            { name: "aria-label", type: "string", default: tr('"목차"', '"On this page"'), description: tr("title이 없을 때 nav의 이름.", "The nav's name when there's no title.") },
            { name: "onActiveChange", type: "(id: string | null) => void", description: tr("지금 항목이 바뀔 때. 첫 제목 앞이면 null.", "When the current entry changes; null before the first heading.") },
            { name: "updateHash", type: "boolean", default: "false", description: tr("누르면 주소에 #id를 씁니다(기록을 쌓지 않음). 해시 라우터를 쓰면 끕니다.", "A click writes #id into the address (replacing the entry). Leave it off with a hash router.") },
          ]}
        />
        <PropsTable
          title={tr("동작", "Behaviour")}
          rows={[
            { name: tr("지금 항목", "Current entry"), type: 'aria-current="location"', description: tr("위쪽(offset 포함)에 닿은 마지막 제목. 끝까지 내리면 마지막 제목.", "The last heading that reached the top (plus offset); at the very end, the last heading.") },
            { name: tr("누르기", "Click"), type: tr("부드러운 스크롤", "Smooth scroll"), description: tr("제목으로 스크롤하고 포커스를 옮깁니다. 동작 줄이기에서는 바로 갑니다. Ctrl/⌘ 누르기는 브라우저에 맡깁니다.", "Scrolls to the heading and moves focus there; jumps with reduced motion. Ctrl/⌘-click is left to the browser.") },
          ]}
        />
      </Props>
    </>
  );
}
