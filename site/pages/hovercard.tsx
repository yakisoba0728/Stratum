import { Avatar, Badge, Button, HoverCard, Progress, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  side: ctl.select("side", ["bottom", "top", "start", "end", "left", "right"], "bottom", { description: "자리가 모자라면 반대쪽으로 뒤집힙니다." }),
  align: ctl.radio("align", ["start", "center", "end"], "start"),
  sideOffset: ctl.number("sideOffset", 8, { min: 0, max: 32 }),
  arrow: ctl.bool("arrow", false),
  openDelay: ctl.number("openDelay (ms)", 500, { min: 0, max: 2000, step: 100 }),
  closeDelay: ctl.number("closeDelay (ms)", 300, { min: 0, max: 2000, step: 100 }),
};

function Profile({ name, role, email }: { name: string; role: string; email: string }) {
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <Avatar name={name} size="lg" />
        <div className="grid min-w-0">
          <span className="font-semibold">{name}</span>
          <span className="truncate text-sm text-text-hint">{email}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone="accent">{role}</Badge>
        <span className="text-text-hint">웹사이트 개편 · 모바일 앱</span>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" icon={I.mail} onClick={() => toast(`${name} 님에게 보낼 메일을 열었습니다`)}>메일</Button>
        <Button size="sm" variant="transparent" icon={I.user} onClick={() => toast("프로필로 이동합니다")}>프로필</Button>
      </div>
    </div>
  );
}

export default function HoverCardPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="포인터를 링크에 잠시 올려 두거나 Tab으로 포커스하세요. 카드로 포인터를 옮겨도 닫히지 않고, 열린 동안 Tab은 카드 안의 버튼으로 들어갑니다. 터치에서는 열리지 않습니다."
        render={(v) => (
          <p className="max-w-sm text-center">
            이번 주 디자인 리뷰는{" "}
            <HoverCard side={v.side} align={v.align} sideOffset={v.sideOffset} arrow={v.arrow} openDelay={v.openDelay} closeDelay={v.closeDelay} content={<Profile name="김하늘" role="관리자" email="haneul@acme.example" />}>
              <a className="link" href="#/hovercard">@김하늘</a>
            </HoverCard>{" "}
            님이 진행합니다.
          </p>
        )}
        code={(v) =>
          snippet(["HoverCard"], `<p>\n  이번 주 디자인 리뷰는{" "}\n${jsx("HoverCard", {
            side: unless(v.side, "bottom"), align: unless(v.align, "start"), sideOffset: unless(v.sideOffset, 8), arrow: v.arrow, openDelay: unless(v.openDelay, 500), closeDelay: unless(v.closeDelay, 300),
            content: raw("<ProfileCard user={haneul} />"),
          }, '<a className="link" href="/people/haneul">@김하늘</a>').split("\n").map((l) => `  ${l}`).join("\n")}{" "}\n  님이 진행합니다.\n</p>`)
        }
      />

      <Examples>
        <Example
          title="팀원 목록의 프로필 미리보기"
          description="카드 안에 링크와 버튼을 둘 수 있습니다. 트리거는 aria-details로 카드를 가리킵니다."
          stage="start"
          code={`<ul className="grid gap-2">
  {members.map((m) => (
    <li key={m.email} className="flex items-center gap-3">
      <Avatar name={m.name} size="sm" />
      <HoverCard content={<ProfileCard user={m} />}>
        <a className="link" href={\`/people/\${m.id}\`}>{m.name}</a>
      </HoverCard>
      <span className="text-sm text-text-hint">{m.role}</span>
    </li>
  ))}
</ul>`}
        >
          <ul className="grid gap-2 list-none">
            {[
              ["이도윤", "편집자", "doyun@acme.example"],
              ["박서준", "멤버", "seojun@acme.example"],
              ["최유나", "게스트", "yuna@acme.example"],
            ].map(([name, role, email]) => (
              <li key={email} className="flex items-center gap-3">
                <Avatar name={name!} size="sm" />
                <HoverCard content={<Profile name={name!} role={role!} email={email!} />}>
                  <a className="link" href="#/hovercard">{name}</a>
                </HoverCard>
                <span className="text-sm text-text-hint">{role}</span>
              </li>
            ))}
          </ul>
        </Example>

        <Example
          title="프로젝트 링크 미리보기"
          description="openDelay를 줄이면 더 빨리, closeDelay를 늘리면 카드로 건너가기 쉬워집니다."
          code={`<HoverCard
  align="end"
  openDelay={300}
  content={
    <div className="grid gap-2">
      <span className="font-semibold">모바일 앱 2.0</span>
      <span className="text-sm text-text-hint">iOS · Android 베타 테스트 중 · 마감 12월 20일</span>
      <Progress value={68} label="진행률" />
    </div>
  }
>
  <a className="link" href="/projects/mobile">모바일 앱 2.0</a>
</HoverCard>`}
        >
          <p>
            연결된 프로젝트:{" "}
            <HoverCard
              align="end"
              openDelay={300}
              content={
                <div className="grid gap-2">
                  <span className="font-semibold">모바일 앱 2.0</span>
                  <span className="text-sm text-text-hint">iOS · Android 베타 테스트 중 · 마감 12월 20일</span>
                  <Progress value={68} label="진행률" />
                </div>
              }
            >
              <a className="link" href="#/hovercard">모바일 앱 2.0</a>
            </HoverCard>
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="HoverCard"
          note="비모달이라 포커스를 스스로 옮기지 않습니다. 카드는 트리거를 둘러싼 dialog·popover·main(없으면 body)에 그려집니다. 다른 div 속성은 카드로 갑니다."
          rows={[
            { name: "children", type: "ReactElement", required: true, description: "ref를 받는 트리거 하나(링크, 버튼). 자기 핸들러는 그대로 실행됩니다." },
            { name: "content", type: "ReactNode", required: true, description: "카드 내용. 링크와 버튼을 담을 수 있습니다." },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"bottom"', description: "트리거의 어느 쪽에 보일지. 자리가 모자라면 반대쪽으로 뒤집힙니다. start·end는 RTL에서 뒤바뀝니다." },
            { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: "트리거의 어느 가장자리(또는 가운데)에 맞출지. 화면 밖으로 나가면 안으로 밀립니다." },
            { name: "sideOffset", type: "number", default: "8", description: "트리거와 카드 사이(px)." },
            { name: "alignOffset", type: "number", default: "0", description: "맞춘 가장자리에서 트리거 안쪽으로 옮기는 거리(px)." },
            { name: "arrow", type: "boolean", default: "false", description: "트리거 가운데를 가리키는 작은 화살표." },
            { name: "openDelay", type: "number", default: "500", description: "포인터(또는 키보드 포커스)가 머문 뒤 열리기까지 ms." },
            { name: "closeDelay", type: "number", default: "300", description: "떠난 뒤 닫히기까지 ms. 카드로 건너갈 시간." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen=false", description: "제어·비제어 열림." },
          ]}
        />
      </Props>
    </>
  );
}
