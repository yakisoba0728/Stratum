import { useState } from "react";
import { Button, EmptyState, SearchInput } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const controls = {
  icon: ctl.bool("icon", true),
  title: ctl.text("title", tr("아직 프로젝트가 없습니다", "No projects yet")),
  level: ctl.select("level", [{ value: "", label: tr("(없음: <p>)", "(none: <p>)") }, "2", "3", "4", "5", "6"], "", { description: tr("제목을 이 수준의 머리글로.", "Renders the title as a heading of this level.") }),
  description: ctl.text("description", tr("첫 프로젝트를 만들고 팀원을 초대해 작업을 나눠 보세요.", "Create your first project and invite teammates to share the work.")),
  actions: ctl.radio("actions", [{ value: "none", label: tr("없음", "None") }, { value: "one", label: tr("하나", "One") }, { value: "two", label: tr("둘", "Two") }], "two"),
};

const PEOPLE = tr(["김하늘", "이도윤", "박서준", "최유나", "정민재"], ["Olivia Chen", "Daniel Park", "Maya Patel", "Ethan Brooks", "Sofia Rossi"]);
const NEW_PROJECT = tr("새 프로젝트", "New project");
const TEMPLATES = tr("템플릿 둘러보기", "Browse templates");
const SEARCH_HINT = tr("이름의 일부나 초성으로도 찾을 수 있습니다.", "Try part of a name.");
const CLEAR_SEARCH = tr("검색 지우기", "Clear search");
const NO_ALERTS = tr("새 알림이 없습니다", "No new notifications");
const ALERTS_HINT = tr("멘션과 마감 알림이 여기에 모입니다.", "Mentions and deadline reminders show up here.");
const LAST_CHECKED = tr("마지막 확인: 오늘 09:12", "Last checked: today at 9:12 AM");

function SearchExample() {
  const [q, setQ] = useState(tr("한지우", "Liam"));
  const hits = PEOPLE.filter((p) => p.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid w-full max-w-sm gap-3">
      <SearchInput aria-label={tr("팀원 검색", "Search teammates")} value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} />
      {hits.length ? (
        <ul className="m-0 grid list-none gap-1 p-0">{hits.map((p) => <li key={p} className="rounded-md bg-surface px-3 py-2 text-sm ring">{p}</li>)}</ul>
      ) : (
        <EmptyState
          icon={I.search}
          title={tr(`'${q}'와 일치하는 팀원이 없습니다`, `No teammates match “${q}”`)}
          description={SEARCH_HINT}
          actions={<Button size="sm" variant="secondary" onClick={() => setQ("")}>{CLEAR_SEARCH}</Button>}
        />
      )}
    </div>
  );
}

export default function EmptyStatePage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <EmptyState
            icon={v.icon ? I.folder : undefined}
            title={v.title || undefined}
            level={v.level ? (Number(v.level) as 2 | 3 | 4 | 5 | 6) : undefined}
            description={v.description || undefined}
            actions={v.actions === "none" ? undefined : (
              <>
                <Button icon={I.plus}>{NEW_PROJECT}</Button>
                {v.actions === "two" && <Button variant="secondary">{TEMPLATES}</Button>}
              </>
            )}
          />
        )}
        code={(v) =>
          snippet(["EmptyState", ...(v.actions !== "none" ? ["Button"] : [])], jsx("EmptyState", {
            icon: v.icon ? raw("<FolderIcon />") : undefined,
            title: v.title || undefined,
            level: v.level ? Number(v.level) : undefined,
            description: v.description || undefined,
            actions: v.actions === "none" ? undefined : v.actions === "one"
              ? raw(`<Button icon={<PlusIcon />}>${NEW_PROJECT}</Button>`)
              : raw(`<>\n  <Button icon={<PlusIcon />}>${NEW_PROJECT}</Button>\n  <Button variant="secondary">${TEMPLATES}</Button>\n</>`),
          }))
        }
      />

      <Examples>
        <Example
          title={tr("검색 결과 없음", "No search results")}
          description={tr("무엇을 찾았는지 말하고 되돌아갈 길을 줍니다.", "Say what was searched for and offer a way back.")}
          code={`{hits.length ? (
  <MemberList members={hits} />
) : (
  <EmptyState
    icon={<SearchIcon />}
    title={${tr("`'${q}'와 일치하는 팀원이 없습니다`", "`No teammates match “${q}”`")}}
    description="${SEARCH_HINT}"
    actions={<Button size="sm" variant="secondary" onClick={() => setQ("")}>${CLEAR_SEARCH}</Button>}
  />
)}`}
        >
          <SearchExample />
        </Example>

        <Example
          title={tr("카드 안의 빈 알림함", "Empty inbox in a card")}
          description={tr("children은 설명과 동작 사이에 들어갑니다.", "children go between the description and the actions.")}
          code={`<div className="rounded-lg bg-surface p-6 ring">
  <EmptyState icon={<InboxIcon />} title="${NO_ALERTS}" description="${ALERTS_HINT}">
    <p className="text-xs text-text-hint">${LAST_CHECKED}</p>
  </EmptyState>
</div>`}
        >
          <div className="w-full max-w-sm rounded-lg bg-surface p-6 ring">
            <EmptyState icon={I.inbox} title={NO_ALERTS} description={ALERTS_HINT}>
              <p className="text-xs text-text-hint">{LAST_CHECKED}</p>
            </EmptyState>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="EmptyState"
          note={tr("<div>의 속성도 받습니다. 제목은 기본이 <p>입니다.", "Also takes <div> attributes. The title is a <p> by default.")}
          rows={[
            { name: "icon", type: "ReactNode", description: tr("둥근 타일 안의 <svg>.", "An <svg> in a rounded tile.") },
            { name: "title", type: "ReactNode", description: tr("한 줄 제목.", "One-line title.") },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", description: tr("제목을 이 수준의 머리글(h2–h6)로.", "Renders the title as a heading of this level (h2–h6).") },
            { name: "description", type: "ReactNode", description: tr("도움말 한 줄(최대 40자 폭).", "A line of help (up to 40ch wide).") },
            { name: "actions", type: "ReactNode", description: tr("아래쪽 가운데의 버튼·링크.", "Buttons or links, centered below.") },
            { name: "children", type: "ReactNode", description: tr("설명과 동작 사이에 들어갑니다.", "Goes between the description and the actions.") },
          ]}
        />
      </Props>
    </>
  );
}
