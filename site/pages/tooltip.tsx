import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Tooltip } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  trigger: ctl.radio("자식", [{ value: "icon", label: "IconButton" }, { value: "button", label: "Button" }], "icon"),
  content: ctl.text("content", "팀원 초대"),
  shortcut: ctl.text("shortcut", "⌘I", { placeholder: "비우면 없음" }),
  placement: ctl.radio("placement", ["top", "bottom", "left", "right"], "top"),
  disabled: ctl.bool("disabled", false, { description: "레이블이 이미 화면에 보일 때처럼 말풍선을 끕니다." }),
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
        description="포인터를 500ms 올리거나 Tab으로 포커스하면 바로 뜹니다. 터치에서는 길게 누르세요. Esc로 숨깁니다."
        render={(v) => (
          <Tooltip content={v.content || " "} shortcut={v.shortcut || undefined} placement={v.placement} disabled={v.disabled}>
            {v.trigger === "icon" ? <IconButton label={v.content || "팀원 초대"} icon={I.users} /> : <Button variant="secondary">{v.content || "팀원 초대"}</Button>}
          </Tooltip>
        )}
        code={(v) =>
          snippet(["Tooltip", v.trigger === "icon" ? "IconButton" : "Button"], jsx("Tooltip", {
            content: v.content, shortcut: v.shortcut || undefined, placement: unless(v.placement, "top"), disabled: v.disabled,
          }, v.trigger === "icon"
            ? jsx("IconButton", { label: v.content, icon: raw("<UsersIcon />") })
            : jsx("Button", { variant: "secondary" }, v.content)))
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
      <Tooltip content={name} placement="bottom">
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
                <Tooltip content={name} placement="bottom">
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
          note="다른 props는 자식에게 전달되어 자식의 것과 합쳐집니다(핸들러는 둘 다, className·style은 결합). 자식의 title은 지웁니다."
          rows={[
            { name: "content", type: "string", required: true, description: "말풍선 문구. 문자열만 받습니다." },
            { name: "children", type: "ReactElement", required: true, description: "ref를 받는 요소 하나(버튼, 링크, tabIndex를 준 span 등)." },
            { name: "shortcut", type: "string", description: "문구 옆의 단축키 표시(\"⌘K\")." },
            { name: "placement", type: '"top" | "bottom" | "left" | "right"', default: '"top"', description: "선호하는 쪽. 자리가 없으면 뒤집힙니다." },
            { name: "disabled", type: "boolean", description: "보이지 않게 합니다(떠 있으면 숨김)." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: "제어·비제어. 말풍선은 하나라 다른 툴팁이 뜨면 제어 중인 것도 false를 알리며 물러납니다." },
          ]}
        />
      </Props>
    </>
  );
}
