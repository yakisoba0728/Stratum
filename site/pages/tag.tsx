import { useState } from "react";
import { Button, Tag, TagGroup } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const TONES = ["neutral", "accent", "success", "warning", "danger"] as const;
const LABELS = tr(["디자인", "긴급", "다음 주", "결제", "회의록", "번역"], ["Design", "Urgent", "Next week", "Billing", "Minutes", "Translation"]);

const controls = {
  kind: ctl.radio(tr("컴포넌트", "Component"), [{ value: "tag", label: "Tag" }, { value: "group", label: "TagGroup" }], "tag"),
  tone: ctl.select("tone", TONES, "neutral"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  label: ctl.text(tr("내용", "Content"), tr("진행 중", "In progress"), { when: (v) => v.kind === "tag" }),
  icon: ctl.bool("icon", false, { when: (v) => v.kind === "tag" }),
  behavior: ctl.radio(tr("동작", "Behavior"), [{ value: "static", label: tr("표시만", "Display only") }, { value: "remove", label: "onRemove" }, { value: "select", label: "selected" }], "static", { when: (v) => v.kind === "tag" }),
  selectionMode: ctl.radio("selectionMode", ["none", "single", "multiple"], "multiple", { when: (v) => v.kind === "group" }),
  removable: ctl.bool("onRemove", true, { description: tr("× 버튼과 Delete/Backspace로 지웁니다.", "Remove with the × button or Delete/Backspace."), when: (v) => v.kind === "group" }),
  disabled: ctl.bool("disabled"),
  rtl: rtlControl,
};

function PlayGroup({ v }: { v: Values<typeof controls> }) {
  const [items, setItems] = useState(LABELS);
  const [value, setValue] = useState<string[]>([LABELS[0]!]);
  return (
    <div className="grid w-full min-w-0 gap-3">
      <TagGroup
        label={tr("파일 라벨", "File labels")}
        selectionMode={v.selectionMode}
        value={value}
        onValueChange={setValue}
        onRemove={v.removable ? (x) => setItems((l) => l.filter((y) => y !== x)) : undefined}
        size={v.size}
        disabled={v.disabled}
      >
        {items.map((l) => <TagGroup.Item key={l} value={l} tone={l === LABELS[1] ? "danger" : v.tone}>{l}</TagGroup.Item>)}
      </TagGroup>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" disabled={items.length === LABELS.length} onClick={() => setItems(LABELS)}>{tr("다시 채우기", "Refill")}</Button>
        {v.selectionMode !== "none" && <span className="text-sm text-text-hint">{tr("고른 값", "Selected")}: {value.join(", ") || tr("없음", "none")}</span>}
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
    return gone ? <Button size="sm" variant="secondary" onClick={() => setGone(false)}>{tr("되살리기", "Restore")}</Button> : <Tag {...common} onRemove={() => setGone(true)}>{v.label}</Tag>;
  return <Tag {...common}>{v.label}</Tag>;
}

const FILTERS = tr(["PDF", "이미지", "지난 7일"], ["PDF", "Images", "Last 7 days"]);

function FilterExample() {
  const [filters, setFilters] = useState(FILTERS);
  const [free, setFree] = useState(false);
  return (
    <div className="grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-text-hint">{tr("필터", "Filters")}</span>
        {filters.map((f) => <Tag key={f} onRemove={() => setFilters((x) => x.filter((y) => y !== f))}>{f}</Tag>)}
        {filters.length === 0 && <Button size="sm" variant="transparent" onClick={() => setFilters(FILTERS)}>{tr("필터 되돌리기", "Restore filters")}</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tag selected={free} onSelectedChange={setFree}>{tr("무료 배송", "Free shipping")}</Tag>
        <Tag defaultSelected tone="success">{tr("오늘 출발", "Ships today")}</Tag>
      </div>
    </div>
  );
}

function SizeExample() {
  const [size, setSize] = useState<string[]>(["m"]);
  return (
    <div className="grid gap-2">
      <TagGroup label={tr("사이즈", "Size")} selectionMode="single" value={size} onValueChange={setSize}>
        <TagGroup.Item value="s">S</TagGroup.Item>
        <TagGroup.Item value="m">M</TagGroup.Item>
        <TagGroup.Item value="l">L</TagGroup.Item>
        <TagGroup.Item value="xl" disabled>{tr("XL (품절)", "XL (sold out)")}</TagGroup.Item>
      </TagGroup>
      <p className="text-sm text-text-hint">{tr("고른 사이즈", "Selected size")}: {size.join(", ") || tr("없음", "none")}</p>
    </div>
  );
}

export default function TagPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("Tab 정거장은 하나입니다. 화살표로 옮기고 Delete로 지워 보세요.", "It's a single Tab stop. Move with the arrow keys and remove with Delete.")}
        render={(v) => <Dir rtl={v.rtl}>{v.kind === "group" ? <PlayGroup key={`${v.removable}`} v={v} /> : <PlayTag v={v} />}</Dir>}
        code={(v) =>
          v.kind === "group"
            ? snippet(["TagGroup"], `const [items, setItems] = useState(${tr('["디자인", "긴급", "다음 주"]', '["Design", "Urgent", "Next week"]')});
${v.selectionMode !== "none" ? `const [value, setValue] = useState<string[]>(${tr('["디자인"]', '["Design"]')});\n` : ""}
${dirCode(v.rtl, jsx("TagGroup", {
                label: tr("파일 라벨", "File labels"),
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
          title={tr("톤", "Tones")}
          description={tr("높이는 TagInput의 칩과 같습니다.", "The same height as TagInput's chips.")}
          code={tr(`<div className="flex flex-wrap items-center gap-2">
  <Tag>보관됨</Tag>
  <Tag tone="accent">진행 중</Tag>
  <Tag tone="success">결제 완료</Tag>
  <Tag tone="warning">검토 대기</Tag>
  <Tag tone="danger">실패</Tag>
  <Tag tone="accent" icon={<StarIcon />}>즐겨찾기</Tag>
  <Tag size="sm">작은 태그</Tag>
</div>`, `<div className="flex flex-wrap items-center gap-2">
  <Tag>Archived</Tag>
  <Tag tone="accent">In progress</Tag>
  <Tag tone="success">Paid</Tag>
  <Tag tone="warning">Awaiting review</Tag>
  <Tag tone="danger">Failed</Tag>
  <Tag tone="accent" icon={<StarIcon />}>Favorite</Tag>
  <Tag size="sm">Small tag</Tag>
</div>`)}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{tr("보관됨", "Archived")}</Tag>
            <Tag tone="accent">{tr("진행 중", "In progress")}</Tag>
            <Tag tone="success">{tr("결제 완료", "Paid")}</Tag>
            <Tag tone="warning">{tr("검토 대기", "Awaiting review")}</Tag>
            <Tag tone="danger">{tr("실패", "Failed")}</Tag>
            <Tag tone="accent" icon={I.star}>{tr("즐겨찾기", "Favorite")}</Tag>
            <Tag size="sm">{tr("작은 태그", "Small tag")}</Tag>
          </div>
        </Example>

        <Example
          title={tr("걸러 보기 필터", "Filter chips")}
          description={tr("한 Tag에 onRemove와 selected를 함께 쓸 수 없습니다(TagGroup은 됩니다).", "A single Tag can't have both onRemove and selected (a TagGroup can).")}
          stage="start"
          code={tr(`const [filters, setFilters] = useState(["PDF", "이미지", "지난 7일"]);
const [free, setFree] = useState(false);

{filters.map((f) => (
  <Tag key={f} onRemove={() => setFilters((x) => x.filter((y) => y !== f))}>{f}</Tag>
))}
<Tag selected={free} onSelectedChange={setFree}>무료 배송</Tag>
<Tag defaultSelected tone="success">오늘 출발</Tag>`, `const [filters, setFilters] = useState(["PDF", "Images", "Last 7 days"]);
const [free, setFree] = useState(false);

{filters.map((f) => (
  <Tag key={f} onRemove={() => setFilters((x) => x.filter((y) => y !== f))}>{f}</Tag>
))}
<Tag selected={free} onSelectedChange={setFree}>Free shipping</Tag>
<Tag defaultSelected tone="success">Ships today</Tag>`)}
        >
          <FilterExample />
        </Example>

        <Example
          title={tr("하나만 고르기", "Single selection")}
          description={tr("다시 누르면 해제됩니다. 값은 single에서도 배열입니다.", "Clicking again deselects. The value is an array even in single mode.")}
          stage="start"
          code={tr(`const [size, setSize] = useState<string[]>(["m"]);

<TagGroup label="사이즈" selectionMode="single" value={size} onValueChange={setSize}>
  <TagGroup.Item value="s">S</TagGroup.Item>
  <TagGroup.Item value="m">M</TagGroup.Item>
  <TagGroup.Item value="l">L</TagGroup.Item>
  <TagGroup.Item value="xl" disabled>XL (품절)</TagGroup.Item>
</TagGroup>`, `const [size, setSize] = useState<string[]>(["m"]);

<TagGroup label="Size" selectionMode="single" value={size} onValueChange={setSize}>
  <TagGroup.Item value="s">S</TagGroup.Item>
  <TagGroup.Item value="m">M</TagGroup.Item>
  <TagGroup.Item value="l">L</TagGroup.Item>
  <TagGroup.Item value="xl" disabled>XL (sold out)</TagGroup.Item>
</TagGroup>`)}
        >
          <SizeExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tag"
          note={tr("네이티브 <span> 속성을 받습니다. 고를 수 있는 태그는 <button>입니다.", "Accepts native <span> props. A selectable tag is a <button>.")}
          rows={[
            { name: "tone", type: '"neutral" | "accent" | "success" | "warning" | "danger"', default: '"neutral"', description: tr("Badge와 같은 색.", "The same colors as Badge.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("칩 높이.", "Chip height.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 장식 아이콘(14px).", "A leading decorative icon (14px).") },
            { name: "onRemove", type: "() => void", description: tr("× 버튼을 붙이고 누르면 부릅니다. 고를 수 있는 태그에서는 쓰지 않습니다.", "Adds a × button and calls this when it's pressed. Not for selectable tags.") },
            { name: "removeLabel", type: "string", default: tr('"<글자> 삭제"', '"Remove <text>"'), description: tr("× 버튼의 이름. 글자가 아닌 내용이면 기본 \"삭제\".", "The × button's name. Plain \"Remove\" when the content isn't text.") },
            { name: "selected / defaultSelected", type: "boolean", description: tr("주면 토글 버튼(aria-pressed)이 됩니다.", "Makes it a toggle button (aria-pressed).") },
            { name: "onSelectedChange", type: "(selected: boolean) => void", description: tr("눌러서 바뀔 때. 이것만 줘도 고를 수 있는 태그가 됩니다.", "Called when toggled. Passing just this makes the tag selectable.") },
            { name: "disabled", type: "boolean", description: tr("흐리게 하고 버튼을 끕니다.", "Dims it and disables the button.") },
          ]}
        />
        <PropsTable
          title="TagGroup"
          note={tr("role=\"grid\"인 <div>의 속성을 받습니다(defaultValue·onChange 제외).", "Accepts props of its role=\"grid\" <div> (except defaultValue and onChange).")}
          rows={[
            { name: "label", type: "string", default: tr('"태그"', '"Tags"'), description: tr("묶음의 접근 가능한 이름(aria-labelledby가 없을 때).", "The group's accessible name (when there's no aria-labelledby).") },
            { name: "selectionMode", type: '"none" | "single" | "multiple"', default: '"none"', description: tr("none이면 고르지 않고 보여 주기만 합니다.", "none only displays tags, without selection.") },
            { name: "value / defaultValue", type: "string[]", default: "[]", description: tr("고른 값들(single에서도 길이 0–1인 배열).", "The selected values (an array of 0–1 items even in single mode).") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("고른 값이 바뀔 때.", "Called when the selection changes.") },
            { name: "onRemove", type: "(value: string) => void", description: tr("있으면 × 버튼이 붙습니다. 항목에서 직접 빼야 사라집니다.", "Adds × buttons. The tag disappears only when you remove it from your items.") },
            { name: "removeLabel", type: "(text: string) => string", default: tr('"<글자> 삭제"', '"Remove <text>"'), description: tr("× 버튼의 이름.", "The × button's name.") },
            { name: "removedMessage", type: "(text: string) => string", default: tr('"<글자> 삭제함"', '"<text> removed"'), description: tr("지운 뒤 polite로 읽는 알림. \"\"이면 읽지 않습니다.", "The polite announcement after removal. \"\" announces nothing.") },
            { name: "emptyLabel", type: "ReactNode", default: tr('"태그 없음"', '"No tags"'), description: tr("태그가 하나도 없을 때.", "Shown when there are no tags.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("모든 태그의 크기.", "The size of every tag.") },
            { name: "disabled", type: "boolean", description: tr("묶음 전체를 끕니다.", "Disables the whole group.") },
          ]}
        />
        <PropsTable
          title="TagGroup.Item"
          rows={[
            { name: "value", type: "string", required: true, description: tr("값(고른 값·onRemove에 쓰임).", "The value (used for selection and onRemove).") },
            { name: "children", type: "ReactNode", required: true, description: tr("보이는 내용.", "The visible content.") },
            { name: "textValue", type: "string", description: tr("내용이 글자가 아닐 때 × 버튼 이름과 알림에 쓸 글자.", "Text for the × button's name and announcements when the content isn't text.") },
            { name: "tone", type: "Tone", default: '"neutral"', description: tr("Tag와 같은 톤.", "The same tones as Tag.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 장식 아이콘.", "A leading decorative icon.") },
            { name: "disabled", type: "boolean", description: tr("화살표가 건너뛰고 고르거나 지울 수 없습니다.", "Skipped by arrow keys; can't be selected or removed.") },
          ]}
        />
      </Props>
    </>
  );
}
