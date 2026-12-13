import { useState } from "react";
import { Badge } from "../../src/react/badge";
import { Sortable, arrayMove, moveBetween, type SortableMove } from "../../src/react/sortable";

export const title = "Sortable";

const card = "grid gap-3 rounded-lg bg-surface p-5 ring";

type Task = { id: string; title: string; tag: string };
const initialBoard: Record<string, Task[]> = {
  todo: [
    { id: "t1", title: "결제 실패 알림 문구 다듬기", tag: "문구" },
    { id: "t2", title: "환불 API 응답 시간 줄이기", tag: "백엔드" },
    { id: "t3", title: "주문 내보내기 CSV", tag: "기능" },
  ],
  doing: [{ id: "t4", title: "대시보드 차트 색 정리", tag: "디자인" }],
  done: [],
};
const columnNames: Record<string, string> = { todo: "할 일", doing: "진행 중", done: "완료" };

export default function SortablePage() {
  const [steps, setSteps] = useState(["접수", "결제 확인", "포장", "출고", "배송 완료"]);
  const [log, setLog] = useState("");
  const [tabs, setTabs] = useState(["개요", "주문", "고객", "정산"]);
  const [widgets, setWidgets] = useState(["매출", "주문 수", "방문자", "전환율", "환불", "재고 경고"]);
  const [board, setBoard] = useState(initialBoard);
  const [moved, setMoved] = useState("");

  const onMove = (m: SortableMove) => {
    setBoard((b) => moveBetween(b, m));
    setMoved(`${m.value}: ${m.from.list}#${m.from.index} → ${m.to.list}#${m.to.index}`);
  };

  return (
    <div className="grid max-w-4xl gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Sortable</h1>
        <p className="text-text-hint">끌어서 순서를 바꿉니다. 손잡이·항목 끌기, 터치 길게 누르기, 키보드(Space로 들고 화살표, Space로 놓기, Esc 취소), 목록 사이 옮기기.</p>
      </header>

      <section className={card} aria-labelledby="h-steps">
        <h2 id="h-steps" className="text-base font-semibold">주문 처리 단계 (손잡이, 비활성)</h2>
        <Sortable
          label="주문 처리 단계"
          data-testid="steps"
          onReorder={(from, to) => {
            setSteps((s) => arrayMove(s, from, to));
            setLog(`${from} → ${to}`);
          }}
        >
          {steps.map((s, i) => (
            <Sortable.Item key={s} value={s} disabled={s === "배송 완료"}>
              <Sortable.Handle />
              <span className="flex-1">{i + 1}. {s}</span>
              {s === "배송 완료" && <Badge>고정</Badge>}
            </Sortable.Item>
          ))}
        </Sortable>
        <p className="text-sm text-text-hint">마지막 이동: <output data-testid="steps-log">{log || "없음"}</output></p>
      </section>

      <section className={card} aria-labelledby="h-tabs">
        <h2 id="h-tabs" className="text-base font-semibold">탭 순서 (가로, 항목 전체를 끌기)</h2>
        <Sortable label="탭 순서" orientation="horizontal" value={tabs} onValueChange={setTabs} data-testid="tabs">
          {tabs.map((t) => <Sortable.Item key={t} value={t}>{t}</Sortable.Item>)}
        </Sortable>
        <p className="text-sm text-text-hint">순서: <output data-testid="tabs-value">{tabs.join(",")}</output></p>
      </section>

      <section className={card} aria-labelledby="h-widgets">
        <h2 id="h-widgets" className="text-base font-semibold">대시보드 위젯 (격자)</h2>
        <Sortable label="위젯" orientation="grid" value={widgets} onValueChange={setWidgets} data-testid="widgets" style={{ ["--sortable-min" as string]: "140px" }}>
          {widgets.map((w) => (
            <Sortable.Item key={w} value={w} style={{ minHeight: 72, alignItems: "flex-start", flexDirection: "column" }}>
              <span className="text-sm text-text-hint">{w}</span>
              <strong className="tabular-nums">{(w.length * 1234).toLocaleString("ko-KR")}</strong>
            </Sortable.Item>
          ))}
        </Sortable>
        <p className="text-sm text-text-hint">순서: <output data-testid="widgets-value">{widgets.join(",")}</output></p>
      </section>

      <section className={card} aria-labelledby="h-board">
        <h2 id="h-board" className="text-base font-semibold">작업 보드 (목록 사이 옮기기)</h2>
        <Sortable.Group onMove={onMove}>
          <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            {Object.entries(board).map(([key, tasks]) => (
              <div key={key} className="grid content-start gap-2">
                <h3 className="text-sm font-semibold" id={`col-${key}`}>{columnNames[key]} <span className="text-text-hint">{tasks.length}</span></h3>
                <Sortable listId={key} label={columnNames[key]} data-testid={`col-${key}`} style={{ minHeight: 120, padding: 4, borderRadius: 8, background: "var(--color-fill)" }}>
                  {tasks.map((t) => (
                    <Sortable.Item key={t.id} value={t.id} label={t.title} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                      <span className="text-sm">{t.title}</span>
                      <Badge>{t.tag}</Badge>
                    </Sortable.Item>
                  ))}
                </Sortable>
              </div>
            ))}
          </div>
        </Sortable.Group>
        <p className="text-sm text-text-hint">마지막 이동: <output data-testid="board-log">{moved || "없음"}</output></p>
      </section>
    </div>
  );
}
