import { useState } from "react";
import { Sortable, arrayMove, moveBetween } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  orientation: ctl.radio("orientation", ["vertical", "horizontal", "grid"], "vertical"),
  handle: ctl.bool(tr("손잡이", "Grip"), true, { description: tr("손잡이로만 끕니다. 항목 안에 버튼이 있으면 필요합니다.", "Drag by the grip only; needed when an item holds controls.") }),
  disabled: ctl.bool(tr("비활성 항목", "Disabled item"), false),
  rtl: rtlControl,
};

const stepsOf = () => [tr("접수", "Received"), tr("결제 확인", "Paid"), tr("포장", "Packed"), tr("출고", "Shipped"), tr("배송 완료", "Delivered")];

function Demo({ orientation, handle, disabled }: { orientation: "vertical" | "horizontal" | "grid"; handle: boolean; disabled: boolean }) {
  const [items, setItems] = useState(stepsOf);
  return (
    <div style={{ width: orientation === "vertical" ? 320 : "100%" }}>
      <Sortable label={tr("주문 처리 단계", "Order steps")} orientation={orientation} onReorder={(from, to) => setItems((s) => arrayMove(s, from, to))}>
        {items.map((s, i) => (
          <Sortable.Item key={s} value={s} disabled={disabled && i === items.length - 1}>
            {handle && <Sortable.Handle />}
            {s}
          </Sortable.Item>
        ))}
      </Sortable>
    </div>
  );
}

function Board() {
  const [lists, setLists] = useState<Record<string, string[]>>(() => ({
    todo: [tr("문구 다듬기", "Polish copy"), tr("환불 API", "Refund API"), tr("CSV 내보내기", "CSV export")],
    done: [tr("차트 색", "Chart colours")],
  }));
  const names: Record<string, string> = { todo: tr("할 일", "To do"), done: tr("완료", "Done") };
  return (
    <Sortable.Group onMove={(move) => setLists((l) => moveBetween(l, move))}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, width: "100%" }}>
        {Object.entries(lists).map(([key, items]) => (
          <div key={key} style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <strong style={{ fontSize: "var(--text-sm)" }}>{names[key]}</strong>
            <Sortable listId={key} label={names[key]} style={{ minHeight: 96, padding: 4, borderRadius: 8, background: "var(--color-fill)" }}>
              {items.map((t) => <Sortable.Item key={t} value={t}>{t}</Sortable.Item>)}
            </Sortable>
          </div>
        ))}
      </div>
    </Sortable.Group>
  );
}

export default function SortablePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("끌거나, Tab으로 가서 Space로 들고 화살표로 옮긴 뒤 Space로 놓아 보세요. Esc는 취소합니다.", "Drag, or Tab to an item, press Space, move with the arrows and press Space again. Escape cancels.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Demo orientation={v.orientation} handle={v.handle} disabled={v.disabled} />
          </Dir>
        )}
        code={(v) =>
          snippet(["Sortable", "arrayMove"], dirCode(v.rtl, jsx("Sortable", {
            label: tr("주문 처리 단계", "Order steps"),
            orientation: v.orientation === "vertical" ? undefined : v.orientation,
            onReorder: raw("(from, to) => setSteps((s) => arrayMove(s, from, to))"),
          }, [
            `{steps.map((s) => (\n  <Sortable.Item key={s} value={s}${v.disabled ? " disabled={s === last}" : ""}>${v.handle ? "<Sortable.Handle />" : ""}{s}</Sortable.Item>\n))}`,
          ])))
        }
      />

      <Examples>
        <Example
          title={tr("목록 사이 옮기기", "Between lists")}
          description={tr("Sortable.Group 안의 목록끼리 항목을 주고받습니다(칸반). 키보드로는 들고 ←/→로 옆 목록으로 갑니다. onMove의 move를 moveBetween에 넘기면 새 목록들이 나옵니다.", "Lists in a Sortable.Group trade items (a board). From the keyboard, pick one up and ←/→ moves it to the next list. Pass onMove's move to moveBetween for the new lists.")}
          code={`<Sortable.Group onMove={(move) => setLists((l) => moveBetween(l, move))}>
  {Object.entries(lists).map(([key, items]) => (
    <Sortable key={key} listId={key} label={names[key]}>
      {items.map((t) => <Sortable.Item key={t} value={t}>{t}</Sortable.Item>)}
    </Sortable>
  ))}
</Sortable.Group>`}
        >
          <Board />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Sortable"
          note={tr("네이티브 속성은 role=\"list\" 상자로 갑니다. 동작 줄이기에서는 비켜 주기·착지 모션 없이 바로 자리를 잡습니다.", "Native attributes go to the role=\"list\" box. With reduced motion, items take their places at once (no sliding or landing).")}
          rows={[
            { name: "onReorder", type: "(from: number, to: number) => void", description: tr("같은 목록 안에서 옮김. arrayMove(list, from, to)로 새 배열.", "Moved within this list; arrayMove(list, from, to) gives the new array.") },
            { name: "value / defaultValue / onValueChange", type: "string[]", description: tr("항목 value의 순서로 관리할 때.", "When the order is kept as the items' values.") },
            { name: "orientation", type: '"vertical" | "horizontal" | "grid"', default: '"vertical"', description: tr("세로는 ↑/↓, 가로는 ←/→(RTL 반대), 격자는 네 방향.", "Vertical: ↑/↓. Horizontal: ←/→ (mirrored in RTL). Grid: all four.") },
            { name: "label", type: "string", description: tr("목록 이름(aria-label). 다른 목록으로 옮길 때 알림에 쓰입니다.", "The list's name (aria-label), used in announcements across lists.") },
            { name: "listId", type: "string", description: tr("Group 안에서 이 목록의 키(SortableMove의 list).", "This list's key in a Group (SortableMove's list).") },
            { name: "disabled", type: "boolean", default: "false", description: tr("들 수도, 다른 목록에서 넣을 수도 없음.", "Nothing picked up here, nothing dropped in.") },
            { name: "instructions", type: "string", description: tr("항목을 설명하는 키보드 안내(기본 내장 문구).", "The keyboard instructions items are described by (built-in by default).") },
          ]}
        />
        <PropsTable
          title="Sortable.Item · Sortable.Handle · Sortable.Group"
          rows={[
            { name: "Item value", type: "string", required: true, description: tr("항목 키. 그룹 안에서 고유.", "The item's key, unique in a group.") },
            { name: "Item disabled", type: "boolean", description: tr("들 수 없지만 비켜 주기는 합니다.", "Can't be picked up; still steps aside.") },
            { name: "Item label", type: "string", description: tr("알림과 손잡이 이름에 쓸 이름(기본 항목 글자).", "Its name in announcements and on the grip (default: its text).") },
            { name: "Handle label", type: "string", default: tr('"{항목} 옮기기"', '"Reorder {item}"'), description: tr("손잡이 이름. 손잡이가 있으면 손잡이로만 끌고, 손잡이가 Tab 정거장입니다.", "The grip's name. With a grip, only the grip drags and it is the Tab stop.") },
            { name: "Group onMove", type: "(move: SortableMove) => void", description: tr("{ value, from: { list, index }, to: { list, index } }.", "{ value, from: { list, index }, to: { list, index } }.") },
          ]}
        />
      </Props>
    </>
  );
}
