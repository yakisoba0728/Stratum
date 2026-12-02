import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Tooltip } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const controls = {
  trigger: ctl.radio(tr("자식", "Child"), [{ value: "icon", label: "IconButton" }, { value: "button", label: "Button" }], "icon"),
  content: ctl.text("content", tr("팀원 초대", "Invite members")),
  shortcut: ctl.text("shortcut", "⌘I", { placeholder: tr("비우면 없음", "Empty for none") }),
  side: ctl.select("side", ["top", "bottom", "start", "end", "left", "right"], "top", { description: tr("자리가 모자라면 반대쪽으로 뒤집힙니다.", "Flips to the other side when there isn't room.") }),
  align: ctl.radio("align", ["start", "center", "end"], "center"),
  arrow: ctl.bool("arrow", true),
  delay: ctl.number("delay (ms)", 500, { min: 0, max: 2000, step: 100, description: tr("키보드 포커스에는 바로 뜹니다.", "Keyboard focus shows it right away.") }),
  disabled: ctl.bool("disabled", false, { description: tr("레이블이 이미 보이면 끕니다.", "Turn it off when the label is already visible.") }),
  rtl: rtlControl,
};

function CopyLink() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Tooltip content={copied ? tr("복사했습니다", "Copied") : tr("초대 링크 복사", "Copy invite link")}>
      <IconButton
        label={tr("초대 링크 복사", "Copy invite link")}
        icon={copied ? I.check : I.link}
        onClick={() => {
          void navigator.clipboard?.writeText("https://acme.example/invite/7f3k").catch(() => {});
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 1500);
        }}
      />
    </Tooltip>
  );
}

const FILES = tr(["2026년 4분기 마케팅 캠페인 결과 보고서 최종본 (수정 3).pdf", "온보딩_체크리스트_v12.xlsx", "브랜드 가이드라인 - 로고 사용 규칙과 금지 예시.fig"], ["Q4 2026 marketing campaign results report, final (rev 3).pdf", "onboarding_checklist_v12.xlsx", "Brand guidelines - logo usage rules and examples to avoid.fig"]);

export default function TooltipPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("포인터를 올리거나 Tab으로 옮겨 보세요. 터치에서는 길게 누릅니다.", "Hover or Tab to it. On touch, long-press.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Tooltip content={v.content || " "} shortcut={v.shortcut || undefined} side={v.side} align={v.align} arrow={v.arrow} delay={v.delay} disabled={v.disabled}>
              {v.trigger === "icon" ? <IconButton label={v.content || tr("팀원 초대", "Invite members")} icon={I.users} /> : <Button variant="secondary">{v.content || tr("팀원 초대", "Invite members")}</Button>}
            </Tooltip>
          </Dir>
        )}
        code={(v) =>
          snippet(["Tooltip", v.trigger === "icon" ? "IconButton" : "Button"], dirCode(v.rtl, jsx("Tooltip", {
            content: v.content, shortcut: v.shortcut || undefined, side: unless(v.side, "top"), align: unless(v.align, "center"),
            arrow: v.arrow ? undefined : raw("false"), delay: unless(v.delay, 500), disabled: v.disabled,
          }, v.trigger === "icon"
            ? jsx("IconButton", { label: v.content, icon: raw("<UsersIcon />") })
            : jsx("Button", { variant: "secondary" }, v.content))))
        }
      />

      <Examples>
        <Example
          title={tr("도구 막대: 워밍업과 미끄러짐", "Toolbars: warm-up and gliding")}
          description={tr("하나가 뜬 뒤에는 이웃 버튼으로 기다림 없이 옮겨 갑니다.", "Once one shows, moving to a neighbor shows its tooltip without the wait.")}
          code={tr(`<div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <Tooltip content="새로 고침" shortcut="⌘R"><IconButton label="새로 고침" icon={<RefreshIcon />} /></Tooltip>
  <Tooltip content="복제" shortcut="⌘D"><IconButton label="복제" icon={<CopyIcon />} /></Tooltip>
  <Tooltip content="내려받기" shortcut="⇧⌘S"><IconButton label="내려받기" icon={<DownloadIcon />} /></Tooltip>
  <Tooltip content="보관"><IconButton label="보관" icon={<ArchiveIcon />} /></Tooltip>
  <Tooltip content="삭제" shortcut="⌫"><IconButton label="삭제" icon={<TrashIcon />} /></Tooltip>
</div>`, `<div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <Tooltip content="Refresh" shortcut="⌘R"><IconButton label="Refresh" icon={<RefreshIcon />} /></Tooltip>
  <Tooltip content="Duplicate" shortcut="⌘D"><IconButton label="Duplicate" icon={<CopyIcon />} /></Tooltip>
  <Tooltip content="Download" shortcut="⇧⌘S"><IconButton label="Download" icon={<DownloadIcon />} /></Tooltip>
  <Tooltip content="Archive"><IconButton label="Archive" icon={<ArchiveIcon />} /></Tooltip>
  <Tooltip content="Delete" shortcut="⌫"><IconButton label="Delete" icon={<TrashIcon />} /></Tooltip>
</div>`)}
        >
          <div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
            <Tooltip content={tr("새로 고침", "Refresh")} shortcut="⌘R"><IconButton label={tr("새로 고침", "Refresh")} icon={I.refresh} /></Tooltip>
            <Tooltip content={tr("복제", "Duplicate")} shortcut="⌘D"><IconButton label={tr("복제", "Duplicate")} icon={I.copy} /></Tooltip>
            <Tooltip content={tr("내려받기", "Download")} shortcut="⇧⌘S"><IconButton label={tr("내려받기", "Download")} icon={I.download} /></Tooltip>
            <Tooltip content={tr("보관", "Archive")}><IconButton label={tr("보관", "Archive")} icon={I.archive} /></Tooltip>
            <Tooltip content={tr("삭제", "Delete")} shortcut="⌫"><IconButton label={tr("삭제", "Delete")} icon={I.trash} /></Tooltip>
          </div>
        </Example>

        <Example
          title={tr("글자 말고 다른 내용", "Content beyond text")}
          description={tr("글로만 읽혀도 뜻이 통하게 씁니다. 누르는 것은 넣지 않습니다.", "Write it so it still makes sense read as plain text. Nothing clickable inside.")}
          code={tr(`<Tooltip
  side="bottom"
  content={
    <span className="grid gap-0.5">
      <b className="font-semibold">3명이 보는 중</b>
      <span>김하늘, 이도윤, 박서연</span>
    </span>
  }
>
  <Button variant="secondary" size="sm" icon={<EyeIcon />}>3</Button>
</Tooltip>`, `<Tooltip
  side="bottom"
  content={
    <span className="grid gap-0.5">
      <b className="font-semibold">3 people viewing</b>
      <span>Alex Kim, Jordan Lee, Sam Park</span>
    </span>
  }
>
  <Button variant="secondary" size="sm" icon={<EyeIcon />}>3</Button>
</Tooltip>`)}
        >
          <Tooltip
            side="bottom"
            content={
              <span className="grid gap-0.5">
                <b className="font-semibold">{tr("3명이 보는 중", "3 people viewing")}</b>
                <span>{tr("김하늘, 이도윤, 박서연", "Alex Kim, Jordan Lee, Sam Park")}</span>
              </span>
            }
          >
            <Button variant="secondary" size="sm" icon={I.eye}>3</Button>
          </Tooltip>
        </Example>

        <Example
          title={tr("기다리는 시간: delay", "Wait time: delay")}
          description={tr("자주 누르는 버튼은 길게, 낯선 아이콘은 짧게.", "Longer for buttons used often, shorter for unfamiliar icons.")}
          code={tr(`<Tooltip content="바로 뜸" delay={0}><Button variant="secondary" size="sm">delay={0}</Button></Tooltip>
<Tooltip content="기본"><Button variant="secondary" size="sm">기본 500</Button></Tooltip>
<Tooltip content="천천히" delay={1200}><Button variant="secondary" size="sm">delay={1200}</Button></Tooltip>`, `<Tooltip content="Instant" delay={0}><Button variant="secondary" size="sm">delay={0}</Button></Tooltip>
<Tooltip content="Default"><Button variant="secondary" size="sm">Default 500</Button></Tooltip>
<Tooltip content="Slow" delay={1200}><Button variant="secondary" size="sm">delay={1200}</Button></Tooltip>`)}
        >
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Tooltip content={tr("바로 뜸", "Instant")} delay={0}><Button variant="secondary" size="sm">delay=&#123;0&#125;</Button></Tooltip>
            <Tooltip content={tr("기본", "Default")}><Button variant="secondary" size="sm">{tr("기본 500", "Default 500")}</Button></Tooltip>
            <Tooltip content={tr("천천히", "Slow")} delay={1200}><Button variant="secondary" size="sm">delay=&#123;1200&#125;</Button></Tooltip>
          </div>
        </Example>

        <Example
          title={tr("누른 뒤 바뀌는 문구", "Text that changes after a click")}
          description={tr("눌러 보세요. 떠 있는 채로 문구가 바뀝니다.", "Click it. The text changes while the tooltip stays open.")}
          code={tr(`function CopyLink() {
  const [copied, setCopied] = useState(false);
  return (
    <Tooltip content={copied ? "복사했습니다" : "초대 링크 복사"}>
      <IconButton
        label="초대 링크 복사"
        icon={copied ? <CheckIcon /> : <LinkIcon />}
        onClick={async () => {
          await navigator.clipboard.writeText(inviteUrl);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      />
    </Tooltip>
  );
}`, `function CopyLink() {
  const [copied, setCopied] = useState(false);
  return (
    <Tooltip content={copied ? "Copied" : "Copy invite link"}>
      <IconButton
        label="Copy invite link"
        icon={copied ? <CheckIcon /> : <LinkIcon />}
        onClick={async () => {
          await navigator.clipboard.writeText(inviteUrl);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      />
    </Tooltip>
  );
}`)}
        >
          <CopyLink />
        </Example>

        <Example
          title={tr("잘린 이름의 전체 문구", "Full text for truncated names")}
          description={tr("ref를 받는 요소면 됩니다. 키보드로 닿게 tabIndex={0}을 줍니다.", "Any element that takes a ref works. Add tabIndex={0} so keyboards can reach it.")}
          stage="start"
          code={`<ul className="grid w-full max-w-xs gap-2 list-none">
  {files.map((name) => (
    <li key={name} className="flex min-w-0 items-center gap-2 text-sm">
      <FileIcon />
      <Tooltip content={name} side="bottom">
        <span tabIndex={0} className="truncate rounded-sm">{name}</span>
      </Tooltip>
    </li>
  ))}
</ul>`}
        >
          <ul className="grid w-full max-w-xs gap-2 list-none">
            {FILES.map((name) => (
              <li key={name} className="flex min-w-0 items-center gap-2 text-sm">
                <span className="flex-none text-text-hint" style={{ width: 16, height: 16 }}>{I.file}</span>
                <Tooltip content={name} side="bottom">
                  <span tabIndex={0} className="truncate rounded-sm">{name}</span>
                </Tooltip>
              </li>
            ))}
          </ul>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tooltip"
          note={tr("다른 props는 자식의 것과 합쳐집니다(핸들러는 둘 다 실행). 자식의 title은 지웁니다.", "Other props merge with the child's (both handlers run). The child's title is removed.")}
          rows={[
            { name: "content", type: "ReactNode", required: true, description: tr("말풍선 내용. 앵커의 설명(aria-describedby)이 되니 누르는 것은 넣지 않습니다.", "The tooltip content. It becomes the anchor's description (aria-describedby), so keep it free of clickable things.") },
            { name: "children", type: "ReactElement", required: true, description: tr("ref를 받는 요소 하나.", "A single element that takes a ref.") },
            { name: "delay", type: "number", default: "500", description: tr("포인터가 머문 뒤 뜨기까지 ms. 키보드 포커스에는 바로 뜹니다.", "Milliseconds of hover before it shows. Keyboard focus shows it right away.") },
            { name: "shortcut", type: "string", description: tr("문구 옆의 단축키 표시(\"⌘K\").", "A shortcut shown beside the text (\"⌘K\").") },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"top"', description: tr("선호하는 쪽. 자리가 없으면 뒤집히고, start·end는 RTL을 따릅니다.", "The preferred side. Flips when there's no room; start and end follow RTL.") },
            { name: "placement", type: tr("Placement (= side의 타입)", "Placement (= side's type)"), description: tr("side의 옛 이름. side가 없을 때만 읽습니다.", "The old name for side. Read only when side isn't set.") },
            { name: "align", type: '"start" | "center" | "end"', default: '"center"', description: tr("앵커의 어느 쪽에 맞출지.", "Which edge of the anchor to align with.") },
            { name: "sideOffset", type: "number", default: tr("2 (arrow 없으면 8)", "2 (8 without arrow)"), description: tr("앵커와 화살표 끝 사이 거리(px).", "Distance between the anchor and the arrow tip (px).") },
            { name: "alignOffset", type: "number", default: "0", description: tr("맞춘 가장자리에서 앵커 안쪽으로 옮기는 거리(px).", "Distance to shift inward from the aligned edge (px).") },
            { name: "arrow", type: "boolean", default: "true", description: tr("앵커 가운데를 가리키는 화살표.", "An arrow pointing at the anchor's center.") },
            { name: "disabled", type: "boolean", description: tr("말풍선을 끕니다.", "Turns the tooltip off.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: tr("제어·비제어. 다른 툴팁이 뜨면 제어 중이어도 false를 알립니다.", "Controlled or uncontrolled. Reports false when another tooltip opens, even while controlled.") },
          ]}
        />
      </Props>
    </>
  );
}
