import { useState } from "react";
import { Avatar, Skeleton, Switch } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  variant: ctl.radio("variant", ["text", "rect", "circle"], "text"),
  width: ctl.select(tr("너비 (className)", "Width (className)"), [{ value: "w-full", label: "w-full" }, { value: "max-w-xs", label: "max-w-xs" }, { value: "w-16", label: "w-16" }], "w-full", { when: (v) => v.variant !== "circle" }),
  avatar: ctl.select(tr("size (Avatar 크기)", "size (Avatar size)"), [{ value: "", label: tr("(없음: 직접)", "(none: custom)") }, "sm", "md", "lg", "xl"], "", { when: (v) => v.variant !== "text", description: tr("정사각형 24·32·40·56px.", "Squares of 24, 32, 40, 56px.") }),
  height: ctl.number(tr("높이 (style, px)", "Height (style, px)"), 120, { min: 16, max: 320, step: 8, when: (v) => v.variant === "rect" && !v.avatar }),
  size: ctl.number(tr("지름 (style, px)", "Diameter (style, px)"), 48, { min: 16, max: 128, step: 4, when: (v) => v.variant === "circle" && !v.avatar }),
};

function MemberRow({ loading, name, role }: { loading: boolean; name: string; role: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      {loading ? <Skeleton variant="circle" size="md" /> : <Avatar name={name} />}
      <div className="grid min-w-0 flex-1">
        {loading ? <><Skeleton className="max-w-xs" /><Skeleton style={{ width: "40%" }} /></> : <><span className="font-medium">{name}</span><span className="text-sm text-text-hint">{role}</span></>}
      </div>
    </div>
  );
}

function ListExample() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="grid w-full max-w-md gap-2">
      <Switch size="sm" label={tr("불러오는 중", "Loading")} checked={loading} onCheckedChange={setLoading} />
      <div aria-busy={loading} aria-label={tr("팀원 목록", "Team members")} role="list" className="divide-y rounded-lg bg-surface px-4 ring">
        {tr([["김하늘", "관리자"], ["이도윤", "편집자"], ["박서준", "멤버"]], [["Alex Kim", "Admin"], ["Jordan Lee", "Editor"], ["Sam Park", "Member"]]).map(([n, r]) => (
          <div role="listitem" key={n}><MemberRow loading={loading} name={n!} role={r!} /></div>
        ))}
      </div>
    </div>
  );
}

export default function SkeletonPage() {
  return (
    <>
      <Playground
        description={tr("aria-hidden입니다. 불러오는 영역에 aria-busy를 답니다.", "It's aria-hidden. Put aria-busy on the region that's loading.")}
        controls={controls}
        render={(v) => (
          <div className="w-full">
            <Skeleton
              variant={v.variant}
              size={v.variant !== "text" && v.avatar ? v.avatar : undefined}
              className={v.variant === "circle" || (v.variant === "rect" && v.avatar) ? undefined : v.width}
              style={v.avatar && v.variant !== "text" ? undefined : v.variant === "rect" ? { height: v.height } : v.variant === "circle" ? { width: v.size } : undefined}
            />
          </div>
        )}
        code={(v) =>
          snippet(["Skeleton"], jsx("Skeleton", v.variant !== "text" && v.avatar ? { variant: v.variant, size: v.avatar } : {
            variant: unless(v.variant, "text"),
            className: v.variant === "circle" ? undefined : v.width,
            style: v.variant === "rect" ? raw(`{ height: ${v.height} }`) : v.variant === "circle" ? raw(`{ width: ${v.size} }`) : undefined,
          }))
        }
      />

      <Examples>
        <Example
          title={tr("목록 자리 잡기", "Holding a list's place")}
          description={tr("실제 행과 높이를 맞추면 화면이 튀지 않습니다.", "Match the real rows' height so nothing jumps.")}
          code={tr(`<div aria-busy={loading} role="list" aria-label="팀원 목록">
  {members.map((m) => (
    <div role="listitem" key={m.id} className="flex items-center gap-3 py-2">
      {loading ? <Skeleton variant="circle" size="md" /> : <Avatar name={m.name} />}
      <div className="grid min-w-0 flex-1">
        {loading ? (
          <>
            <Skeleton className="max-w-xs" />
            <Skeleton style={{ width: "40%" }} />
          </>
        ) : (
          <>
            <span className="font-medium">{m.name}</span>
            <span className="text-sm text-text-hint">{m.role}</span>
          </>
        )}
      </div>
    </div>
  ))}
</div>`, `<div aria-busy={loading} role="list" aria-label="Team members">
  {members.map((m) => (
    <div role="listitem" key={m.id} className="flex items-center gap-3 py-2">
      {loading ? <Skeleton variant="circle" size="md" /> : <Avatar name={m.name} />}
      <div className="grid min-w-0 flex-1">
        {loading ? (
          <>
            <Skeleton className="max-w-xs" />
            <Skeleton style={{ width: "40%" }} />
          </>
        ) : (
          <>
            <span className="font-medium">{m.name}</span>
            <span className="text-sm text-text-hint">{m.role}</span>
          </>
        )}
      </div>
    </div>
  ))}
</div>`)}
        >
          <ListExample />
        </Example>

        <Example
          title={tr("카드 미리보기", "Card preview")}
          description={tr("text 변형은 둘레 글자 크기를 따릅니다.", "The text variant follows the surrounding font size.")}
          code={`<div aria-busy="true" className="grid gap-3 rounded-lg bg-surface p-4 ring">
  <Skeleton variant="rect" style={{ height: 120 }} />
  <div className="text-title"><Skeleton style={{ width: "60%" }} /></div>
  <Skeleton />
  <Skeleton style={{ width: "80%" }} />
</div>`}
        >
          <div aria-busy="true" className="grid w-full max-w-xs gap-3 rounded-lg bg-surface p-4 ring">
            <Skeleton variant="rect" style={{ height: 120 }} />
            <div className="text-title"><Skeleton style={{ width: "60%" }} /></div>
            <Skeleton />
            <Skeleton style={{ width: "80%" }} />
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Skeleton"
          note={tr("<span aria-hidden>을 그립니다. 크기는 className이나 style로 정합니다.", "Renders a <span aria-hidden>. Size it with className or style.")}
          rows={[
            { name: "variant", type: '"text" | "rect" | "circle"', default: '"text"', description: tr("text: 둘레 글자 한 줄 높이(너비 100%). rect: 직접 크기를 준 상자. circle: 기본 지름 2em의 원(width로 조절).", "text: one line of the surrounding text (100% wide). rect: a box you size. circle: a circle 2em across by default (set width to change).") },
            { name: "size", type: '"sm" | "md" | "lg" | "xl"', description: tr("circle·rect를 Avatar 크기 정사각형으로(24·32·40·56px). text는 무시합니다.", "Makes circle and rect an Avatar-sized square (24, 32, 40, 56px). Ignored for text.") },
          ]}
        />
      </Props>
    </>
  );
}
