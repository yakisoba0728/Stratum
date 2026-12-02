import { useState, type FormEvent } from "react";
import { Button, Toggle, ToggleGroup } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const isGroup = (v: Record<string, unknown>) => v.kind === "group";
const controls = {
  kind: ctl.radio(tr("컴포넌트", "Component"), [{ value: "toggle", label: "Toggle" }, { value: "group", label: "ToggleGroup" }], "group"),
  content: ctl.radio(tr("내용", "Content"), [{ value: "text", label: tr("글자", "Text") }, { value: "icon", label: tr("아이콘만", "Icon only") }, { value: "both", label: tr("둘 다", "Both") }], "icon"),
  // Toggle
  toggleSize: ctl.radio("size", [{ value: "auto", label: tr("기본", "Default") }, "md", "sm", "xs"], "auto", { when: (v) => !isGroup(v), description: tr("기본은 글자면 md, 아이콘만이면 sm.", "Defaults to md with text, sm for icon only.") }),
  // ToggleGroup
  type: ctl.radio("type", ["single", "multiple"], "single", { when: isGroup }),
  deselectable: ctl.bool("deselectable", true, { when: (v) => isGroup(v) && v.type === "single", description: tr("눌린 항목을 다시 누르면 풀립니다.", "Pressing the pressed item again releases it.") }),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal", { when: isGroup }),
  groupSize: ctl.radio("size", ["md", "sm", "xs"], "sm", { when: isGroup }),
  loop: ctl.bool("loop", true, { when: isGroup, description: tr("화살표가 끝에서 처음으로 돌아갑니다.", "Arrow keys wrap from the end to the start.") }),
  itemDisabled: ctl.bool(tr("항목 하나 비활성", "Disable one item"), false, { when: isGroup }),
  disabled: ctl.bool("disabled"),
  rtl: { ...rtlControl, when: isGroup },
};

const ALIGN = [
  { value: "left", label: tr("왼쪽 정렬", "Align left"), text: tr("왼쪽", "Left"), icon: F.left },
  { value: "center", label: tr("가운데 정렬", "Align center"), text: tr("가운데", "Center"), icon: F.center },
  { value: "right", label: tr("오른쪽 정렬", "Align right"), text: tr("오른쪽", "Right"), icon: F.right },
] as const;
const STYLE = [
  { value: "bold", label: tr("굵게", "Bold"), text: tr("굵게", "Bold"), icon: F.bold },
  { value: "italic", label: tr("기울임", "Italic"), text: tr("기울임", "Italic"), icon: F.italic },
  { value: "underline", label: tr("밑줄", "Underline"), text: tr("밑줄", "Underline"), icon: F.underline },
] as const;
const ICON_NAME: Record<string, string> = { left: "AlignLeftIcon", center: "AlignCenterIcon", right: "AlignRightIcon", bold: "BoldIcon", italic: "ItalicIcon", underline: "UnderlineIcon" };

function PinExample() {
  const [pinned, setPinned] = useState(false);
  return (
    <div className="grid justify-items-center gap-2">
      <Toggle icon={F.pin} pressed={pinned} onPressedChange={setPinned}>{tr("고정", "Pin")}</Toggle>
      <p className="text-sm text-text-hint">{pinned ? tr("목록 위에 고정됨", "Pinned to the top") : tr("고정 안 됨", "Not pinned")}</p>
    </div>
  );
}

function ViewExample() {
  const [view, setView] = useState<string | null>("grid");
  return (
    <div className="grid justify-items-center gap-2">
      <ToggleGroup type="single" aria-label={tr("보기", "View")} value={view} onValueChange={setView} deselectable={false} size="md">
        <ToggleGroup.Item value="list" icon={F.list}>{tr("목록", "List")}</ToggleGroup.Item>
        <ToggleGroup.Item value="grid" icon={F.grid}>{tr("격자", "Grid")}</ToggleGroup.Item>
        <ToggleGroup.Item value="board" icon={F.board}>{tr("보드", "Board")}</ToggleGroup.Item>
      </ToggleGroup>
      <p className="text-sm text-text-hint">{tr("보기:", "View:")} {view}</p>
    </div>
  );
}

function FormExample() {
  const [sent, setSent] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("channel").join(", ") || tr("없음", "none"));
  };
  return (
    <form className="grid justify-items-start gap-3" onSubmit={submit} onReset={() => setSent("")}>
      <ToggleGroup type="multiple" aria-label={tr("알림 받을 곳", "Notify me by")} name="channel" defaultValue={["mail"]}>
        <ToggleGroup.Item value="mail">{tr("메일", "Email")}</ToggleGroup.Item>
        <ToggleGroup.Item value="push">{tr("푸시", "Push")}</ToggleGroup.Item>
        <ToggleGroup.Item value="sms">{tr("문자", "SMS")}</ToggleGroup.Item>
      </ToggleGroup>
      <div className="flex gap-2">
        <Button size="sm" type="submit">{tr("저장", "Save")}</Button>
        <Button size="sm" type="reset" variant="secondary">{tr("되돌리기", "Reset")}</Button>
      </div>
      <p className="text-sm text-text-hint">{tr("보낸 값:", "Submitted:")} {sent || "—"}</p>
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
                label={iconOnly ? tr("굵게", "Bold") : undefined}
                size={v.toggleSize === "auto" ? undefined : v.toggleSize}
                disabled={v.disabled}
              >
                {iconOnly ? undefined : tr("굵게", "Bold")}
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
                  aria-label={tr("문단 정렬", "Text alignment")}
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
                <ToggleGroup type="multiple" aria-label={tr("글자 모양", "Text style")} defaultValue={["bold"]} orientation={v.orientation} size={v.groupSize} loop={v.loop} disabled={v.disabled}>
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
              label: iconOnly ? tr("굵게", "Bold") : undefined,
              size: v.toggleSize === "auto" ? undefined : v.toggleSize,
              pressed: raw("bold"),
              onPressedChange: raw("setBold"),
              disabled: v.disabled,
            }, iconOnly ? null : tr("굵게", "Bold")));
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
            "aria-label": v.type === "single" ? tr("문단 정렬", "Text alignment") : tr("글자 모양", "Text style"),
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
          title={tr("켜고 끄는 버튼 하나", "A single on/off button")}
          description={tr("이름은 상태에 따라 바꾸지 않습니다.", "Don't change the name with the state.")}
          code={tr(`const [pinned, setPinned] = useState(false);

<Toggle icon={<PinIcon />} pressed={pinned} onPressedChange={setPinned}>고정</Toggle>`, `const [pinned, setPinned] = useState(false);

<Toggle icon={<PinIcon />} pressed={pinned} onPressedChange={setPinned}>Pin</Toggle>`)}
        >
          <PinExample />
        </Example>

        <Example
          title={tr("보기 전환: 늘 하나는 눌린 채", "View switcher: one always pressed")}
          description={tr("deselectable={false}면 라디오처럼 늘 하나가 눌려 있습니다.", "With deselectable={false}, one item always stays pressed, like radios.")}
          code={tr(`const [view, setView] = useState<string | null>("grid");

<ToggleGroup type="single" aria-label="보기" value={view} onValueChange={setView} deselectable={false} size="md">
  <ToggleGroup.Item value="list" icon={<ListIcon />}>목록</ToggleGroup.Item>
  <ToggleGroup.Item value="grid" icon={<GridIcon />}>격자</ToggleGroup.Item>
  <ToggleGroup.Item value="board" icon={<BoardIcon />}>보드</ToggleGroup.Item>
</ToggleGroup>`, `const [view, setView] = useState<string | null>("grid");

<ToggleGroup type="single" aria-label="View" value={view} onValueChange={setView} deselectable={false} size="md">
  <ToggleGroup.Item value="list" icon={<ListIcon />}>List</ToggleGroup.Item>
  <ToggleGroup.Item value="grid" icon={<GridIcon />}>Grid</ToggleGroup.Item>
  <ToggleGroup.Item value="board" icon={<BoardIcon />}>Board</ToggleGroup.Item>
</ToggleGroup>`)}
        >
          <ViewExample />
        </Example>

        <Example
          title={tr("폼으로 보내기", "Submitting with a form")}
          description={tr("name을 주면 눌린 값이 폼과 함께 제출됩니다.", "With a name, pressed values are submitted with the form.")}
          code={tr(`<form onSubmit={save}>
  <ToggleGroup type="multiple" aria-label="알림 받을 곳" name="channel" defaultValue={["mail"]}>
    <ToggleGroup.Item value="mail">메일</ToggleGroup.Item>
    <ToggleGroup.Item value="push">푸시</ToggleGroup.Item>
    <ToggleGroup.Item value="sms">문자</ToggleGroup.Item>
  </ToggleGroup>
  <Button size="sm" type="submit">저장</Button>
  <Button size="sm" type="reset" variant="secondary">되돌리기</Button>
</form>
// FormData: channel=mail&channel=push`, `<form onSubmit={save}>
  <ToggleGroup type="multiple" aria-label="Notify me by" name="channel" defaultValue={["mail"]}>
    <ToggleGroup.Item value="mail">Email</ToggleGroup.Item>
    <ToggleGroup.Item value="push">Push</ToggleGroup.Item>
    <ToggleGroup.Item value="sms">SMS</ToggleGroup.Item>
  </ToggleGroup>
  <Button size="sm" type="submit">Save</Button>
  <Button size="sm" type="reset" variant="secondary">Reset</Button>
</form>
// FormData: channel=mail&channel=push`)}
        >
          <FormExample />
        </Example>

        <Example
          title={tr("세로 도구 묶음", "A vertical tool group")}
          description={tr("orientation=\"vertical\"이면 ↑/↓로 오갑니다.", "With orientation=\"vertical\", move with ↑/↓.")}
          code={tr(`<ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen" size="xs">
  <ToggleGroup.Item value="pen" icon={<PenIcon />}>펜</ToggleGroup.Item>
  <ToggleGroup.Item value="eraser" icon={<EraserIcon />}>지우개</ToggleGroup.Item>
  <ToggleGroup.Item value="shapes" icon={<ShapesIcon />}>도형</ToggleGroup.Item>
</ToggleGroup>`, `<ToggleGroup type="single" aria-label="Tools" orientation="vertical" defaultValue="pen" size="xs">
  <ToggleGroup.Item value="pen" icon={<PenIcon />}>Pen</ToggleGroup.Item>
  <ToggleGroup.Item value="eraser" icon={<EraserIcon />}>Eraser</ToggleGroup.Item>
  <ToggleGroup.Item value="shapes" icon={<ShapesIcon />}>Shapes</ToggleGroup.Item>
</ToggleGroup>`)}
        >
          <ToggleGroup type="single" aria-label={tr("도구", "Tools")} orientation="vertical" defaultValue="pen" size="xs">
            <ToggleGroup.Item value="pen" icon={F.pen}>{tr("펜", "Pen")}</ToggleGroup.Item>
            <ToggleGroup.Item value="eraser" icon={F.eraser}>{tr("지우개", "Eraser")}</ToggleGroup.Item>
            <ToggleGroup.Item value="shapes" icon={F.shapes}>{tr("도형", "Shapes")}</ToggleGroup.Item>
          </ToggleGroup>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Toggle"
          note={tr("네이티브 <button>의 속성도 받습니다(value·onChange 제외). 기본 type은 \"button\".", "Also accepts native <button> props (except value and onChange). The default type is \"button\".")}
          rows={[
            { name: "pressed / defaultPressed", type: "boolean", default: "false", description: tr("눌린 상태(제어·비제어).", "The pressed state (controlled or uncontrolled).") },
            { name: "onPressedChange", type: "(pressed: boolean) => void", description: tr("누를 때마다. onClick에서 preventDefault하면 바뀌지 않습니다.", "Called on every press. Calling preventDefault in onClick stops the change.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘. children이 없으면 정사각형 토글.", "A leading icon. Without children, the toggle is square.") },
            { name: "label", type: "string", description: tr("아이콘만일 때의 이름(aria-label과 title). 상태에 따라 바꾸지 마세요.", "The name when icon-only (aria-label and title). Don't change it with the state.") },
            { name: "size", type: '"md" | "sm" | "xs"', default: tr("글자면 md, 아이콘만이면 sm", "md with text, sm icon-only"), description: "40·34·28px." },
          ]}
        />
        <PropsTable
          title="ToggleGroup"
          note={tr("role=\"group\" <div>의 속성도 받습니다. 이름은 aria-label로 주세요.", "Also accepts props of its role=\"group\" <div>. Name it with aria-label.")}
          rows={[
            { name: "type", type: '"single" | "multiple"', required: true, description: tr("single은 많아야 하나, multiple은 몇 개든.", "single allows at most one; multiple allows any number.") },
            { name: "value / defaultValue", type: "string | null (single) · string[] (multiple)", default: "null · []", description: tr("눌린 항목의 value.", "The value of the pressed items.") },
            { name: "onValueChange", type: "(value: string | null) => void · (value: string[]) => void", description: tr("값이 바뀔 때.", "Called when the value changes.") },
            { name: "deselectable", type: "boolean", default: "true", description: tr("single만: 눌린 항목을 다시 누르면 풀립니다. false면 하나가 늘 눌려 있습니다.", "single only: pressing the pressed item releases it. false keeps one always pressed.") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("←/→(RTL에서 반대) 또는 ↑/↓.", "←/→ (reversed in RTL) or ↑/↓.") },
            { name: "size", type: '"md" | "sm" | "xs"', default: '"sm"', description: tr("모든 항목의 크기.", "The size of every item.") },
            { name: "disabled", type: "boolean", description: tr("모든 항목을 끕니다.", "Disables every item.") },
            { name: "loop", type: "boolean", default: "true", description: tr("화살표가 끝에서 처음으로 돌아갑니다.", "Arrow keys wrap from the end to the start.") },
            { name: "name", type: "string", description: tr("눌린 값마다 숨은 input으로 제출합니다. 비활성이면 제출하지 않습니다.", "Submits each pressed value through a hidden input. Nothing is submitted while disabled.") },
            { name: "form", type: "string", description: tr("바깥 폼의 id. 그 폼으로 제출되고 그 폼의 reset을 받습니다.", "The id of a form outside. Submits with that form and follows its reset.") },
          ]}
        />
        <PropsTable
          title="ToggleGroup.Item"
          note={tr("ToggleGroupItem으로도 가져옵니다(서버 컴포넌트용). 네이티브 <button>의 속성도 받습니다.", "Also importable as ToggleGroupItem (for server components). Also accepts native <button> props.")}
          rows={[
            { name: "value", type: "string", required: true, description: tr("이 항목의 값.", "This item's value.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘. children이 없으면 아이콘만.", "A leading icon. Without children, icon only.") },
            { name: "label", type: "string", description: tr("아이콘만일 때의 이름(aria-label과 title).", "The name when icon-only (aria-label and title).") },
            { name: "disabled", type: "boolean", description: tr("이 항목만 끕니다(화살표가 건너뜁니다).", "Disables just this item (arrow keys skip it).") },
          ]}
        />
      </Props>
    </>
  );
}
