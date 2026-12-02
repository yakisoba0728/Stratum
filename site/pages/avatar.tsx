import { Avatar, AvatarGroup, Badge, Button, Tooltip } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const TEAM = tr(
  ["김하늘", "이도윤", "박서준", "최유나", "정민재", "한지우", "Jane Doe", "오세린"],
  ["Olivia Chen", "Daniel Park", "Maya Patel", "Ethan Brooks", "Sofia Rossi", "Liam Carter", "Jane Doe", "Noah Kim"],
);
// The people watching in the second example.
const VIEWERS = TEAM.slice(0, 5);

const controls = {
  kind: ctl.radio(tr("컴포넌트", "Component"), [{ value: "one", label: "Avatar" }, { value: "group", label: "AvatarGroup" }], "one"),
  name: ctl.text("name", TEAM[0]!, { when: (v) => v.kind === "one", description: tr("비우면 사람 모양 아이콘", "Empty shows a person icon") }),
  src: ctl.radio("src", [{ value: "none", label: tr("없음", "None") }, { value: "broken", label: tr("깨진 주소", "Broken URL") }], "none", { when: (v) => v.kind === "one", description: tr("불러오지 못하면 이니셜로 돌아갑니다.", "Falls back to initials if it fails to load.") }),
  size: ctl.select("size", [{ value: "sm", label: "sm (24px)" }, { value: "md", label: "md (32px)" }, { value: "lg", label: "lg (40px)" }, { value: "xl", label: "xl (56px)" }], "md"),
  count: ctl.number(tr("사람 수", "People"), 6, { min: 1, max: 8, when: (v) => v.kind === "group" }),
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
            <AvatarGroup size={v.size} max={v.max} aria-label={tr("프로젝트 팀원", "Project team")}>
              {TEAM.slice(0, v.count).map((n) => <Avatar key={n} name={n} />)}
            </AvatarGroup>
          )
        }
        code={(v) =>
          v.kind === "one"
            ? snippet(["Avatar"], jsx("Avatar", { name: v.name || undefined, src: v.src === "broken" ? BROKEN : undefined, size: unless(v.size, "md") }))
            : snippet(["Avatar", "AvatarGroup"], jsx("AvatarGroup", { size: unless(v.size, "md"), max: v.max, "aria-label": tr("프로젝트 팀원", "Project team") }, [
                `{${JSON.stringify(TEAM.slice(0, v.count))}.map((name) => (`,
                `  ${jsx("Avatar", { key: raw("name"), name: raw("name") })}`,
                "))}",
              ]))
        }
      />

      <Examples>
        <Example
          title={tr("팀원 목록", "Member list")}
          description={tr("옆에 이름을 이미 썼다면 aria-hidden으로 중복을 없앱니다.", "When the name is already written beside it, aria-hidden avoids reading it twice.")}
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
            {tr([
              { name: "김하늘", email: "haneul@acme.example", role: "관리자" },
              { name: "Jane Doe", email: "jane@acme.example", role: "편집자" },
              { name: "박서준", email: "seojun@acme.example", role: "멤버" },
            ], [
              { name: "Olivia Chen", email: "olivia@acme.example", role: "Admin" },
              { name: "Jane Doe", email: "jane@acme.example", role: "Editor" },
              { name: "Maya Patel", email: "maya@acme.example", role: "Member" },
            ]).map((m) => (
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
          title={tr("문서를 보고 있는 사람", "People viewing a document")}
          description={tr("max를 넘으면 \"+N\" 칩으로 접습니다. 칩 이름은 moreLabel로.", "Past max, the rest fold into a \"+N\" chip. Name the chip with moreLabel.")}
          code={`<div className="flex flex-wrap items-center gap-3">
  <AvatarGroup max={3} size="sm" aria-label="${tr("지금 보고 있는 사람", "Viewing now")}">
    <Tooltip content="${VIEWERS[0]}"><Avatar name="${VIEWERS[0]}" tabIndex={0} /></Tooltip>
    <Tooltip content="${VIEWERS[1]}"><Avatar name="${VIEWERS[1]}" tabIndex={0} /></Tooltip>
    <Avatar name="${VIEWERS[2]}" />
    <Avatar name="${VIEWERS[3]}" />
    <Avatar name="${VIEWERS[4]}" />
  </AvatarGroup>
  <span className="text-sm text-text-hint">${tr("5명이 보는 중", "5 people viewing")}</span>
  <Button size="sm" variant="secondary">${tr("공유", "Share")}</Button>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <AvatarGroup max={3} size="sm" aria-label={tr("지금 보고 있는 사람", "Viewing now")}>
              <Tooltip content={VIEWERS[0]}><Avatar name={VIEWERS[0]} tabIndex={0} /></Tooltip>
              <Tooltip content={VIEWERS[1]}><Avatar name={VIEWERS[1]} tabIndex={0} /></Tooltip>
              <Avatar name={VIEWERS[2]} />
              <Avatar name={VIEWERS[3]} />
              <Avatar name={VIEWERS[4]} />
            </AvatarGroup>
            <span className="text-sm text-text-hint">{tr("5명이 보는 중", "5 people viewing")}</span>
            <Button size="sm" variant="secondary">{tr("공유", "Share")}</Button>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Avatar"
          note={tr("<span>의 네이티브 속성을 받습니다. 이미지가 없거나 실패하면 이니셜을 보입니다.", "Takes native <span> attributes. Shows initials when there's no image or it fails.")}
          rows={[
            { name: "name", type: "string", description: tr("role=\"img\"의 이름이자 이니셜(\"김하늘\" → 김, \"Jane Doe\" → JD). 없으면 aria-hidden.", "Name for role=\"img\" and the initials (\"Jane Doe\" → JD, \"김하늘\" → 김). aria-hidden without it.") },
            { name: "src", type: "string", description: tr("이미지 주소. 실패하면 이니셜로 돌아갑니다.", "Image URL. Falls back to initials on failure.") },
            { name: "size", type: '"sm" | "md" | "lg" | "xl"', default: '"md"', description: tr("24·32·40·56px. AvatarGroup 안에서는 그룹 크기를 따릅니다.", "24, 32, 40 or 56px. Inside an AvatarGroup it follows the group's size.") },
          ]}
        />
        <PropsTable
          title="AvatarGroup"
          note={tr("role=\"group\"인 <div>.", "A <div> with role=\"group\".")}
          rows={[
            { name: "max", type: "number", default: "Infinity", description: tr("넘는 만큼은 \"+N\" 칩으로 접습니다.", "The rest fold into a \"+N\" chip.") },
            { name: "size", type: '"sm" | "md" | "lg" | "xl"', description: tr("size가 없는 안쪽 아바타에 적용.", "Applies to avatars inside that have no size.") },
            { name: "moreLabel", type: "(hidden: number) => string", default: tr("(n) => `외 ${n}명`", "(n) => `${n} more`"), description: tr("\"+N\" 칩의 접근 가능한 이름.", "Accessible name of the \"+N\" chip.") },
          ]}
        />
      </Props>
    </>
  );
}
