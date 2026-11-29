import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Tooltip } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  trigger: ctl.radio("자식", [{ value: "icon", label: "IconButton" }, { value: "button", label: "Button" }], "icon"),
  content: ctl.text("content", "팀원 초대"),
  shortcut: ctl.text("shortcut", "⌘I", { placeholder: "비우면 없음" }),
  side: ctl.select("side", ["top", "bottom", "start", "end", "left", "right"], "top", { description: "자리가 모자라면 반대쪽으로 뒤집힙니다. start·end는 RTL에서 뒤바뀝니다." }),
  align: ctl.radio("align", ["start", "center", "end"], "center"),
  arrow: ctl.bool("arrow", true),
  delay: ctl.number("delay (ms)", 500, { min: 0, max: 2000, step: 100, description: "포인터가 머문 뒤 뜨기까지. 키보드 포커스와 워밍업 중에는 바로 뜹니다." }),
  disabled: ctl.bool("disabled", false, { description: "레이블이 이미 화면에 보일 때처럼 말풍선을 끕니다." }),
  rtl: rtlControl,
};

function CopyLink() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Tooltip content={copied ? "복사했습니다" : "초대 링크 복사"}>
      <IconButton
        label="초대 링크 복사"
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

const FILES = ["2026년 4분기 마케팅 캠페인 결과 보고서 최종본 (수정 3).pdf", "온보딩_체크리스트_v12.xlsx", "브랜드 가이드라인 - 로고 사용 규칙과 금지 예시.fig"];

export default function TooltipPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="포인터를 delay만큼(기본 500ms) 올리거나 Tab으로 포커스하면 바로 뜹니다. 터치에서는 길게 누르세요. Esc로 숨깁니다."
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Tooltip content={v.content || " "} shortcut={v.shortcut || undefined} side={v.side} align={v.align} arrow={v.arrow} delay={v.delay} disabled={v.disabled}>
              {v.trigger === "icon" ? <IconButton label={v.content || "팀원 초대"} icon={I.users} /> : <Button variant="secondary">{v.content || "팀원 초대"}</Button>}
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
          title="도구 막대: 워밍업과 미끄러짐"
          description="말풍선은 하나뿐입니다. 하나가 뜬 뒤에는 이웃 버튼으로 옮겨 갈 때 기다리지 않고 미끄러져 갑니다."
          code={`<div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <Tooltip content="새로 고침" shortcut="⌘R"><IconButton label="새로 고침" icon={<RefreshIcon />} /></Tooltip>
  <Tooltip content="복제" shortcut="⌘D"><IconButton label="복제" icon={<CopyIcon />} /></Tooltip>
  <Tooltip content="내려받기" shortcut="⇧⌘S"><IconButton label="내려받기" icon={<DownloadIcon />} /></Tooltip>
  <Tooltip content="보관"><IconButton label="보관" icon={<ArchiveIcon />} /></Tooltip>
  <Tooltip content="삭제" shortcut="⌫"><IconButton label="삭제" icon={<TrashIcon />} /></Tooltip>
</div>`}
        >
          <div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
            <Tooltip content="새로 고침" shortcut="⌘R"><IconButton label="새로 고침" icon={I.refresh} /></Tooltip>
            <Tooltip content="복제" shortcut="⌘D"><IconButton label="복제" icon={I.copy} /></Tooltip>
            <Tooltip content="내려받기" shortcut="⇧⌘S"><IconButton label="내려받기" icon={I.download} /></Tooltip>
            <Tooltip content="보관"><IconButton label="보관" icon={I.archive} /></Tooltip>
            <Tooltip content="삭제" shortcut="⌫"><IconButton label="삭제" icon={I.trash} /></Tooltip>
          </div>
        </Example>

        <Example
          title="글자 말고 다른 내용"
          description="content에 ReactNode를 주면 말풍선 안에 그대로 그려집니다. 앵커의 설명(aria-describedby)은 그 글자이므로 글로 읽혀도 뜻이 통하게 쓰고, 버튼·링크처럼 누르는 것은 넣지 않습니다(말풍선은 포커스를 받지 않습니다)."
          code={`<Tooltip
  side="bottom"
  content={
    <span className="grid gap-0.5">
      <b className="font-semibold">3명이 보는 중</b>
      <span>김하늘, 이도윤, 박서연</span>
    </span>
  }
>
  <Button variant="secondary" size="sm" icon={<EyeIcon />}>3</Button>
</Tooltip>`}
        >
          <Tooltip
            side="bottom"
            content={
              <span className="grid gap-0.5">
                <b className="font-semibold">3명이 보는 중</b>
                <span>김하늘, 이도윤, 박서연</span>
              </span>
            }
          >
            <Button variant="secondary" size="sm" icon={I.eye}>3</Button>
          </Tooltip>
        </Example>

        <Example
          title="기다리는 시간: delay"
          description="delay는 포인터가 머문 뒤 뜨기까지의 시간입니다(키보드 포커스·워밍업 중에는 바로). 자주 누르는 버튼은 길게, 처음 보는 아이콘은 짧게 둡니다."
          code={`<Tooltip content="바로 뜸" delay={0}><Button variant="secondary" size="sm">delay={0}</Button></Tooltip>
<Tooltip content="기본"><Button variant="secondary" size="sm">기본 500</Button></Tooltip>
<Tooltip content="천천히" delay={1200}><Button variant="secondary" size="sm">delay={1200}</Button></Tooltip>`}
        >
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Tooltip content="바로 뜸" delay={0}><Button variant="secondary" size="sm">delay=&#123;0&#125;</Button></Tooltip>
            <Tooltip content="기본"><Button variant="secondary" size="sm">기본 500</Button></Tooltip>
            <Tooltip content="천천히" delay={1200}><Button variant="secondary" size="sm">delay=&#123;1200&#125;</Button></Tooltip>
          </div>
        </Example>

        <Example
          title="누른 뒤 바뀌는 문구"
          description="말풍선이 떠 있는 동안 content가 바뀌면 그 자리에서 갱신됩니다."
          code={`function CopyLink() {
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
}`}
        >
          <CopyLink />
        </Example>

        <Example
          title="잘린 이름의 전체 문구"
          description="버튼이 아닌 요소도 ref를 받으면 됩니다. 키보드로도 닿게 tabIndex={0}을 줍니다."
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
          note="다른 props는 자식에게 전달되어 자식의 것과 합쳐집니다(핸들러는 둘 다, className·style은 결합). 자식의 title은 지웁니다. 모달 안에서도 말풍선 위로 포인터를 옮길 수 있습니다(WCAG 1.4.13)."
          rows={[
            { name: "content", type: "ReactNode", required: true, description: "말풍선 내용. 보통 짧은 글자이고, 다른 내용(<b>가 든 줄, 두 줄)도 그려집니다. 앵커의 설명은 그 글자라 글로 읽혀도 통하게, 누르는 것은 넣지 않습니다." },
            { name: "children", type: "ReactElement", required: true, description: "ref를 받는 요소 하나(버튼, 링크, tabIndex를 준 span 등)." },
            { name: "delay", type: "number", default: "500", description: "포인터가 머문 뒤 뜨기까지 ms. 키보드 포커스와 워밍업 중에는 바로 뜹니다." },
            { name: "shortcut", type: "string", description: "문구 옆의 단축키 표시(\"⌘K\")." },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"top"', description: "선호하는 쪽. 자리가 없으면 뒤집힙니다. start·end는 RTL에서 뒤바뀝니다." },
            { name: "placement", type: "Placement (= side의 타입)", description: "side의 옛 이름. side가 없을 때만 읽습니다." },
            { name: "align", type: '"start" | "center" | "end"', default: '"center"', description: "앵커의 어느 가장자리(또는 가운데)에 맞출지." },
            { name: "sideOffset", type: "number", default: "2 (arrow 없으면 8)", description: "앵커와 화살표 끝(화살표가 없으면 말풍선) 사이 px." },
            { name: "alignOffset", type: "number", default: "0", description: "맞춘 가장자리에서 앵커 안쪽으로 옮기는 거리(px)." },
            { name: "arrow", type: "boolean", default: "true", description: "앵커 가운데를 가리키는 화살표." },
            { name: "disabled", type: "boolean", description: "보이지 않게 합니다(떠 있으면 숨김)." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: "제어·비제어. 말풍선은 하나라 다른 툴팁이 뜨면 제어 중인 것도 false를 알리며 물러납니다." },
          ]}
        />
      </Props>
    </>
  );
}
