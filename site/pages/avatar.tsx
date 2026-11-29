import { Avatar, AvatarGroup, Badge, Button, Tooltip } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const TEAM = ["김하늘", "이도윤", "박서준", "최유나", "정민재", "한지우", "Jane Doe", "오세린"];

const controls = {
  kind: ctl.radio("컴포넌트", [{ value: "one", label: "Avatar" }, { value: "group", label: "AvatarGroup" }], "one"),
  name: ctl.text("name", "김하늘", { when: (v) => v.kind === "one", description: "비우면 사람 모양 아이콘" }),
  src: ctl.radio("src", [{ value: "none", label: "없음" }, { value: "broken", label: "깨진 주소" }], "none", { when: (v) => v.kind === "one", description: "불러오지 못하면 이니셜로 돌아갑니다." }),
  size: ctl.select("size", [{ value: "sm", label: "sm (24px)" }, { value: "md", label: "md (32px)" }, { value: "lg", label: "lg (40px)" }, { value: "xl", label: "xl (56px)" }], "md"),
  count: ctl.number("사람 수", 6, { min: 1, max: 8, when: (v) => v.kind === "group" }),
  max: ctl.number("max", 4, { min: 1, max: 8, when: (v) => v.kind === "group" }),
};

const BROKEN = "/images/missing-profile.jpg";

export default function AvatarPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) =>
          v.kind === "one" ? (
            <Avatar key={v.src} name={v.name || undefined} src={v.src === "broken" ? BROKEN : undefined} size={v.size} />
          ) : (
            <AvatarGroup size={v.size} max={v.max} aria-label="프로젝트 팀원">
              {TEAM.slice(0, v.count).map((n) => <Avatar key={n} name={n} />)}
            </AvatarGroup>
          )
        }
        code={(v) =>
          v.kind === "one"
            ? snippet(["Avatar"], jsx("Avatar", { name: v.name || undefined, src: v.src === "broken" ? BROKEN : undefined, size: unless(v.size, "md") }))
            : snippet(["Avatar", "AvatarGroup"], jsx("AvatarGroup", { size: unless(v.size, "md"), max: v.max, "aria-label": "프로젝트 팀원" }, [
                `{${JSON.stringify(TEAM.slice(0, v.count))}.map((name) => (`,
                `  ${jsx("Avatar", { key: raw("name"), name: raw("name") })}`,
                "))}",
              ]))
        }
      />

      <Examples>
        <Example
          title="팀원 목록"
          description="이름이 접근 가능한 이름(role=&quot;img&quot;)이 됩니다. 옆에 이름을 글자로 이미 쓴 목록에서는 aria-hidden으로 중복을 없앱니다."
          code={`<ul className="grid w-full max-w-sm gap-3">
  {members.map((m) => (
    <li key={m.name} className="flex items-center gap-3">
      <Avatar name={m.name} size="lg" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{m.name}</p>
        <p className="truncate text-sm text-text-hint">{m.email}</p>
      </div>
      <Badge>{m.role}</Badge>
    </li>
  ))}
</ul>`}
        >
          <ul className="grid w-full max-w-sm gap-3">
            {[
              { name: "김하늘", email: "haneul@acme.example", role: "관리자" },
              { name: "Jane Doe", email: "jane@acme.example", role: "편집자" },
              { name: "박서준", email: "seojun@acme.example", role: "멤버" },
            ].map((m) => (
              <li key={m.name} className="flex items-center gap-3">
                <Avatar name={m.name} size="lg" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{m.name}</p>
                  <p className="truncate text-sm text-text-hint">{m.email}</p>
                </div>
                <Badge>{m.role}</Badge>
              </li>
            ))}
          </ul>
        </Example>

        <Example
          title="문서를 보고 있는 사람"
          description="AvatarGroup은 max를 넘으면 &quot;+N&quot; 칩으로 접습니다. 칩의 이름은 moreLabel로 바꿉니다(기본 &quot;외 N명&quot;)."
          code={`<div className="flex flex-wrap items-center gap-3">
  <AvatarGroup max={3} size="sm" aria-label="지금 보고 있는 사람">
    <Tooltip content="김하늘"><Avatar name="김하늘" tabIndex={0} /></Tooltip>
    <Tooltip content="이도윤"><Avatar name="이도윤" tabIndex={0} /></Tooltip>
    <Avatar name="박서준" />
    <Avatar name="최유나" />
    <Avatar name="정민재" />
  </AvatarGroup>
  <span className="text-sm text-text-hint">5명이 보는 중</span>
  <Button size="sm" variant="secondary">공유</Button>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <AvatarGroup max={3} size="sm" aria-label="지금 보고 있는 사람">
              <Tooltip content="김하늘"><Avatar name="김하늘" tabIndex={0} /></Tooltip>
              <Tooltip content="이도윤"><Avatar name="이도윤" tabIndex={0} /></Tooltip>
              <Avatar name="박서준" />
              <Avatar name="최유나" />
              <Avatar name="정민재" />
            </AvatarGroup>
            <span className="text-sm text-text-hint">5명이 보는 중</span>
            <Button size="sm" variant="secondary">공유</Button>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Avatar"
          note="<span>으로 그리며 네이티브 속성을 받습니다. 이미지가 오기 전과 실패했을 때 이니셜(또는 사람 모양)을 보입니다."
          rows={[
            { name: "name", type: "string", description: "접근 가능한 이름(role=\"img\")과 이니셜. \"김하늘\" → 김, \"Jane Doe\" → JD. 없으면 aria-hidden." },
            { name: "src", type: "string", description: "이미지 주소. 불러오면 서서히 나타나고, 실패하면 버립니다." },
            { name: "size", type: '"sm" | "md" | "lg" | "xl"', default: '"md"', description: "24·32·40·56px. AvatarGroup 안에서는 그룹의 크기를 따릅니다." },
          ]}
        />
        <PropsTable
          title="AvatarGroup"
          note="role=&quot;group&quot; <div>. 아바타가 겹치고 각자 면 색 테두리를 두릅니다."
          rows={[
            { name: "max", type: "number", default: "Infinity", description: "이만큼 보이고 나머지는 \"+N\" 칩으로 접습니다." },
            { name: "size", type: '"sm" | "md" | "lg" | "xl"', description: "크기를 정하지 않은 안쪽 아바타에 적용." },
            { name: "moreLabel", type: "(hidden: number) => string", default: "(n) => `외 ${n}명`", description: "\"+N\" 칩의 접근 가능한 이름." },
          ]}
        />
      </Props>
    </>
  );
}
