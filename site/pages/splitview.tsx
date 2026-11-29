import { useState } from "react";
import {
  Badge, Button, Field, Input, Select, SplitView, Switch, toast, useSplitView, useSplitViewNavigation,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import "./splitview.css";

/* ---------- Data ---------- */

type Task = { id: string; title: string; owner: string; status: string; due: string };
const STATUSES = ["대기", "진행 중", "검토", "완료"];
const TONE: Record<string, "neutral" | "accent" | "warning" | "success"> = { 대기: "neutral", "진행 중": "accent", 검토: "warning", 완료: "success" };
const TASKS: Task[] = [
  ["첫 화면 시안 정리", "김하늘", "진행 중", "12월 2일"],
  ["결제 실패 안내 문구", "이도윤", "검토", "12월 3일"],
  ["온보딩 체크리스트", "박서연", "대기", "12월 5일"],
  ["알림 설정 화면", "최민준", "진행 중", "12월 6일"],
  ["11월 청구서 발송", "정유나", "완료", "11월 30일"],
  ["접근성 점검", "한지우", "대기", "12월 9일"],
  ["출시 공지 초안", "강태오", "검토", "12월 10일"],
  ["팀 일정 동기화", "윤채원", "대기", "12월 12일"],
].map(([title, owner, status, due], i) => ({ id: `T-${104 + i}`, title: title!, owner: owner!, status: status!, due: due! }));

type Invoice = { id: string; customer: string; amount: string; status: string; items: [string, string][] };
const INVOICES: Invoice[] = [
  { id: "INV-1180", customer: "주식회사 다온", amount: "₩432,000", status: "결제 완료", items: [["Team 요금제 · 24석", "₩384,000"], ["추가 저장 공간 100GB", "₩48,000"]] },
  { id: "INV-1173", customer: "한빛 스튜디오", amount: "₩96,000", status: "대기", items: [["Team 요금제 · 6석", "₩96,000"]] },
  { id: "INV-1166", customer: "모래알 출판", amount: "₩1,200,000", status: "실패", items: [["Business 요금제 · 40석", "₩1,200,000"]] },
  { id: "INV-1159", customer: "카페 소금", amount: "₩48,000", status: "환불", items: [["Team 요금제 · 3석", "₩48,000"]] },
];

/* ---------- Playground ---------- */

const controls = {
  navigation: ctl.bool("navigation", true, { description: "useSplitViewNavigation: ↑/↓ 버튼과 J/K." }),
  shortcuts: ctl.bool("shortcuts", true, { description: "J/K. 포커스가 이 SplitView 안에 있을 때만." }),
  guard: ctl.bool("dirty 보호", true, { description: "고친 채 닫거나 옮기면 바닥에서 묻습니다." }),
  minSize: ctl.number("minSize", 380, { min: 280, max: 600, step: 20 }),
  defaultSize: ctl.number("defaultSize", 460, { min: 320, max: 800, step: 20 }),
  sheet: ctl.radio("sheet", ["auto", "never"], "auto", { description: "auto: 화면 900px 이하에서 전체 화면 시트. never: 틀·패널·대화상자 안이라 늘 나란히." }),
};

function TaskList({ tasks, currentId, onPick }: { tasks: Task[]; currentId: string | null; onPick: (id: string) => void }) {
  return (
    <>
      <div className="flex flex-none items-center gap-2 border-b px-5" style={{ height: 56 }}>
        <h3 className="font-semibold">작업</h3>
        <span className="text-sm text-text-hint">{tasks.length}개</span>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto list-none" aria-label="작업 목록">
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
                toast("작업을 저장했습니다", { tone: "success" });
              }}
            >
              <SplitView.PaneHeader title={current.title} subtitle={current.id} />
              <SplitView.PaneBody>
                <div className="grid gap-4">
                  <Field label="제목" required>
                    <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
                  </Field>
                  <Field label="상태">
                    <Select options={STATUSES.map((s) => ({ value: s, label: s }))} value={draft.status} onValueChange={(s) => setDraft({ ...draft, status: s })} />
                  </Field>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <dt className="text-text-hint">담당</dt><dd>{current.owner}</dd>
                    <dt className="text-text-hint">마감</dt><dd>{current.due}</dd>
                  </dl>
                </div>
              </SplitView.PaneBody>
              <SplitView.PaneFooter>
                <SplitView.Status state={changed ? "dirty" : "idle"}>{changed ? "저장하지 않은 변경" : "저장됨"}</SplitView.Status>
                <Button variant="secondary" disabled={!changed} onClick={() => setDraft(current)}>되돌리기</Button>
                <Button type="submit" disabled={!changed}>저장</Button>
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
      <SplitView open={!!inv} onOpenChange={(o) => !o && setId(null)} size={size} onSizeChange={setSize} onSizeCommit={(w) => toast(`상세 칸 너비 ${w}px를 저장했습니다`)} shortcuts={false}>
        <SplitView.List>
          <ul className="min-h-0 flex-1 overflow-y-auto list-none" aria-label="청구서 목록">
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
                  <p className="text-sm text-text-hint">상태: {inv.status}</p>
                  <ul className="grid gap-2 list-none text-sm">
                    {inv.items.map(([what, cost]) => (
                      <li key={what} className="flex justify-between gap-4 border-b pb-2"><span>{what}</span><span className="font-mono">{cost}</span></li>
                    ))}
                  </ul>
                  <p className="flex justify-between font-semibold"><span>합계</span><span className="font-mono">{inv.amount}</span></p>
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
  return <Button variant="secondary" size="sm" onClick={openPane} disabled={open}>알림 설정 열기</Button>;
}

function SettingsExample() {
  return (
    <div className="w-full overflow-hidden rounded-lg bg-surface ring" style={{ height: 360 }}>
      <SplitView shortcuts={false}>
        <SplitView.List>
          <div className="grid content-start gap-3 p-5">
            <h4 className="font-semibold">프로젝트 설정</h4>
            <p className="text-sm text-text-hint">상태를 들고 있지 않아도 됩니다. 안쪽 부품이 useSplitView()로 상세 칸을 엽니다.</p>
            <div><OpenButton /></div>
          </div>
        </SplitView.List>
        <SplitView.Pane>
          <SplitView.PaneHeader title="알림" />
          <SplitView.PaneBody>
            <div className="grid gap-3">
              <Switch label="새 댓글" defaultChecked />
              <Switch label="작업 배정" defaultChecked />
              <Switch label="주간 요약 메일" />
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
        description="행을 눌러 상세 칸을 엽니다. 가장자리를 끌어 너비를 바꾸고, 제목을 고친 채 닫아 보세요. 화면이 900px 이하면 전체 화면 시트입니다(sheet=&quot;never&quot;면 틀 안에서 늘 나란히)."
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
            `<SplitView.Pane>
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
</SplitView.Pane>`,
          ])}`)
        }
      />

      <Examples>
        <Example
          title="청구서 보기: 너비 기억하기"
          description="size·onSizeChange로 너비를 제어하고, 끌기가 끝날 때 한 번 오는 onSizeCommit에서 저장합니다. 여기서는 J/K를 껐습니다(shortcuts={false})."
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
          title="상태 없이 열기: useSplitView"
          description="SplitView 안의 부품은 useSplitView()로 열림 상태와 openPane·requestClose를 씁니다."
          stage="fill"
          code={`function OpenButton() {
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
</SplitView>`}
        >
          <SettingsExample />
        </Example>
      </Examples>

      <Props description="SplitView는 부모의 높이를 채웁니다(height: 100%). 높이가 정해진 상자 안에 두세요.">
        <PropsTable
          title="SplitView"
          note="부품: SplitView.List, Pane, PaneHeader, PaneBody, PaneFooter, Status (이름 있는 export: SplitViewList 등)."
          rows={[
            { name: "open / defaultOpen", type: "boolean", default: "false", description: "상세 칸 열림(제어·비제어)." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "Esc·닫기·뒤로·스와이프로 닫기를 요청하고 막는 것이 없을 때 false로." },
            { name: "size / defaultSize", type: "number", default: "--peek-w 토큰", description: "상세 칸 너비(px). 손잡이를 두 번 누르면 기본값으로." },
            { name: "minSize", type: "number", default: "380", description: "가장 좁은 너비." },
            { name: "maxSize", type: "number", description: "가장 넓은 너비. 목록은 늘 320px 이상 남습니다." },
            { name: "onSizeChange", type: "(size: number) => void", description: "끄는 동안 매번." },
            { name: "onSizeCommit", type: "(size: number) => void", description: "조절이 끝날 때 한 번(저장할 때)." },
            { name: "shortcuts", type: "boolean", default: "true", description: "J/K로 다음·이전. 포커스가 이 SplitView 안에 있을 때만 동작합니다." },
            { name: "dirty", type: "boolean", default: "false", description: "저장하지 않은 변경. 닫거나 옮기면 바닥에서 먼저 묻습니다." },
            { name: "onRequestClose", type: "() => boolean | void", description: "닫기 요청마다. false면 거절(저장 중 등)." },
            { name: "onDiscard", type: "() => void", description: "변경을 버리기로 했을 때, 닫기·이동 직전." },
            { name: "navigation", type: "SplitViewNavigation", description: "useSplitViewNavigation의 결과." },
            { name: "labels", type: "Partial<SplitViewLabels>", description: "close·back·prev·next·resize·keepEditing·discard*·ask* 문구." },
            { name: "sheet", type: '"auto" | "never"', default: '"auto"', description: "auto: 화면 폭 900px 이하에서 상세 칸이 전체 화면 시트(페이지 전체인 SplitView). never: 늘 나란히(틀·패널·대화상자 안처럼 화면 폭이 자리를 말해 주지 않을 때). 그래도 목록은 320px를 남깁니다." },
          ]}
        />
        <PropsTable
          title="SplitView.PaneHeader"
          rows={[
            { name: "title", type: "ReactNode", required: true, description: "상세 칸의 접근 가능한 이름이자 제목." },
            { name: "subtitle", type: "ReactNode", description: "제목 옆의 짧은 id나 정보(폰에서는 숨김)." },
            { name: "onPrev / onNext", type: "(() => void) | null", description: "↑/↓ 버튼. 기본은 navigation, null이면 비활성." },
            { name: "children", type: "ReactNode", description: "↑/↓와 닫기 사이의 추가 동작." },
          ]}
        />
        <PropsTable
          title="SplitView.Status"
          rows={[
            { name: "state", type: '"idle" | "dirty" | "saved"', default: '"idle"', description: "dirty는 경고 점(글자가 바뀌면 고동), saved는 성공 색." },
          ]}
        />
        <PropsTable
          title="useSplitViewNavigation(items, current, onNavigate)"
          note="items는 Object.is로 비교하니 객체를 매번 새로 만든다면 id를 넘기세요."
          rows={[
            { name: "items", type: "readonly T[]", required: true, description: "이동할 순서." },
            { name: "current", type: "T | null | undefined", required: true, description: "지금 열린 항목." },
            { name: "onNavigate", type: "(item: T) => void", required: true, description: "항목을 보여 줄 때(미저장 보호를 거친 뒤)." },
            { name: "반환", type: "SplitViewNavigation<T>", description: "{ index, current, prev, next, go, goPrev, goNext, guard }. go(item)으로 행을 열면 보호를 거칩니다." },
          ]}
        />
        <PropsTable
          title="useSplitView()"
          note="SplitView 안에서만."
          rows={[
            { name: "반환", type: "{ open, narrow, asking, requestClose, attempt, openPane }", description: "열림·좁은 화면·확인 중 상태와 보호되는 동작." },
          ]}
        />
      </Props>
    </>
  );
}
