import { Avatar, Badge, Button, HoverCard, Progress, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";

const controls = {
  side: ctl.select("side", ["bottom", "top", "start", "end", "left", "right"], "bottom", { description: tr("자리가 모자라면 반대쪽으로 뒤집힙니다.", "Flips to the other side when there's no room.") }),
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
        <span className="text-text-hint">{tr("웹사이트 개편 · 모바일 앱", "Website redesign · Mobile app")}</span>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" icon={I.mail} onClick={() => toast(tr(`${name} 님에게 보낼 메일을 열었습니다`, `Opened a new email to ${name}`))}>{tr("메일", "Email")}</Button>
        <Button size="sm" variant="transparent" icon={I.user} onClick={() => toast(tr("프로필로 이동합니다", "Opening profile"))}>{tr("프로필", "Profile")}</Button>
      </div>
    </div>
  );
}

const HOST = tr({ name: "김하늘", handle: "@김하늘", email: "haneul@acme.example" }, { name: "Avery Chen", handle: "@avery", email: "avery@acme.example" });
const LEAD = tr("이번 주 디자인 리뷰는", "This week's design review is run by");
const TRAIL = tr("님이 진행합니다.", "");
const PROJECT = tr("모바일 앱 2.0", "Mobile app 2.0");
const PROJECT_META = tr("iOS · Android 베타 테스트 중 · 마감 12월 20일", "iOS · Android beta · Due Dec 20");
const PROGRESS = tr("진행률", "Progress");

export default function HoverCardPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("링크에 포인터를 올리거나 Tab으로 옮겨 보세요. 터치에서는 열리지 않습니다.", "Hover the link or Tab to it. It doesn't open on touch.")}
        render={(v) => (
          <p className="max-w-sm text-center">
            {LEAD}{" "}
            <HoverCard side={v.side} align={v.align} sideOffset={v.sideOffset} arrow={v.arrow} openDelay={v.openDelay} closeDelay={v.closeDelay} content={<Profile name={HOST.name} role={tr("관리자", "Admin")} email={HOST.email} />}>
              <a className="link" href="#/hovercard">{HOST.handle}</a>
            </HoverCard>
            {TRAIL ? <>{" "}{TRAIL}</> : "."}
          </p>
        )}
        code={(v) =>
          snippet(["HoverCard"], `<p>\n  ${LEAD}{" "}\n${jsx("HoverCard", {
            side: unless(v.side, "bottom"), align: unless(v.align, "start"), sideOffset: unless(v.sideOffset, 8), arrow: v.arrow, openDelay: unless(v.openDelay, 500), closeDelay: unless(v.closeDelay, 300),
            content: raw(tr("<ProfileCard user={haneul} />", "<ProfileCard user={avery} />")),
          }, tr('<a className="link" href="/people/haneul">@김하늘</a>', '<a className="link" href="/people/avery">@avery</a>')).split("\n").map((l) => `  ${l}`).join("\n")}${TRAIL ? `{" "}\n  ${TRAIL}` : "."}\n</p>`)
        }
      />

      <Examples>
        <Example
          title={tr("팀원 목록의 프로필 미리보기", "Profile previews in a member list")}
          description={tr("트리거는 aria-details로 카드를 가리킵니다.", "The trigger points at the card with aria-details.")}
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
            {tr([
              ["이도윤", "편집자", "doyun@acme.example"],
              ["박서준", "멤버", "seojun@acme.example"],
              ["최유나", "게스트", "yuna@acme.example"],
            ], [
              ["Jordan Lee", "Editor", "jordan@acme.example"],
              ["Sam Patel", "Member", "sam@acme.example"],
              ["Maya Brooks", "Guest", "maya@acme.example"],
            ]).map(([name, role, email]) => (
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
          title={tr("프로젝트 링크 미리보기", "Project link preview")}
          description={tr("closeDelay를 늘리면 카드로 건너가기 쉽습니다.", "A longer closeDelay makes it easier to move onto the card.")}
          code={`<HoverCard
  align="end"
  openDelay={300}
  content={
    <div className="grid gap-2">
      <span className="font-semibold">${PROJECT}</span>
      <span className="text-sm text-text-hint">${PROJECT_META}</span>
      <Progress value={68} label="${PROGRESS}" />
    </div>
  }
>
  <a className="link" href="/projects/mobile">${PROJECT}</a>
</HoverCard>`}
        >
          <p>
            {tr("연결된 프로젝트:", "Linked project:")}{" "}
            <HoverCard
              align="end"
              openDelay={300}
              content={
                <div className="grid gap-2">
                  <span className="font-semibold">{PROJECT}</span>
                  <span className="text-sm text-text-hint">{PROJECT_META}</span>
                  <Progress value={68} label={PROGRESS} />
                </div>
              }
            >
              <a className="link" href="#/hovercard">{PROJECT}</a>
            </HoverCard>
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="HoverCard"
          note={tr("비모달이라 포커스를 옮기지 않습니다. 다른 div 속성은 카드로 갑니다.", "Non-modal, so it never moves focus. Other div attributes go to the card.")}
          rows={[
            { name: "children", type: "ReactElement", required: true, description: tr("ref를 받는 트리거 하나(링크나 버튼).", "One trigger that takes a ref (a link or button).") },
            { name: "content", type: "ReactNode", required: true, description: tr("카드 내용.", "The card's content.") },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"bottom"', description: tr("자리가 모자라면 반대쪽으로. start·end는 RTL에서 뒤바뀝니다.", "Flips when there's no room. start and end swap in RTL.") },
            { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: tr("트리거의 어느 가장자리에 맞출지.", "Which edge of the trigger to line up with.") },
            { name: "sideOffset", type: "number", default: "8", description: tr("트리거와 카드 사이(px).", "Gap between trigger and card (px).") },
            { name: "alignOffset", type: "number", default: "0", description: tr("맞춘 가장자리에서 트리거 안쪽으로 옮기는 거리(px).", "Shift inward from the aligned edge (px).") },
            { name: "arrow", type: "boolean", default: "false", description: tr("트리거 가운데를 가리키는 작은 화살표.", "A small arrow pointing at the trigger's center.") },
            { name: "openDelay", type: "number", default: "500", description: tr("포인터나 포커스가 머문 뒤 열리기까지 ms.", "ms of hover or focus before it opens.") },
            { name: "closeDelay", type: "number", default: "300", description: tr("떠난 뒤 닫히기까지 ms. 카드로 건너갈 시간.", "ms after leaving before it closes: time to move onto the card.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen=false", description: tr("제어·비제어 열림.", "Controlled or uncontrolled open state.") },
          ]}
        />
      </Props>
    </>
  );
}
