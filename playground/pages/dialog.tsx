import { useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { ConfirmDialog, Dialog } from "../../src/react/dialog";

export const title = "Dialog";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const changes = [
  ["요금제 변경", "다음 결제일부터 새 요금이 적용되고, 남은 기간은 일할 계산해 크레딧으로 돌려 드립니다."],
  ["영수증 수신 주소", "결제 영수증은 결제 담당자 주소로만 보냅니다. 팀원별 수신 설정은 사라집니다."],
  ["자동 결제 재시도", "결제가 실패하면 3일 간격으로 두 번 더 시도합니다. 모두 실패하면 워크스페이스가 읽기 전용이 됩니다."],
  ["세금 정보", "사업자 정보가 있으면 세금계산서를 매달 1일에 자동으로 발행합니다."],
  ["사용량 알림", "한도의 80%와 100%에 도달하면 관리자에게 이메일과 앱 알림을 보냅니다."],
  ["환불 기준", "연간 결제는 첫 14일 안에 해지하면 전액 환불합니다. 그 뒤로는 남은 달 수만큼 돌려 드립니다."],
  ["데이터 보관", "해지 후 30일 동안 파일과 일정은 보관되며, 그 안에 다시 구독하면 그대로 이어서 쓸 수 있습니다."],
  ["지원 범위", "유료 요금제는 평일 기준 하루 안에 답변합니다. 장애 문의는 주말에도 받습니다."],
];

export default function DialogPage() {
  const [which, setWhich] = useState<string | null>(null);
  const [log, setLog] = useState("아직 아무것도 하지 않았습니다.");
  const [inviteError, setInviteError] = useState(false);
  const show = (id: string) => () => setWhich(id);
  const openChange = (id: string) => (open: boolean) => setWhich(open ? id : null);

  const invite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setInviteError(true);
    setLog(`${email}님에게 ${data.get("role")} 권한으로 초대를 보냈습니다.`);
    setWhich(null);
  };

  const [mounted, setMounted] = useState(false);
  const [syncing, setSyncing] = useState(true);

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Dialog</h1>
        <p className="text-text-hint">네이티브 &lt;dialog&gt; 모달. Esc·바깥 클릭으로 닫히고, 연 버튼 쪽에서 자라며, 폰 너비에서는 아래 시트가 됩니다.</p>
      </header>

      <section className="flex flex-wrap gap-2" aria-label="열기">
        <Button variant="secondary" onClick={show("confirm")} data-testid="open-confirm">일정 알림 보내기</Button>
        <Button variant="secondary" onClick={show("danger")} data-testid="open-danger">팀원 내보내기</Button>
        <Button variant="secondary" onClick={show("typed")} data-testid="open-typed">프로젝트 삭제</Button>
        <Button variant="secondary" onClick={show("busy")} data-testid="open-busy">파일 내보내기</Button>
        <Button variant="secondary" onClick={show("long")} data-testid="open-long">결제 수단 변경</Button>
        <Button variant="secondary" onClick={show("form")} data-testid="open-form">팀원 초대</Button>
      </section>
      <p className="text-sm text-text-hint" data-testid="log" aria-live="polite">{log}</p>

      <ConfirmDialog
        open={which === "confirm"} onOpenChange={openChange("confirm")}
        title="일정 변경을 참석자에게 알릴까요?"
        description="12월 4일 회고 미팅이 오후 3시로 바뀌었다는 알림을 참석자 8명에게 보냅니다."
        confirmLabel="알림 보내기"
        onConfirm={() => setLog("참석자 8명에게 일정 변경 알림을 보냈습니다.")}
      />

      <ConfirmDialog
        open={which === "danger"} onOpenChange={openChange("danger")} tone="danger"
        title="팀원 2명을 내보낼까요?"
        description="내보낸 팀원은 이 워크스페이스의 문서와 파일에 바로 접근할 수 없게 됩니다. 맡고 있던 작업은 담당자 없음으로 바뀝니다."
        confirmLabel="내보내기"
        onConfirm={() => setLog("팀원 2명을 내보냈습니다.")}
      />

      <ConfirmDialog
        open={which === "typed"} onOpenChange={openChange("typed")} tone="danger"
        title="launch-site 프로젝트를 삭제할까요?"
        description="문서 46개, 업로드한 파일 312개, 연결된 배포 설정이 함께 지워지며 되돌릴 수 없습니다."
        requireText="launch-site"
        confirmLabel="프로젝트 삭제"
        onConfirm={() => setLog("launch-site 프로젝트를 삭제했습니다.")}
      />

      <ConfirmDialog
        open={which === "busy"} onOpenChange={openChange("busy")}
        title="이번 달 보고서를 내보낼까요?"
        description="11월 매출·환불·정산 내역을 CSV 파일 하나로 묶습니다. 몇 초 걸릴 수 있습니다."
        confirmLabel="내보내기" busyLabel="내보내는 중…"
        onConfirm={() => wait(1600)}
        success={{
          title: "내보내기를 마쳤습니다",
          description: "report-2026-11.csv · 2.4 MB. 다운로드 폴더에 저장했습니다.",
        }}
      />

      <ConfirmDialog
        open={which === "long"} onOpenChange={openChange("long")} size="lg"
        title="결제 수단을 법인 카드로 바꿀까요?"
        description="바꾸면 다음 결제부터 아래 조건이 함께 적용됩니다."
        confirmLabel="결제 수단 변경"
        onConfirm={() => setLog("결제 수단을 법인 카드로 바꿨습니다.")}
      >
        <ul className="grid gap-3 m-0 p-0 text-text-hint" style={{ listStyle: "none" }} data-testid="long-list">
          {changes.map(([head, text]) => (
            <li key={head}><b className="text-text">{head}</b> — {text}</li>
          ))}
        </ul>
      </ConfirmDialog>

      <Dialog open={which === "form"} onOpenChange={(open) => { setWhich(open ? "form" : null); setInviteError(false); }} size="lg">
        <form onSubmit={invite} noValidate>
          <Dialog.Body>
            <Dialog.Title>팀원 초대</Dialog.Title>
            <Dialog.Description>초대 링크는 7일 동안 유효합니다. 수락하면 선택한 권한으로 워크스페이스에 들어옵니다.</Dialog.Description>
            <div className="field">
              <label className="field-label" htmlFor="invite-email">이메일</label>
              <input
                id="invite-email" name="email" type="email" className="field-control" placeholder="name@example.com" autoComplete="off" data-autofocus
                aria-invalid={inviteError || undefined} aria-describedby={inviteError ? "invite-email-error" : undefined}
                onChange={() => setInviteError(false)}
              />
              {inviteError && <div className="field-error" id="invite-email-error">이메일 주소 형식이 아닙니다.</div>}
            </div>
            <div className="field">
              <label className="field-label" htmlFor="invite-role">권한</label>
              <select id="invite-role" name="role" className="field-control" defaultValue="편집자">
                <option>보기 전용</option>
                <option>편집자</option>
                <option>관리자</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="invite-note">메시지 (선택)</label>
              <textarea id="invite-note" name="note" className="field-control" placeholder="함께 일하게 되어 반가워요!" />
            </div>
          </Dialog.Body>
          <Dialog.Actions>
            <Button variant="secondary" onClick={() => setWhich(null)}>취소</Button>
            <Button type="submit">초대 보내기</Button>
          </Dialog.Actions>
        </form>
      </Dialog>
      <section className="flex flex-wrap items-center gap-2" aria-label="열림 상태">
        <Button variant="secondary" data-testid="mount-open" onClick={() => setMounted((m) => !m)}>{mounted ? "대화상자 치우기" : "열린 채로 붙이기"}</Button>
        {mounted && (
          <Dialog defaultOpen data-testid="default-open">
            <Dialog.Body>
              <Dialog.Title id="welcome-title">새 기능을 소개합니다</Dialog.Title>
              <Dialog.Description>이제 일정을 팀원과 바로 공유할 수 있습니다.</Dialog.Description>
            </Dialog.Body>
            <Dialog.Actions>
              <Button type="button" data-autofocus data-testid="default-open-ok" onClick={(e) => (e.currentTarget.closest("dialog") as HTMLDialogElement).close()}>확인</Button>
            </Dialog.Actions>
          </Dialog>
        )}
      </section>

      <section className="grid gap-2" aria-labelledby="trigger-heading">
        <h2 id="trigger-heading" className="text-title font-semibold">트리거와 Dialog.Close</h2>
        <p className="text-sm text-text-hint">상태 없이 trigger로 열고, Dialog.Close로 닫습니다. 닫기도 Esc와 같은 요청이라 닫을 수 없는 동안에는 살짝 튕기며 거절됩니다.</p>
        <div className="flex flex-wrap gap-2">
          <Dialog trigger={<Button variant="secondary" data-testid="trigger-storage">저장 공간 정리</Button>} data-testid="dialog-storage">
            <Dialog.Body>
              <Dialog.Icon tone="warning" />
              <Dialog.Title>저장 공간이 거의 찼습니다</Dialog.Title>
              <Dialog.Description>1TB 중 940GB를 쓰고 있습니다. 30일이 지난 휴지통 파일을 비우면 약 120GB를 되찾을 수 있습니다.</Dialog.Description>
            </Dialog.Body>
            <Dialog.Actions>
              <Dialog.Close><Button variant="secondary" data-autofocus>나중에</Button></Dialog.Close>
              <Dialog.Close><Button onClick={() => setLog("휴지통을 비웠습니다.")}>휴지통 비우기</Button></Dialog.Close>
            </Dialog.Actions>
          </Dialog>

          <Dialog
            dismissible={!syncing}
            trigger={(props) => <Button {...props} variant="secondary" data-testid="trigger-sync">일정 동기화</Button>}
            onOpenChange={(open) => { if (open) setSyncing(true); }}
            data-testid="dialog-sync"
          >
            <Dialog.Body>
              <Dialog.Title>캘린더 동기화</Dialog.Title>
              <Dialog.Description>{syncing ? "팀 캘린더와 동기화하는 중입니다. 끝날 때까지 닫을 수 없습니다." : "동기화를 마쳤습니다. 일정 24개를 가져왔습니다."}</Dialog.Description>
            </Dialog.Body>
            <Dialog.Actions>
              <Button variant="secondary" data-testid="sync-done" onClick={() => setSyncing(false)}>동기화 끝내기</Button>
              <Dialog.Close><Button data-autofocus data-testid="sync-close">닫기</Button></Dialog.Close>
            </Dialog.Actions>
          </Dialog>

          <ConfirmDialog
            tone="warning"
            trigger={<Button variant="secondary" data-testid="trigger-warning">공개 링크 끄기</Button>}
            title="공개 링크를 끌까요?"
            description="링크로 보고 있던 외부 사람 5명이 더 이상 이 폴더를 열 수 없습니다. 나중에 다시 켜면 새 링크가 만들어집니다."
            confirmLabel="링크 끄기"
            onConfirm={() => setLog("공개 링크를 껐습니다.")}
          />
        </div>
      </section>
    </div>
  );
}
