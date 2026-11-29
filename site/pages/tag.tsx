import { useState } from "react";
import { Button, Tag, TagGroup } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const TONES = ["neutral", "accent", "success", "warning", "danger"] as const;
const LABELS = ["디자인", "긴급", "다음 주", "결제", "회의록", "번역"];

const controls = {
  kind: ctl.radio("컴포넌트", [{ value: "tag", label: "Tag" }, { value: "group", label: "TagGroup" }], "tag"),
  tone: ctl.select("tone", TONES, "neutral"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  label: ctl.text("내용", "진행 중", { when: (v) => v.kind === "tag" }),
  icon: ctl.bool("icon", false, { when: (v) => v.kind === "tag" }),
  behavior: ctl.radio("동작", [{ value: "static", label: "표시만" }, { value: "remove", label: "onRemove" }, { value: "select", label: "selected" }], "static", { when: (v) => v.kind === "tag" }),
  selectionMode: ctl.radio("selectionMode", ["none", "single", "multiple"], "multiple", { when: (v) => v.kind === "group" }),
  removable: ctl.bool("onRemove", true, { description: "× 버튼과 Delete/Backspace로 지웁니다.", when: (v) => v.kind === "group" }),
  disabled: ctl.bool("disabled"),
  rtl: rtlControl,
};

function PlayGroup({ v }: { v: Values<typeof controls> }) {
  const [items, setItems] = useState(LABELS);
  const [value, setValue] = useState<string[]>(["디자인"]);
  return (
    <div className="grid w-full min-w-0 gap-3">
      <TagGroup
        label="파일 라벨"
        selectionMode={v.selectionMode}
        value={value}
        onValueChange={setValue}
        onRemove={v.removable ? (x) => setItems((l) => l.filter((y) => y !== x)) : undefined}
        size={v.size}
        disabled={v.disabled}
      >
        {items.map((l) => <TagGroup.Item key={l} value={l} tone={l === "긴급" ? "danger" : v.tone}>{l}</TagGroup.Item>)}
      </TagGroup>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" disabled={items.length === LABELS.length} onClick={() => setItems(LABELS)}>다시 채우기</Button>
        {v.selectionMode !== "none" && <span className="text-sm text-text-hint">고른 값: {value.join(", ") || "없음"}</span>}
      </div>
    </div>
  );
}

function PlayTag({ v }: { v: Values<typeof controls> }) {
  const [gone, setGone] = useState(false);
  const [on, setOn] = useState(true);
  const common = { tone: v.tone, size: v.size, icon: v.icon ? I.star : undefined, disabled: v.disabled } as const;
  if (v.behavior === "select") return <Tag {...common} selected={on} onSelectedChange={setOn}>{v.label}</Tag>;
  if (v.behavior === "remove")
    return gone ? <Button size="sm" variant="secondary" onClick={() => setGone(false)}>되살리기</Button> : <Tag {...common} onRemove={() => setGone(true)}>{v.label}</Tag>;
  return <Tag {...common}>{v.label}</Tag>;
}

function FilterExample() {
  const [filters, setFilters] = useState(["PDF", "이미지", "지난 7일"]);
  const [free, setFree] = useState(false);
  return (
    <div className="grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-text-hint">필터</span>
        {filters.map((f) => <Tag key={f} onRemove={() => setFilters((x) => x.filter((y) => y !== f))}>{f}</Tag>)}
        {filters.length === 0 && <Button size="sm" variant="transparent" onClick={() => setFilters(["PDF", "이미지", "지난 7일"])}>필터 되돌리기</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tag selected={free} onSelectedChange={setFree}>무료 배송</Tag>
        <Tag defaultSelected tone="success">오늘 출발</Tag>
      </div>
    </div>
  );
}

function SizeExample() {
  const [size, setSize] = useState<string[]>(["m"]);
  return (
    <div className="grid gap-2">
      <TagGroup label="사이즈" selectionMode="single" value={size} onValueChange={setSize}>
        <TagGroup.Item value="s">S</TagGroup.Item>
        <TagGroup.Item value="m">M</TagGroup.Item>
        <TagGroup.Item value="l">L</TagGroup.Item>
        <TagGroup.Item value="xl" disabled>XL (품절)</TagGroup.Item>
      </TagGroup>
      <p className="text-sm text-text-hint">고른 사이즈: {size.join(", ") || "없음"}</p>
    </div>
  );
}

export default function TagPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="TagGroup은 Tab 정거장 하나입니다. 화살표·Home/End로 옮기고, Space/Enter로 고르고, Delete/Backspace로 지웁니다."
        render={(v) => <Dir rtl={v.rtl}>{v.kind === "group" ? <PlayGroup key={`${v.removable}`} v={v} /> : <PlayTag v={v} />}</Dir>}
        code={(v) =>
          v.kind === "group"
            ? snippet(["TagGroup"], `const [items, setItems] = useState(["디자인", "긴급", "다음 주"]);
${v.selectionMode !== "none" ? `const [value, setValue] = useState<string[]>(["디자인"]);\n` : ""}
${dirCode(v.rtl, jsx("TagGroup", {
                label: "파일 라벨",
                selectionMode: unless(v.selectionMode, "none"),
                value: v.selectionMode !== "none" ? raw("value") : undefined,
                onValueChange: v.selectionMode !== "none" ? raw("setValue") : undefined,
                onRemove: v.removable ? raw("(x) => setItems((l) => l.filter((y) => y !== x))") : undefined,
                size: unless(v.size, "md"),
                disabled: v.disabled,
              }, `{items.map((l) => <TagGroup.Item key={l} value={l}${v.tone !== "neutral" ? ` tone="${v.tone}"` : ""}>{l}</TagGroup.Item>)}`))}`)
            : snippet(["Tag"], dirCode(v.rtl, jsx("Tag", {
                tone: unless(v.tone, "neutral"), size: unless(v.size, "md"), icon: v.icon ? raw("<StarIcon />") : undefined,
                onRemove: v.behavior === "remove" ? raw("() => remove()") : undefined,
                selected: v.behavior === "select" ? raw("on") : undefined,
                onSelectedChange: v.behavior === "select" ? raw("setOn") : undefined,
                disabled: v.disabled,
              }, v.label)))
        }
      />

      <Examples>
        <Example
          title="톤"
          description="Badge와 같은 다섯 가지 톤입니다. 높이는 TagInput의 칩과 같습니다."
          code={`<div className="flex flex-wrap items-center gap-2">
  <Tag>보관됨</Tag>
  <Tag tone="accent">진행 중</Tag>
  <Tag tone="success">결제 완료</Tag>
  <Tag tone="warning">검토 대기</Tag>
  <Tag tone="danger">실패</Tag>
  <Tag tone="accent" icon={<StarIcon />}>즐겨찾기</Tag>
  <Tag size="sm">작은 태그</Tag>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Tag>보관됨</Tag>
            <Tag tone="accent">진행 중</Tag>
            <Tag tone="success">결제 완료</Tag>
            <Tag tone="warning">검토 대기</Tag>
            <Tag tone="danger">실패</Tag>
            <Tag tone="accent" icon={I.star}>즐겨찾기</Tag>
            <Tag size="sm">작은 태그</Tag>
          </div>
        </Example>

        <Example
          title="걸러 보기 필터"
          description="onRemove가 있으면 × 버튼(&quot;PDF 삭제&quot;)이 붙습니다. selected·onSelectedChange가 있으면 태그 자체가 토글 버튼(aria-pressed)이 되고 켜지면 체크가 보입니다. 하나의 Tag는 둘을 함께 하지 못합니다(TagGroup은 됩니다)."
          stage="start"
          code={`const [filters, setFilters] = useState(["PDF", "이미지", "지난 7일"]);
const [free, setFree] = useState(false);

{filters.map((f) => (
  <Tag key={f} onRemove={() => setFilters((x) => x.filter((y) => y !== f))}>{f}</Tag>
))}
<Tag selected={free} onSelectedChange={setFree}>무료 배송</Tag>
<Tag defaultSelected tone="success">오늘 출발</Tag>`}
        >
          <FilterExample />
        </Example>

        <Example
          title="하나만 고르기"
          description="selectionMode=&quot;single&quot;이면 하나까지(다시 누르면 해제). 값은 늘 배열입니다. disabled 항목은 화살표가 건너뜁니다."
          stage="start"
          code={`const [size, setSize] = useState<string[]>(["m"]);

<TagGroup label="사이즈" selectionMode="single" value={size} onValueChange={setSize}>
  <TagGroup.Item value="s">S</TagGroup.Item>
  <TagGroup.Item value="m">M</TagGroup.Item>
  <TagGroup.Item value="l">L</TagGroup.Item>
  <TagGroup.Item value="xl" disabled>XL (품절)</TagGroup.Item>
</TagGroup>`}
        >
          <SizeExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tag"
          note="네이티브 <span>의 속성을 받습니다(고를 수 있는 태그는 <button>이 되어 그 속성을 받습니다)."
          rows={[
            { name: "tone", type: '"neutral" | "accent" | "success" | "warning" | "danger"', default: '"neutral"', description: "Badge와 같은 색." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "칩 높이." },
            { name: "icon", type: "ReactNode", description: "앞쪽 장식 아이콘(14px)." },
            { name: "onRemove", type: "() => void", description: "× 버튼을 붙이고 누르면 부릅니다. 고를 수 있는 태그에서는 쓰지 않습니다." },
            { name: "removeLabel", type: "string", default: '"<글자> 삭제"', description: "× 버튼의 이름. 글자가 아닌 내용이면 기본 \"삭제\"." },
            { name: "selected / defaultSelected", type: "boolean", description: "주면 태그가 토글 버튼(aria-pressed)이 되고 켜지면 체크를 보입니다." },
            { name: "onSelectedChange", type: "(selected: boolean) => void", description: "눌러서 바뀔 때. 이것만 줘도 고를 수 있는 태그가 됩니다." },
            { name: "disabled", type: "boolean", description: "흐리게 하고 버튼을 끕니다." },
          ]}
        />
        <PropsTable
          title="TagGroup"
          note="role=&quot;grid&quot;인 <div>의 속성을 받습니다(defaultValue·onChange 제외)."
          rows={[
            { name: "label", type: "string", default: '"태그"', description: "묶음의 접근 가능한 이름(aria-labelledby가 없을 때)." },
            { name: "selectionMode", type: '"none" | "single" | "multiple"', default: '"none"', description: "none은 보여 주고 지우기만, single은 하나까지, multiple은 여러 개." },
            { name: "value / defaultValue", type: "string[]", default: "[]", description: "고른 값들(single에서도 길이 0–1인 배열)." },
            { name: "onValueChange", type: "(value: string[]) => void", description: "고른 값이 바뀔 때." },
            { name: "onRemove", type: "(value: string) => void", description: "있으면 각 태그에 × 버튼이 붙고 Delete/Backspace로 지웁니다. 항목에서 빼야 사라지고, 포커스는 다음 태그로 갑니다." },
            { name: "removeLabel", type: "(text: string) => string", default: '"<글자> 삭제"', description: "× 버튼의 이름." },
            { name: "removedMessage", type: "(text: string) => string", default: '"<글자> 삭제함"', description: "지운 뒤 polite로 읽는 알림. \"\"이면 읽지 않습니다." },
            { name: "emptyLabel", type: "ReactNode", default: '"태그 없음"', description: "태그가 하나도 없을 때." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "모든 태그의 크기." },
            { name: "disabled", type: "boolean", description: "묶음 전체를 끕니다." },
          ]}
        />
        <PropsTable
          title="TagGroup.Item"
          rows={[
            { name: "value", type: "string", required: true, description: "값(고른 값·onRemove에 쓰임)." },
            { name: "children", type: "ReactNode", required: true, description: "보이는 내용." },
            { name: "textValue", type: "string", description: "내용이 글자가 아닐 때 × 버튼 이름과 알림에 쓸 글자." },
            { name: "tone", type: "Tone", default: '"neutral"', description: "Tag와 같은 톤." },
            { name: "icon", type: "ReactNode", description: "앞쪽 장식 아이콘." },
            { name: "disabled", type: "boolean", description: "화살표가 건너뛰고 고르거나 지울 수 없습니다." },
          ]}
        />
      </Props>
    </>
  );
}
