import { useState } from "react";
import { Button } from "../../src/react/button";
import { ConfirmDialog } from "../../src/react/dialog";
import { Field, Input, Textarea } from "../../src/react/form";
import { Switch } from "../../src/react/selection";
import { Drawer, type DrawerProps } from "../../src/react/drawer";
import "./drawer.css";

export const title = "Drawer";

const notices = [
  ["이도윤님이 댓글을 남겼습니다", "‘3분기 로드맵’ 문서 · 5분 전"],
  ["결제가 완료되었습니다", "12월 요금제 · 1시간 전"],
  ["새 팀원이 합류했습니다", "박서연 · 어제"],
  ["일정이 바뀌었습니다", "주간 회의 → 목요일 오후 2시 · 어제"],
  ["파일 공유 요청", "디자인 시안.fig · 2일 전"],
  ["저장 공간 80% 사용", "업그레이드하면 1TB까지 쓸 수 있습니다 · 3일 전"],
  ["보안 알림", "새 기기에서 로그인했습니다 · 4일 전"],
  ["작업이 마감에 가까워졌습니다", "랜딩 페이지 문구 정리 · 5일 전"],
  ["이번 주 요약", "완료한 작업 12개, 남은 작업 4개 · 6일 전"],
  ["설문 결과 도착", "사용자 만족도 조사 · 1주 전"],
];

type Side = NonNullable<DrawerProps["side"]>;

export default function DrawerPage() {
  const [which, setWhich] = useState<string | null>(null);
  const [side, setSide] = useState<Side>("end");
  const [size, setSize] = useState<NonNullable<DrawerProps["size"]>>("md");
  const [discard, setDiscard] = useState(false);
  const [log, setLog] = useState("아직 아무것도 하지 않았습니다.");
  const show = (id: string, s: Side = "end", z: NonNullable<DrawerProps["size"]> = "md") => () => {
    setSide(s);
    setSize(z);
    setWhich(id);
  };
  const change = (id: string) => (open: boolean) => setWhich(open ? id : null);

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Drawer</h1>
        <p className="text-text-hint">화면 가장자리에 붙는 모달 시트. 네 방향에서 미끄러져 들어오고, Esc·바깥 클릭·닫기 버튼으로 닫힙니다. 아래 시트는 손잡이를 끌어 내려도 닫힙니다.</p>
      </header>

      <section className="flex flex-wrap gap-2" aria-label="방향">
        <Button variant="secondary" onClick={show("notices", "end")} data-testid="open-end">알림 (오른쪽)</Button>
        <Button variant="secondary" onClick={show("notices", "start", "sm")} data-testid="open-start">알림 (왼쪽, 좁게)</Button>
        <Button variant="secondary" onClick={show("filter", "top")} data-testid="open-top">필터 (위)</Button>
        <Button variant="secondary" onClick={show("share", "bottom")} data-testid="open-bottom">공유 (아래)</Button>
        <Button variant="secondary" onClick={show("event", "end", "lg")} data-testid="open-form">일정 편집 (넓게)</Button>
      </section>
      <p className="text-sm text-text-hint" data-testid="log" aria-live="polite">{log}</p>

      <Drawer open={which === "notices"} onOpenChange={change("notices")} side={side} size={size} data-testid="drawer-notices">
        <Drawer.Header>
          <Drawer.Title>알림</Drawer.Title>
          <Drawer.Description>최근 7일 동안 받은 알림 {notices.length}개</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body>
          <ul className="m-0 grid gap-1 p-0">
            {notices.map(([t, meta]) => (
              <li key={t} className="pg-drawer-notice grid gap-0.5 rounded-md p-3">
                <span className="font-medium">{t}</span>
                <span className="text-sm text-text-hint">{meta}</span>
              </li>
            ))}
          </ul>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close><Button variant="secondary">닫기</Button></Drawer.Close>
          <Drawer.Close><Button onClick={() => setLog("알림을 모두 읽음으로 표시했습니다.")}>모두 읽음</Button></Drawer.Close>
        </Drawer.Footer>
      </Drawer>

      <Drawer open={which === "filter"} onOpenChange={change("filter")} side="top" data-testid="drawer-filter">
        <Drawer.Header><Drawer.Title>보기 필터</Drawer.Title></Drawer.Header>
        <Drawer.Body>
          <Switch defaultChecked label="내가 맡은 작업만" />
          <Switch label="완료한 작업 숨기기" />
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close><Button onClick={() => setLog("필터를 적용했습니다.")}>적용</Button></Drawer.Close>
        </Drawer.Footer>
      </Drawer>

      <Drawer open={which === "share"} onOpenChange={change("share")} side="bottom" data-testid="drawer-share">
        <Drawer.Header>
          <Drawer.Title>사진 공유</Drawer.Title>
          <Drawer.Description>링크가 있는 사람은 누구나 볼 수 있습니다.</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body>
          <Field label="공유 링크"><Input readOnly value="https://example.com/a/8f2k" /></Field>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close><Button onClick={() => setLog("링크를 복사했습니다.")}>링크 복사</Button></Drawer.Close>
        </Drawer.Footer>
      </Drawer>

      <Drawer open={which === "event"} onOpenChange={(open) => (open ? setWhich("event") : setDiscard(true))} side="end" size="lg" data-testid="drawer-event">
        <Drawer.Header>
          <Drawer.Title>일정 편집</Drawer.Title>
          <Drawer.Description>닫으면 저장하지 않은 내용을 버릴지 묻습니다.</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body>
          <Field label="제목"><Input defaultValue="분기 회고" data-autofocus /></Field>
          <Field label="메모"><Textarea defaultValue="지난 분기 목표와 결과를 함께 돌아봅니다." /></Field>
        </Drawer.Body>
        <Drawer.Footer>
          <Button variant="secondary" onClick={() => setDiscard(true)}>취소</Button>
          <Button onClick={() => { setLog("일정을 저장했습니다."); setWhich(null); }}>저장</Button>
        </Drawer.Footer>
        <ConfirmDialog
          open={discard}
          onOpenChange={setDiscard}
          tone="danger"
          title="저장하지 않고 닫을까요?"
          description="바꾼 제목과 메모가 사라집니다."
          confirmLabel="버리기"
          onConfirm={() => { setWhich(null); setLog("변경 내용을 버렸습니다."); }}
        />
      </Drawer>

      <section className="grid gap-2" aria-labelledby="trigger-heading">
        <h2 id="trigger-heading" className="text-title font-semibold">트리거로 열기</h2>
        <p className="text-sm text-text-hint">상태 없이 trigger로 열고, 닫으면 포커스가 트리거로 돌아갑니다.</p>
        <div className="flex flex-wrap gap-2">
          <Drawer trigger={<Button variant="secondary" data-testid="trigger-help">도움말</Button>} side="start" size="sm" data-testid="drawer-help">
            <Drawer.Header>
              <Drawer.Title>도움말</Drawer.Title>
              <Drawer.Description>자주 묻는 질문</Drawer.Description>
            </Drawer.Header>
            <Drawer.Body>
              <ul className="m-0 grid gap-3 p-0">
                <li className="grid gap-0.5"><span className="font-medium">팀원은 몇 명까지 초대할 수 있나요?</span><span className="text-sm text-text-hint">무료 요금제는 5명, 유료 요금제는 제한이 없습니다.</span></li>
                <li className="grid gap-0.5"><span className="font-medium">지운 파일을 되살릴 수 있나요?</span><span className="text-sm text-text-hint">휴지통에서 30일 동안 보관합니다.</span></li>
              </ul>
            </Drawer.Body>
            <Drawer.Footer>
              <Drawer.Close><Button data-testid="help-close">확인</Button></Drawer.Close>
            </Drawer.Footer>
          </Drawer>
        </div>
      </section>
    </div>
  );
}
