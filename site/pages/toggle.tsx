import { useState, type FormEvent } from "react";
import { Button, Toggle, ToggleGroup } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const isGroup = (v: Record<string, unknown>) => v.kind === "group";
const controls = {
  kind: ctl.radio("컴포넌트", [{ value: "toggle", label: "Toggle" }, { value: "group", label: "ToggleGroup" }], "group"),
  content: ctl.radio("내용", [{ value: "text", label: "글자" }, { value: "icon", label: "아이콘만" }, { value: "both", label: "둘 다" }], "icon"),
  // Toggle
  toggleSize: ctl.radio("size", [{ value: "auto", label: "기본" }, "md", "sm", "xs"], "auto", { when: (v) => !isGroup(v), description: "기본은 글자면 md, 아이콘만이면 sm." }),
  // ToggleGroup
  type: ctl.radio("type", ["single", "multiple"], "single", { when: isGroup }),
  deselectable: ctl.bool("deselectable", true, { when: (v) => isGroup(v) && v.type === "single", description: "눌린 항목을 다시 누르면 풀립니다." }),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal", { when: isGroup }),
  groupSize: ctl.radio("size", ["md", "sm", "xs"], "sm", { when: isGroup }),
  loop: ctl.bool("loop", true, { when: isGroup, description: "화살표가 끝에서 처음으로 돌아갑니다." }),
  itemDisabled: ctl.bool("항목 하나 비활성", false, { when: isGroup }),
  disabled: ctl.bool("disabled"),
  rtl: { ...rtlControl, when: isGroup },
};

const ALIGN = [
  { value: "left", label: "왼쪽 정렬", text: "왼쪽", icon: F.left },
  { value: "center", label: "가운데 정렬", text: "가운데", icon: F.center },
  { value: "right", label: "오른쪽 정렬", text: "오른쪽", icon: F.right },
] as const;
const STYLE = [
  { value: "bold", label: "굵게", text: "굵게", icon: F.bold },
  { value: "italic", label: "기울임", text: "기울임", icon: F.italic },
  { value: "underline", label: "밑줄", text: "밑줄", icon: F.underline },
] as const;
const ICON_NAME: Record<string, string> = { left: "AlignLeftIcon", center: "AlignCenterIcon", right: "AlignRightIcon", bold: "BoldIcon", italic: "ItalicIcon", underline: "UnderlineIcon" };

function PinExample() {
  const [pinned, setPinned] = useState(false);
  return (
    <div className="grid justify-items-center gap-2">
      <Toggle icon={F.pin} pressed={pinned} onPressedChange={setPinned}>고정</Toggle>
      <p className="text-sm text-text-hint">{pinned ? "목록 위에 고정됨" : "고정 안 됨"}</p>
    </div>
  );
}

function ViewExample() {
  const [view, setView] = useState<string | null>("grid");
  return (
    <div className="grid justify-items-center gap-2">
      <ToggleGroup type="single" aria-label="보기" value={view} onValueChange={setView} deselectable={false} size="md">
        <ToggleGroup.Item value="list" icon={F.list}>목록</ToggleGroup.Item>
        <ToggleGroup.Item value="grid" icon={F.grid}>격자</ToggleGroup.Item>
        <ToggleGroup.Item value="board" icon={F.board}>보드</ToggleGroup.Item>
      </ToggleGroup>
      <p className="text-sm text-text-hint">보기: {view}</p>
    </div>
  );
}

function FormExample() {
  const [sent, setSent] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("channel").join(", ") || "없음");
  };
  return (
    <form className="grid justify-items-start gap-3" onSubmit={submit} onReset={() => setSent("")}>
      <ToggleGroup type="multiple" aria-label="알림 받을 곳" name="channel" defaultValue={["mail"]}>
        <ToggleGroup.Item value="mail">메일</ToggleGroup.Item>
        <ToggleGroup.Item value="push">푸시</ToggleGroup.Item>
        <ToggleGroup.Item value="sms">문자</ToggleGroup.Item>
      </ToggleGroup>
      <div className="flex gap-2">
        <Button size="sm" type="submit">저장</Button>
        <Button size="sm" type="reset" variant="secondary">되돌리기</Button>
      </div>
      <p className="text-sm text-text-hint">보낸 값: {sent || "—"}</p>
    </form>
  );
}

export default function TogglePage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => {
          const iconOnly = v.content === "icon";
          const icon = v.content !== "text";
          if (v.kind === "toggle") {
            return (
              <Toggle
                icon={icon ? F.bold : undefined}
                label={iconOnly ? "굵게" : undefined}
                size={v.toggleSize === "auto" ? undefined : v.toggleSize}
                disabled={v.disabled}
              >
                {iconOnly ? undefined : "굵게"}
              </Toggle>
            );
          }
          const items = v.type === "single" ? ALIGN : STYLE;
          const item = (it: (typeof items)[number], i: number) => (
            <ToggleGroup.Item
              key={it.value}
              value={it.value}
              icon={icon ? it.icon : undefined}
              label={iconOnly ? it.label : undefined}
              disabled={v.itemDisabled && i === 2}
            >
              {iconOnly ? undefined : it.text}
            </ToggleGroup.Item>
          );
          return (
            <Dir rtl={v.rtl}>
              {v.type === "single" ? (
                <ToggleGroup
                  key={`s-${v.deselectable}`}
                  type="single"
                  aria-label="문단 정렬"
                  defaultValue="left"
                  deselectable={v.deselectable}
                  orientation={v.orientation}
                  size={v.groupSize}
                  loop={v.loop}
                  disabled={v.disabled}
                >
                  {ALIGN.map(item)}
                </ToggleGroup>
              ) : (
                <ToggleGroup type="multiple" aria-label="글자 모양" defaultValue={["bold"]} orientation={v.orientation} size={v.groupSize} loop={v.loop} disabled={v.disabled}>
                  {STYLE.map(item)}
                </ToggleGroup>
              )}
            </Dir>
          );
        }}
        code={(v) => {
          const iconOnly = v.content === "icon";
          const icon = v.content !== "text";
          if (v.kind === "toggle") {
            return snippet(["Toggle"], jsx("Toggle", {
              icon: icon ? raw("<BoldIcon />") : undefined,
              label: iconOnly ? "굵게" : undefined,
              size: v.toggleSize === "auto" ? undefined : v.toggleSize,
              pressed: raw("bold"),
              onPressedChange: raw("setBold"),
              disabled: v.disabled,
            }, iconOnly ? null : "굵게"));
          }
          const items = v.type === "single" ? ALIGN : STYLE;
          const kids = items.map((it, i) => jsx("ToggleGroup.Item", {
            value: it.value,
            icon: icon ? raw(`<${ICON_NAME[it.value]} />`) : undefined,
            label: iconOnly ? it.label : undefined,
            disabled: v.itemDisabled && i === 2,
          }, iconOnly ? null : it.text));
          return snippet(["ToggleGroup"], dirCode(v.rtl, jsx("ToggleGroup", {
            type: v.type,
            "aria-label": v.type === "single" ? "문단 정렬" : "글자 모양",
            value: raw("value"),
            onValueChange: raw("setValue"),
            deselectable: v.type === "single" && !v.deselectable ? raw("false") : undefined,
            orientation: unless(v.orientation, "horizontal"),
            size: unless(v.groupSize, "sm"),
            loop: v.loop ? undefined : raw("false"),
            disabled: v.disabled,
          }, kids)));
        }}
      />

      <Examples>
        <Example
          title="켜고 끄는 버튼 하나"
          description="눌린 상태는 aria-pressed로 읽힙니다. 이름(글자나 label)은 상태에 따라 바꾸지 않습니다."
          code={`const [pinned, setPinned] = useState(false);

<Toggle icon={<PinIcon />} pressed={pinned} onPressedChange={setPinned}>고정</Toggle>`}
        >
          <PinExample />
        </Example>

        <Example
          title="보기 전환: 늘 하나는 눌린 채"
          description="deselectable={false}면 라디오처럼 하나가 늘 눌려 있습니다. 눌린 배경이 고른 항목으로 미끄러집니다."
          code={`const [view, setView] = useState<string | null>("grid");

<ToggleGroup type="single" aria-label="보기" value={view} onValueChange={setView} deselectable={false} size="md">
  <ToggleGroup.Item value="list" icon={<ListIcon />}>목록</ToggleGroup.Item>
  <ToggleGroup.Item value="grid" icon={<GridIcon />}>격자</ToggleGroup.Item>
  <ToggleGroup.Item value="board" icon={<BoardIcon />}>보드</ToggleGroup.Item>
</ToggleGroup>`}
        >
          <ViewExample />
        </Example>

        <Example
          title="폼으로 보내기"
          description="name이 있으면 눌린 값마다 숨은 input이 생겨 함께 제출되고, 폼 reset은 defaultValue로 돌립니다."
          code={`<form onSubmit={save}>
  <ToggleGroup type="multiple" aria-label="알림 받을 곳" name="channel" defaultValue={["mail"]}>
    <ToggleGroup.Item value="mail">메일</ToggleGroup.Item>
    <ToggleGroup.Item value="push">푸시</ToggleGroup.Item>
    <ToggleGroup.Item value="sms">문자</ToggleGroup.Item>
  </ToggleGroup>
  <Button size="sm" type="submit">저장</Button>
  <Button size="sm" type="reset" variant="secondary">되돌리기</Button>
</form>
// FormData: channel=mail&channel=push`}
        >
          <FormExample />
        </Example>

        <Example
          title="세로 도구 묶음"
          description="orientation=&quot;vertical&quot;이면 ↑/↓로 오갑니다."
          code={`<ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen" size="xs">
  <ToggleGroup.Item value="pen" icon={<PenIcon />}>펜</ToggleGroup.Item>
  <ToggleGroup.Item value="eraser" icon={<EraserIcon />}>지우개</ToggleGroup.Item>
  <ToggleGroup.Item value="shapes" icon={<ShapesIcon />}>도형</ToggleGroup.Item>
</ToggleGroup>`}
        >
          <ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen" size="xs">
            <ToggleGroup.Item value="pen" icon={F.pen}>펜</ToggleGroup.Item>
            <ToggleGroup.Item value="eraser" icon={F.eraser}>지우개</ToggleGroup.Item>
            <ToggleGroup.Item value="shapes" icon={F.shapes}>도형</ToggleGroup.Item>
          </ToggleGroup>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Toggle"
          note="네이티브 <button>의 속성도 받습니다(value·onChange 제외). 기본 type은 &quot;button&quot;."
          rows={[
            { name: "pressed / defaultPressed", type: "boolean", default: "false", description: "눌린 상태(제어·비제어). aria-pressed로 읽힙니다." },
            { name: "onPressedChange", type: "(pressed: boolean) => void", description: "누를 때마다. onClick에서 preventDefault하면 바뀌지 않습니다." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘(<svg>). children이 없으면 아이콘만인 정사각형 토글." },
            { name: "label", type: "string", description: "아이콘만일 때의 이름(aria-label과 title). 상태에 따라 바꾸지 마세요." },
            { name: "size", type: '"md" | "sm" | "xs"', default: "글자면 md, 아이콘만이면 sm", description: "40·34·28px." },
          ]}
        />
        <PropsTable
          title="ToggleGroup"
          note="role=&quot;group&quot; <div>의 속성도 받습니다. 이름은 aria-label로 주세요. Tab 정거장은 하나(마지막으로 쓴 항목, 없으면 눌린 것, 없으면 첫 항목)이고 화살표·Home/End로 오갑니다. Toolbar 안에서는 툴바의 화살표 순서에 합류합니다."
          rows={[
            { name: "type", type: '"single" | "multiple"', required: true, description: "single: 많아야 하나(눌린 배경이 미끄러짐). multiple: 몇 개든." },
            { name: "value / defaultValue", type: "string | null (single) · string[] (multiple)", default: "null · []", description: "눌린 항목의 value." },
            { name: "onValueChange", type: "(value: string | null) => void · (value: string[]) => void", description: "값이 바뀔 때." },
            { name: "deselectable", type: "boolean", default: "true", description: "single만: 눌린 항목을 다시 누르면 풀립니다. false면 하나가 늘 눌려 있습니다." },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "←/→(RTL에서 반대) 또는 ↑/↓." },
            { name: "size", type: '"md" | "sm" | "xs"', default: '"sm"', description: "모든 항목의 크기." },
            { name: "disabled", type: "boolean", description: "모든 항목을 끕니다." },
            { name: "loop", type: "boolean", default: "true", description: "화살표가 끝에서 처음으로 돌아갑니다." },
            { name: "name", type: "string", description: "눌린 값마다 숨은 input으로 폼에 제출합니다. 폼 reset은 defaultValue로(비제어일 때)." },
          ]}
        />
        <PropsTable
          title="ToggleGroup.Item"
          note="ToggleGroupItem으로도 가져옵니다(서버 컴포넌트용). 네이티브 <button>의 속성도 받습니다."
          rows={[
            { name: "value", type: "string", required: true, description: "이 항목의 값." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘. children이 없으면 아이콘만." },
            { name: "label", type: "string", description: "아이콘만일 때의 이름(aria-label과 title)." },
            { name: "disabled", type: "boolean", description: "이 항목만 끕니다(화살표가 건너뜁니다)." },
          ]}
        />
      </Props>
    </>
  );
}
