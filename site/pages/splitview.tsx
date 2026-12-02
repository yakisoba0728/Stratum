import { useState } from "react";
import {
  Badge, Button, Field, Input, Select, SplitView, Switch, toast, useSplitView, useSplitViewNavigation,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import "./splitview.css";

/* ---------- Data ---------- */

type Task = { id: string; title: string; owner: string; status: string; due: string };
const STATUSES = tr(["대기", "진행 중", "검토", "완료"], ["Waiting", "In progress", "In review", "Done"]);
const TONE: Record<string, "neutral" | "accent" | "warning" | "success"> = Object.fromEntries(
  STATUSES.map((s, i) => [s, (["neutral", "accent", "warning", "success"] as const)[i]!]),
);
const TASKS: Task[] = tr([
  ["첫 화면 시안 정리", "김하늘", "진행 중", "12월 2일"],
  ["결제 실패 안내 문구", "이도윤", "검토", "12월 3일"],
  ["온보딩 체크리스트", "박서연", "대기", "12월 5일"],
  ["알림 설정 화면", "최민준", "진행 중", "12월 6일"],
  ["11월 청구서 발송", "정유나", "완료", "11월 30일"],
  ["접근성 점검", "한지우", "대기", "12월 9일"],
  ["출시 공지 초안", "강태오", "검토", "12월 10일"],
  ["팀 일정 동기화", "윤채원", "대기", "12월 12일"],
], [
  ["Tidy up the home page mockups", "Alex Kim", "In progress", "Dec 2"],
  ["Payment failure copy", "Jordan Lee", "In review", "Dec 3"],
  ["Onboarding checklist", "Sam Park", "Waiting", "Dec 5"],
  ["Notification settings screen", "Chris Choi", "In progress", "Dec 6"],
  ["Send November invoices", "Taylor Jung", "Done", "Nov 30"],
  ["Accessibility review", "Riley Han", "Waiting", "Dec 9"],
  ["Draft the launch announcement", "Morgan Kang", "In review", "Dec 10"],
  ["Sync team calendars", "Casey Yoon", "Waiting", "Dec 12"],
]).map(([title, owner, status, due], i) => ({ id: `T-${104 + i}`, title: title!, owner: owner!, status: status!, due: due! }));

type Invoice = { id: string; customer: string; amount: string; status: string; items: [string, string][] };
const INVOICES: Invoice[] = tr([
  { id: "INV-1180", customer: "주식회사 다온", amount: "₩432,000", status: "결제 완료", items: [["Team 요금제 · 24석", "₩384,000"], ["추가 저장 공간 100GB", "₩48,000"]] },
  { id: "INV-1173", customer: "한빛 스튜디오", amount: "₩96,000", status: "대기", items: [["Team 요금제 · 6석", "₩96,000"]] },
  { id: "INV-1166", customer: "모래알 출판", amount: "₩1,200,000", status: "실패", items: [["Business 요금제 · 40석", "₩1,200,000"]] },
  { id: "INV-1159", customer: "카페 소금", amount: "₩48,000", status: "환불", items: [["Team 요금제 · 3석", "₩48,000"]] },
], [
  { id: "INV-1180", customer: "Northwind Labs", amount: "$324.00", status: "Paid", items: [["Team plan · 24 seats", "$288.00"], ["Extra storage 100 GB", "$36.00"]] },
  { id: "INV-1173", customer: "Brightline Studio", amount: "$72.00", status: "Pending", items: [["Team plan · 6 seats", "$72.00"]] },
  { id: "INV-1166", customer: "Sandgrain Press", amount: "$900.00", status: "Failed", items: [["Business plan · 40 seats", "$900.00"]] },
  { id: "INV-1159", customer: "Salt Café", amount: "$36.00", status: "Refunded", items: [["Team plan · 3 seats", "$36.00"]] },
]);

/* ---------- Playground ---------- */

const controls = {
  navigation: ctl.bool("navigation", true, { description: tr("useSplitViewNavigation: ↑/↓ 버튼과 J/K.", "useSplitViewNavigation: the ↑/↓ buttons and J/K.") }),
  shortcuts: ctl.bool("shortcuts", true, { description: tr("J/K. 포커스가 이 SplitView 안에 있을 때만.", "J/K, only while focus is inside this SplitView.") }),
  guard: ctl.bool(tr("dirty 보호", "dirty guard"), true, { description: tr("고친 채 닫거나 옮기면 바닥에서 묻습니다.", "Closing or moving with edits asks at the bottom first.") }),
  minSize: ctl.number("minSize", 380, { min: 280, max: 600, step: 20 }),
  defaultSize: ctl.number("defaultSize", 460, { min: 320, max: 800, step: 20 }),
  sheet: ctl.radio("sheet", ["auto", "never"], "auto", { description: tr("auto면 900px 이하에서 전체 화면 시트. never면 늘 나란히.", "auto: a full-screen sheet at 900px and below. never: always side by side.") }),
};

function TaskList({ tasks, currentId, onPick }: { tasks: Task[]; currentId: string | null; onPick: (id: string) => void }) {
  return (
    <>
      <div className="flex flex-none items-center gap-2 border-b px-5" style={{ height: 56 }}>
        <h3 className="font-semibold">{tr("작업", "Tasks")}</h3>
        <span className="text-sm text-text-hint">{tr(`${tasks.length}개`, `${tasks.length}`)}</span>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto list-none" aria-label={tr("작업 목록", "Task list")}>
        {tasks.map((t) => (
          <li key={t.id}>
            <button type="button" className="site-splitview-row" aria-current={t.id === currentId || undefined} onClick={() => onPick(t.id)}>
              <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
              <span className="site-splitview-wide truncate text-sm text-text-hint" style={{ width: 64 }}>{t.owner}</span>
              <Badge tone={TONE[t.status]}>{t.status}</Badge>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Preview({ v }: { v: { navigation: boolean; shortcuts: boolean; guard: boolean; minSize: number; defaultSize: number; sheet: "auto" | "never" } }) {
  const [tasks, setTasks] = useState(TASKS);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Task | null>(null);
  const current = tasks.find((t) => t.id === currentId) ?? null;
  const select = (id: string | null) => {
    setCurrentId(id);
    setDraft(tasks.find((t) => t.id === id) ?? null);
  };
  const nav = useSplitViewNavigation(tasks.map((t) => t.id), currentId, select);
  const changed = !!current && !!draft && (draft.title !== current.title || draft.status !== current.status);
  return (
    <div className="w-full overflow-hidden rounded-lg bg-surface ring" style={{ height: 480 }}>
      <SplitView
        open={!!current}
        onOpenChange={(open) => !open && select(null)}
        navigation={v.navigation ? nav : undefined}
        shortcuts={v.shortcuts}
        dirty={v.guard && changed}
        onDiscard={() => setDraft(current)}
        minSize={v.minSize}
        defaultSize={v.defaultSize}
        sheet={v.sheet}
      >
        <SplitView.List>
          <TaskList tasks={tasks} currentId={currentId} onPick={(id) => (v.navigation ? nav.go(id) : select(id))} />
        </SplitView.List>
        <SplitView.Pane>
          {current && draft && (
            <form
              className="contents"
              onSubmit={(e) => {
                e.preventDefault();
                setTasks((list) => list.map((t) => (t.id === draft.id ? draft : t)));
                toast(tr("작업을 저장했습니다", "Task saved"), { tone: "success" });
              }}
            >
              <SplitView.PaneHeader title={current.title} subtitle={current.id} />
              <SplitView.PaneBody>
                <div className="grid gap-4">
                  <Field label={tr("제목", "Title")} required>
                    <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
                  </Field>
                  <Field label={tr("상태", "Status")}>
                    <Select options={STATUSES.map((s) => ({ value: s, label: s }))} value={draft.status} onValueChange={(s) => setDraft({ ...draft, status: s })} />
                  </Field>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <dt className="text-text-hint">{tr("담당", "Owner")}</dt><dd>{current.owner}</dd>
                    <dt className="text-text-hint">{tr("마감", "Due")}</dt><dd>{current.due}</dd>
                  </dl>
                </div>
              </SplitView.PaneBody>
              <SplitView.PaneFooter>
                <SplitView.Status state={changed ? "dirty" : "idle"}>{changed ? tr("저장하지 않은 변경", "Unsaved changes") : tr("저장됨", "Saved")}</SplitView.Status>
                <Button variant="secondary" disabled={!changed} onClick={() => setDraft(current)}>{tr("되돌리기", "Revert")}</Button>
                <Button type="submit" disabled={!changed}>{tr("저장", "Save")}</Button>
              </SplitView.PaneFooter>
            </form>
          )}
        </SplitView.Pane>
      </SplitView>
    </div>
  );
}

/* ---------- Examples ---------- */

function InvoiceExample() {
  // Starts closed: at ≤900px an open pane is a full-screen sheet, which would cover the page on arrival.
  const [id, setId] = useState<string | null>(null);
  const [size, setSize] = useState(420);
  const inv = INVOICES.find((i) => i.id === id) ?? null;
  return (
    <div className="w-full overflow-hidden rounded-lg bg-surface ring" style={{ height: 420 }}>
      <SplitView open={!!inv} onOpenChange={(o) => !o && setId(null)} size={size} onSizeChange={setSize} onSizeCommit={(w) => toast(tr(`상세 칸 너비 ${w}px를 저장했습니다`, `Saved the pane width: ${w}px`))} shortcuts={false}>
        <SplitView.List>
          <ul className="min-h-0 flex-1 overflow-y-auto list-none" aria-label={tr("청구서 목록", "Invoices")}>
            {INVOICES.map((i) => (
              <li key={i.id}>
                <button type="button" className="site-splitview-row" aria-current={i.id === id || undefined} onClick={() => setId(i.id)}>
                  <span className="font-mono text-sm text-text-hint">{i.id}</span>
                  <span className="min-w-0 flex-1 truncate">{i.customer}</span>
                  <span className="site-splitview-wide font-mono text-sm">{i.amount}</span>
                </button>
              </li>
            ))}
          </ul>
        </SplitView.List>
        <SplitView.Pane>
          {inv && (
            <>
              <SplitView.PaneHeader title={inv.customer} subtitle={inv.id} />
              <SplitView.PaneBody>
                <div className="grid gap-3">
                  <p className="text-sm text-text-hint">{tr("상태", "Status")}: {inv.status}</p>
                  <ul className="grid gap-2 list-none text-sm">
                    {inv.items.map(([what, cost]) => (
                      <li key={what} className="flex justify-between gap-4 border-b pb-2"><span>{what}</span><span className="font-mono">{cost}</span></li>
                    ))}
                  </ul>
                  <p className="flex justify-between font-semibold"><span>{tr("합계", "Total")}</span><span className="font-mono">{inv.amount}</span></p>
                </div>
              </SplitView.PaneBody>
            </>
          )}
        </SplitView.Pane>
      </SplitView>
    </div>
  );
}

function OpenButton() {
  const { open, openPane } = useSplitView();
  return <Button variant="secondary" size="sm" onClick={openPane} disabled={open}>{tr("알림 설정 열기", "Open notification settings")}</Button>;
}

function SettingsExample() {
  return (
    <div className="w-full overflow-hidden rounded-lg bg-surface ring" style={{ height: 360 }}>
      <SplitView shortcuts={false}>
        <SplitView.List>
          <div className="grid content-start gap-3 p-5">
            <h4 className="font-semibold">{tr("프로젝트 설정", "Project settings")}</h4>
            <p className="text-sm text-text-hint">{tr("상태를 들고 있지 않아도 됩니다. 안쪽 부품이 useSplitView()로 상세 칸을 엽니다.", "No state needed here. A part inside opens the pane with useSplitView().")}</p>
            <div><OpenButton /></div>
          </div>
        </SplitView.List>
        <SplitView.Pane>
          <SplitView.PaneHeader title={tr("알림", "Notifications")} />
          <SplitView.PaneBody>
            <div className="grid gap-3">
              <Switch label={tr("새 댓글", "New comments")} defaultChecked />
              <Switch label={tr("작업 배정", "Task assignments")} defaultChecked />
              <Switch label={tr("주간 요약 메일", "Weekly digest email")} />
            </div>
          </SplitView.PaneBody>
        </SplitView.Pane>
      </SplitView>
    </div>
  );
}

export default function SplitViewPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("행을 눌러 열고, 제목을 고친 채 닫아 보세요.", "Click a row to open it, edit the title, then try closing it.")}
        render={(v) => <Preview key={`${v.minSize}-${v.defaultSize}`} v={v} />}
        code={(v) =>
          snippet(["SplitView", "useSplitViewNavigation", "Button"], `const [currentId, setCurrentId] = useState<string | null>(null);
const current = tasks.find((t) => t.id === currentId);
${v.navigation ? "const nav = useSplitViewNavigation(tasks.map((t) => t.id), currentId, setCurrentId);\n" : ""}
${jsx("SplitView", {
            open: raw("!!current"), onOpenChange: raw("(open) => !open && setCurrentId(null)"),
            navigation: v.navigation ? raw("nav") : undefined, shortcuts: v.shortcuts ? undefined : raw("false"),
            dirty: v.guard ? raw("changed") : undefined, onDiscard: v.guard ? raw("revert") : undefined,
            minSize: unless(v.minSize, 380), defaultSize: v.defaultSize, sheet: unless(v.sheet, "auto"),
          }, [
            `<SplitView.List>
  {tasks.map((t) => (
    <button key={t.id} aria-current={t.id === currentId || undefined} onClick={() => ${v.navigation ? "nav.go(t.id)" : "setCurrentId(t.id)"}}>
      {t.title}
    </button>
  ))}
</SplitView.List>`,
            tr(`<SplitView.Pane>
  {current && (
    <>
      <SplitView.PaneHeader title={current.title} subtitle={current.id} />
      <SplitView.PaneBody>…</SplitView.PaneBody>
      <SplitView.PaneFooter>
        <SplitView.Status state={changed ? "dirty" : "idle"}>{changed ? "저장하지 않은 변경" : "저장됨"}</SplitView.Status>
        <Button type="submit">저장</Button>
      </SplitView.PaneFooter>
    </>
  )}
</SplitView.Pane>`, `<SplitView.Pane>
  {current && (
    <>
      <SplitView.PaneHeader title={current.title} subtitle={current.id} />
      <SplitView.PaneBody>…</SplitView.PaneBody>
      <SplitView.PaneFooter>
        <SplitView.Status state={changed ? "dirty" : "idle"}>{changed ? "Unsaved changes" : "Saved"}</SplitView.Status>
        <Button type="submit">Save</Button>
      </SplitView.PaneFooter>
    </>
  )}
</SplitView.Pane>`),
          ])}`)
        }
      />

      <Examples>
        <Example
          title={tr("청구서 보기: 너비 기억하기", "Invoice viewer: remembering the width")}
          description={tr("끌기가 끝날 때 한 번 오는 onSizeCommit에서 저장합니다.", "Save in onSizeCommit, which fires once when the drag ends.")}
          stage="fill"
          code={`const [size, setSize] = useState(savedWidth ?? 420);

<SplitView
  open={!!invoice}
  onOpenChange={(open) => !open && setId(null)}
  size={size}
  onSizeChange={setSize}
  onSizeCommit={(w) => saveWidth(w)}
  shortcuts={false}
>
  <SplitView.List>…</SplitView.List>
  <SplitView.Pane>
    {invoice && (
      <>
        <SplitView.PaneHeader title={invoice.customer} subtitle={invoice.id} />
        <SplitView.PaneBody>…</SplitView.PaneBody>
      </>
    )}
  </SplitView.Pane>
</SplitView>`}
        >
          <InvoiceExample />
        </Example>

        <Example
          title={tr("상태 없이 열기: useSplitView", "Opening without state: useSplitView")}
          description={tr("안쪽 부품에서 openPane·requestClose를 부릅니다.", "Call openPane or requestClose from a part inside.")}
          stage="fill"
          code={tr(`function OpenButton() {
  const { open, openPane } = useSplitView();
  return <Button variant="secondary" size="sm" onClick={openPane} disabled={open}>알림 설정 열기</Button>;
}

<SplitView shortcuts={false}>
  <SplitView.List><OpenButton /></SplitView.List>
  <SplitView.Pane>
    <SplitView.PaneHeader title="알림" />
    <SplitView.PaneBody>
      <Switch label="새 댓글" defaultChecked />
    </SplitView.PaneBody>
  </SplitView.Pane>
</SplitView>`, `function OpenButton() {
  const { open, openPane } = useSplitView();
  return <Button variant="secondary" size="sm" onClick={openPane} disabled={open}>Open notification settings</Button>;
}

<SplitView shortcuts={false}>
  <SplitView.List><OpenButton /></SplitView.List>
  <SplitView.Pane>
    <SplitView.PaneHeader title="Notifications" />
    <SplitView.PaneBody>
      <Switch label="New comments" defaultChecked />
    </SplitView.PaneBody>
  </SplitView.Pane>
</SplitView>`)}
        >
          <SettingsExample />
        </Example>
      </Examples>

      <Props description={tr("부모 높이를 채웁니다. 높이가 정해진 상자 안에 두세요.", "Fills its parent's height. Put it in a box with a set height.")}>
        <PropsTable
          title="SplitView"
          note={tr("부품: SplitView.List, Pane, PaneHeader, PaneBody, PaneFooter, Status (이름 있는 export: SplitViewList 등).", "Parts: SplitView.List, Pane, PaneHeader, PaneBody, PaneFooter, Status (named exports: SplitViewList and so on).")}
          rows={[
            { name: "open / defaultOpen", type: "boolean", default: "false", description: tr("상세 칸 열림(제어·비제어).", "Whether the detail pane is open (controlled or uncontrolled).") },
            { name: "onOpenChange", type: "(open: boolean) => void", description: tr("닫기 요청을 막는 것이 없을 때 false로.", "Called with false when nothing blocks a close request.") },
            { name: "size / defaultSize", type: "number", default: tr("--peek-w 토큰", "--peek-w token"), description: tr("상세 칸 너비(px). 손잡이를 두 번 누르면 기본값으로.", "Detail pane width (px). Double-click the handle to reset it.") },
            { name: "minSize", type: "number", default: "380", description: tr("가장 좁은 너비.", "The narrowest width.") },
            { name: "maxSize", type: "number", description: tr("가장 넓은 너비. 목록은 늘 320px 이상 남습니다.", "The widest width. The list always keeps at least 320px.") },
            { name: "onSizeChange", type: "(size: number) => void", description: tr("끄는 동안 매번.", "Called on every move while dragging.") },
            { name: "onSizeCommit", type: "(size: number) => void", description: tr("조절이 끝날 때 한 번(저장할 때).", "Called once when resizing ends (for saving).") },
            { name: "shortcuts", type: "boolean", default: "true", description: tr("J/K로 다음·이전. 포커스가 안에 있을 때만.", "J/K for next and previous, only while focus is inside.") },
            { name: "dirty", type: "boolean", default: "false", description: tr("저장하지 않은 변경. 닫거나 옮기면 바닥에서 먼저 묻습니다.", "Unsaved changes. Closing or moving asks at the bottom first.") },
            { name: "onRequestClose", type: "() => boolean | void", description: tr("닫기 요청마다. false면 거절(저장 중 등).", "Called on each close request. Return false to refuse (while saving, say).") },
            { name: "onDiscard", type: "() => void", description: tr("변경을 버리기로 했을 때(닫기·이동 직전).", "Called when changes are discarded (just before closing or moving).") },
            { name: "navigation", type: "SplitViewNavigation", description: tr("useSplitViewNavigation의 결과.", "The result of useSplitViewNavigation.") },
            { name: "labels", type: "Partial<SplitViewLabels>", description: tr("close·back·prev·next·resize·keepEditing·discard*·ask* 문구.", "Text for close, back, prev, next, resize, keepEditing, discard* and ask*.") },
            { name: "sheet", type: '"auto" | "never"', default: '"auto"', description: tr("auto면 900px 이하에서 전체 화면 시트, never면 늘 나란히. 패널이나 대화상자 안에서는 never.", "auto: a full-screen sheet at 900px and below; never: always side by side. Use never inside panels and dialogs.") },
          ]}
        />
        <PropsTable
          title="SplitView.PaneHeader"
          rows={[
            { name: "title", type: "ReactNode", required: true, description: tr("상세 칸의 접근 가능한 이름이자 제목.", "The pane's title and accessible name.") },
            { name: "subtitle", type: "ReactNode", description: tr("제목 옆의 짧은 id나 정보(폰에서는 숨김).", "A short id or detail beside the title (hidden on phones).") },
            { name: "onPrev / onNext", type: "(() => void) | null", description: tr("↑/↓ 버튼. 기본은 navigation, null이면 비활성.", "The ↑/↓ buttons. Defaults to navigation; null disables them.") },
            { name: "children", type: "ReactNode", description: tr("↑/↓와 닫기 사이의 추가 동작.", "Extra actions between ↑/↓ and close.") },
          ]}
        />
        <PropsTable
          title="SplitView.Status"
          rows={[
            { name: "state", type: '"idle" | "dirty" | "saved"', default: '"idle"', description: tr("dirty는 경고 점, saved는 성공 색.", "dirty shows a warning dot; saved uses the success color.") },
          ]}
        />
        <PropsTable
          title="useSplitViewNavigation(items, current, onNavigate)"
          note={tr("items는 Object.is로 비교하니 객체를 매번 새로 만든다면 id를 넘기세요.", "items are compared with Object.is, so pass ids if you recreate the objects each render.")}
          rows={[
            { name: "items", type: "readonly T[]", required: true, description: tr("이동할 순서.", "The order to move through.") },
            { name: "current", type: "T | null | undefined", required: true, description: tr("지금 열린 항목.", "The item open now.") },
            { name: "onNavigate", type: "(item: T) => void", required: true, description: tr("항목을 보여 줄 때(미저장 보호를 거친 뒤).", "Called to show an item (after the unsaved-changes guard).") },
            { name: tr("반환", "returns"), type: "SplitViewNavigation<T>", description: tr("{ index, current, prev, next, go, goPrev, goNext, guard }. go(item)으로 행을 열면 보호를 거칩니다.", "{ index, current, prev, next, go, goPrev, goNext, guard }. Opening a row with go(item) goes through the guard.") },
          ]}
        />
        <PropsTable
          title="useSplitView()"
          note={tr("SplitView 안에서만.", "Only inside a SplitView.")}
          rows={[
            { name: tr("반환", "returns"), type: "{ open, narrow, asking, requestClose, attempt, openPane }", description: tr("열림 상태와 보호되는 동작.", "The open state and guarded actions.") },
          ]}
        />
      </Props>
    </>
  );
}
