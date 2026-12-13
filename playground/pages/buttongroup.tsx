import { useState, type ReactNode } from "react";
import { Button, ButtonGroup, IconButton, Menu, SplitButton, Toolbar } from "../../src/react";

export const title = "ButtonGroup · SplitButton";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const I = {
  prev: icon(<path d="m15 18-6-6 6-6" />),
  next: icon(<path d="m9 18 6-6-6-6" />),
  minus: icon(<path d="M5 12h14" />),
  plus: icon(<><path d="M5 12h14" /><path d="M12 5v14" /></>),
  undo: icon(<><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>),
  redo: icon(<><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>),
  send: icon(<><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" /><path d="m21.854 2.147-10.94 10.939" /></>),
};

export default function ButtonGroupPage() {
  const [range, setRange] = useState("주");
  const [zoom, setZoom] = useState(100);
  const [log, setLog] = useState("");
  const [saving, setSaving] = useState(false);
  const save = (what: string) => {
    setLog(what);
    setSaving(true);
    setTimeout(() => setSaving(false), 1200);
  };

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">ButtonGroup · SplitButton</h1>
        <p className="text-text-hint">함께 쓰는 버튼을 한 막대로 붙입니다. 각 버튼은 제 Tab 자리와 제 동작을 가집니다. 눌린 상태가 남는 버튼은 ToggleGroup, 한 Tab 자리에 여러 컨트롤을 두려면 Toolbar를 씁니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-group">
        <h2 id="h-group" className="text-title font-semibold">붙은 묶음</h2>
        <div className="flex flex-wrap items-center gap-4">
          <ButtonGroup aria-label="일정 기간" data-testid="range">
            {["일", "주", "월"].map((r) => <Button key={r} onClick={() => setRange(r)} data-testid={`range-${r}`}>{r}</Button>)}
          </ButtonGroup>
          <span className="text-sm text-text-hint" data-testid="range-out">{range} 보기</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ButtonGroup aria-label="확대" size="sm" data-testid="zoom">
            <IconButton label="축소" icon={I.minus} onClick={() => setZoom((z) => Math.max(25, z - 25))} />
            <Button onClick={() => setZoom(100)}>{zoom}%</Button>
            <IconButton label="확대" icon={I.plus} onClick={() => setZoom((z) => Math.min(400, z + 25))} />
          </ButtonGroup>
          <ButtonGroup aria-label="페이지" variant="primary" size="sm" data-testid="pager">
            <IconButton label="이전 페이지" icon={I.prev} />
            <IconButton label="다음 페이지" icon={I.next} />
          </ButtonGroup>
          <ButtonGroup aria-label="결제 내보내기" variant="transparent" size="sm" disabled data-testid="export">
            <Button>CSV</Button>
            <Button>PDF</Button>
          </ButtonGroup>
        </div>
        <ButtonGroup aria-label="문서 정렬" orientation="vertical" data-testid="vertical" className="w-48">
          <Button>이름순</Button>
          <Button>수정한 날짜순</Button>
          <Button>크기순</Button>
        </ButtonGroup>
        <ButtonGroup aria-label="알림 동작" attached={false} size="sm" data-testid="detached">
          <Button>모두 읽음</Button>
          <Button variant="danger">모두 지우기</Button>
        </ButtonGroup>
        <Toolbar aria-label="편집" data-testid="toolbar">
          <ButtonGroup aria-label="실행 취소" size="sm">
            <IconButton label="되돌리기" icon={I.undo} />
            <IconButton label="다시 하기" icon={I.redo} />
          </ButtonGroup>
          <Button size="sm" variant="secondary">공유</Button>
        </Toolbar>
      </section>

      <section className="grid gap-4" aria-labelledby="h-split">
        <h2 id="h-split" className="text-title font-semibold">SplitButton</h2>
        <div className="flex flex-wrap items-center gap-4">
          <SplitButton
            data-testid="save"
            loading={saving}
            onClick={() => save("저장")}
            menu={
              <>
                <Menu.Item onSelect={() => save("임시 저장")}>임시 저장</Menu.Item>
                <Menu.Item onSelect={() => save("저장하고 닫기")}>저장하고 닫기</Menu.Item>
                <Menu.Separator />
                <Menu.Item tone="danger" onSelect={() => setLog("변경 취소")}>변경 취소</Menu.Item>
              </>
            }
          >
            저장
          </SplitButton>
          <SplitButton
            variant="secondary"
            icon={I.send}
            onClick={() => setLog("메일 보내기")}
            menu={
              <>
                <Menu.Item onSelect={() => setLog("내일 오전 9시 예약")}>내일 오전 9시에 보내기</Menu.Item>
                <Menu.Item onSelect={() => setLog("월요일 예약")}>월요일에 보내기</Menu.Item>
              </>
            }
          >
            보내기
          </SplitButton>
          <SplitButton size="sm" variant="secondary" menuDisabled onClick={() => setLog("배포")} menu={<Menu.Item>스테이징에 배포</Menu.Item>}>
            배포
          </SplitButton>
          <SplitButton size="sm" variant="secondary" disabled menu={<Menu.Item>초대 링크 복사</Menu.Item>}>
            팀원 초대
          </SplitButton>
        </div>
        <output className="text-sm text-text-hint" data-testid="log">{log || "아직 아무것도 하지 않았습니다"}</output>
      </section>
    </div>
  );
}
