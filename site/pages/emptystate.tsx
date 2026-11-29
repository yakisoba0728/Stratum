import { useState } from "react";
import { Button, EmptyState, SearchInput } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  icon: ctl.bool("icon", true),
  title: ctl.text("title", "아직 프로젝트가 없습니다"),
  level: ctl.select("level", [{ value: "", label: "(없음: <p>)" }, "2", "3", "4", "5", "6"], "", { description: "제목을 이 수준의 머리글로." }),
  description: ctl.text("description", "첫 프로젝트를 만들고 팀원을 초대해 작업을 나눠 보세요."),
  actions: ctl.radio("actions", [{ value: "none", label: "없음" }, { value: "one", label: "하나" }, { value: "two", label: "둘" }], "two"),
};

const PEOPLE = ["김하늘", "이도윤", "박서준", "최유나", "정민재"];

function SearchExample() {
  const [q, setQ] = useState("한지우");
  const hits = PEOPLE.filter((p) => p.includes(q.trim()));
  return (
    <div className="grid w-full max-w-sm gap-3">
      <SearchInput aria-label="팀원 검색" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} />
      {hits.length ? (
        <ul className="m-0 grid list-none gap-1 p-0">{hits.map((p) => <li key={p} className="rounded-md bg-surface px-3 py-2 text-sm ring">{p}</li>)}</ul>
      ) : (
        <EmptyState
          icon={I.search}
          title={`'${q}'와 일치하는 팀원이 없습니다`}
          description="이름의 일부나 초성으로도 찾을 수 있습니다."
          actions={<Button size="sm" variant="secondary" onClick={() => setQ("")}>검색 지우기</Button>}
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
                <Button icon={I.plus}>새 프로젝트</Button>
                {v.actions === "two" && <Button variant="secondary">템플릿 둘러보기</Button>}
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
              ? raw("<Button icon={<PlusIcon />}>새 프로젝트</Button>")
              : raw(`<>\n  <Button icon={<PlusIcon />}>새 프로젝트</Button>\n  <Button variant="secondary">템플릿 둘러보기</Button>\n</>`),
          }))
        }
      />

      <Examples>
        <Example
          title="검색 결과 없음"
          description="걸러서 아무것도 남지 않았을 때는 무엇을 찾았는지 말하고, 되돌아갈 길을 줍니다."
          code={`{hits.length ? (
  <MemberList members={hits} />
) : (
  <EmptyState
    icon={<SearchIcon />}
    title={\`'\${q}'와 일치하는 팀원이 없습니다\`}
    description="이름의 일부나 초성으로도 찾을 수 있습니다."
    actions={<Button size="sm" variant="secondary" onClick={() => setQ("")}>검색 지우기</Button>}
  />
)}`}
        >
          <SearchExample />
        </Example>

        <Example
          title="카드 안의 빈 알림함"
          description="children은 설명과 동작 사이에 들어갑니다."
          code={`<div className="rounded-lg bg-surface p-6 ring">
  <EmptyState icon={<InboxIcon />} title="새 알림이 없습니다" description="멘션과 마감 알림이 여기에 모입니다.">
    <p className="text-xs text-text-hint">마지막 확인: 오늘 09:12</p>
  </EmptyState>
</div>`}
        >
          <div className="w-full max-w-sm rounded-lg bg-surface p-6 ring">
            <EmptyState icon={I.inbox} title="새 알림이 없습니다" description="멘션과 마감 알림이 여기에 모입니다.">
              <p className="text-xs text-text-hint">마지막 확인: 오늘 09:12</p>
            </EmptyState>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="EmptyState"
          note="<div>의 속성도 받습니다. 제목은 기본으로 <p>라 문서 개요에 끼지 않고, level을 주면 그 수준의 머리글이 됩니다."
          rows={[
            { name: "icon", type: "ReactNode", description: "부드러운 둥근 타일 안의 <svg>." },
            { name: "title", type: "ReactNode", description: "한 줄 제목." },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", description: "제목을 이 수준의 머리글(h2–h6)로. 빈 상태가 페이지나 구역의 주 내용일 때 개요에 맞춥니다." },
            { name: "description", type: "ReactNode", description: "도움말 한 줄(최대 40자 폭)." },
            { name: "actions", type: "ReactNode", description: "아래쪽 가운데의 버튼·링크." },
            { name: "children", type: "ReactNode", description: "설명과 동작 사이에 들어갑니다." },
          ]}
        />
      </Props>
    </>
  );
}
