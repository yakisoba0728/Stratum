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
  side: ctl.select("side", ["top", "bottom", "start", "end", "left", "right"], "top", { description: "자리가 모자라면 반대쪽으로 뒤집힙니다." }),
  align: ctl.radio("align", ["start", "center", "end"], "center"),
  arrow: ctl.bool("arrow", true),
  delay: ctl.number("delay (ms)", 500, { min: 0, max: 2000, step: 100, description: "키보드 포커스에는 바로 뜹니다." }),
  disabled: ctl.bool("disabled", false, { description: "레이블이 이미 보이면 끕니다." }),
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
        description="포인터를 올리거나 Tab으로 옮겨 보세요. 터치에서는 길게 누릅니다."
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
          description="하나가 뜬 뒤에는 이웃 버튼으로 기다림 없이 옮겨 갑니다."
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
          description="글로만 읽혀도 뜻이 통하게 씁니다. 누르는 것은 넣지 않습니다."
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
          description="자주 누르는 버튼은 길게, 낯선 아이콘은 짧게."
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
          description="눌러 보세요. 떠 있는 채로 문구가 바뀝니다."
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
          description="ref를 받는 요소면 됩니다. 키보드로 닿게 tabIndex={0}을 줍니다."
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
          note="다른 props는 자식의 것과 합쳐집니다(핸들러는 둘 다 실행). 자식의 title은 지웁니다."
          rows={[
            { name: "content", type: "ReactNode", required: true, description: "말풍선 내용. 앵커의 설명(aria-describedby)이 되니 누르는 것은 넣지 않습니다." },
            { name: "children", type: "ReactElement", required: true, description: "ref를 받는 요소 하나." },
            { name: "delay", type: "number", default: "500", description: "포인터가 머문 뒤 뜨기까지 ms. 키보드 포커스에는 바로 뜹니다." },
            { name: "shortcut", type: "string", description: "문구 옆의 단축키 표시(\"⌘K\")." },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"top"', description: "선호하는 쪽. 자리가 없으면 뒤집히고, start·end는 RTL을 따릅니다." },
            { name: "placement", type: "Placement (= side의 타입)", description: "side의 옛 이름. side가 없을 때만 읽습니다." },
            { name: "align", type: '"start" | "center" | "end"', default: '"center"', description: "앵커의 어느 쪽에 맞출지." },
            { name: "sideOffset", type: "number", default: "2 (arrow 없으면 8)", description: "앵커와 화살표 끝 사이 거리(px)." },
            { name: "alignOffset", type: "number", default: "0", description: "맞춘 가장자리에서 앵커 안쪽으로 옮기는 거리(px)." },
            { name: "arrow", type: "boolean", default: "true", description: "앵커 가운데를 가리키는 화살표." },
            { name: "disabled", type: "boolean", description: "말풍선을 끕니다." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: "제어·비제어. 다른 툴팁이 뜨면 제어 중이어도 false를 알립니다." },
          ]}
        />
      </Props>
    </>
  );
}
