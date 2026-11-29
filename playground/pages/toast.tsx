import { useEffect, useRef, useState } from "react";
import { Button } from "../../src/react/button";
import { Toaster, toast } from "../../src/react/toast";
import { registerModal } from "../../src/react/internal/layers";
import "./toast.css";

export const title = "Toast";

const wait = (ms: number, ok = true) => new Promise<void>((res, rej) => setTimeout(() => (ok ? res() : rej(new Error("failed"))), ms));

const fire = {
  saved: () => toast("저장했습니다.", { tone: "success" }),
  neutral: () => toast("김하늘 님이 일정에 댓글을 남겼습니다."),
  info: () => toast("초대를 보냈습니다. 수락하면 알려 드릴게요.", { tone: "info" }),
  warning: () => toast("저장 공간이 90% 찼습니다. 오래된 파일을 정리하세요.", { tone: "warning" }),
  error: () => toast("결제에 실패했습니다. 카드 정보를 확인하세요.", { tone: "danger" }),
  undo: () => toast("파일 3개를 휴지통으로 옮겼습니다.", { tone: "success", action: { label: "실행 취소", onClick: () => toast("파일 3개를 되돌렸습니다.", { tone: "info" }) } }),
  promise: () => toast.promise(wait(1600), { loading: "파일 3개를 올리는 중…", success: "파일 3개를 올렸습니다.", error: "파일을 올리지 못했습니다." }),
  promiseFail: () => toast.promise(wait(1600, false), { loading: "결제를 처리하는 중…", success: "결제를 마쳤습니다.", error: "결제에 실패했습니다. 잠시 뒤 다시 시도하세요." }),
  long: () =>
    toast("다음 주 일정이 바뀌었습니다. 화요일 회의는 수요일 오후 3시로 옮겨졌고 장소도 7층 큰 회의실로 바뀌었습니다. 참석자에게는 새 초대장이 따로 가며, 기존 일정은 캘린더에서 자동으로 지워집니다.", { tone: "info" }),
  burst: async () => {
    const all = [fire.error, fire.undo, fire.saved, fire.info, () => toast("알림 설정을 바꿨습니다.", { tone: "success" })];
    for (const [i, f] of all.entries()) {
      if (i) await wait(350);
      f();
    }
  },
};

export default function ToastPage() {
  const dialog = useRef<HTMLDialogElement>(null);
  const unregister = useRef<(() => void) | null>(null);
  useEffect(() => () => unregister.current?.(), []);
  const open = () => {
    dialog.current!.showModal();
    unregister.current = registerModal(dialog.current!);
  };
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Toast</h1>
        <p className="text-text-hint" style={{ maxWidth: 640 }}>
          알림은 각자 시간을 세다가 다 되면 혼자 사라지고, 가장 최근 알림의 시간이 끝나면 남은 알림도 함께 사라집니다. 마우스를 올리면 모두 펼쳐지고 시간이 멈췄다가, 떼면 남은 시간부터 이어 갑니다. 옆으로 밀면 닫힙니다. 키보드로는 Alt+T(Mac은 ⌥T)로 가장 최근 알림의 버튼에 바로 가고, 그 안에 있는 동안 시간이 멈춥니다. 톤을 주지 않으면 아이콘 없는 기본 알림이고, 성공·안내·주의·실패는 <code>tone</code>으로 고릅니다(실패만 바로 끼어들어 읽고, 주의는 차례를 기다립니다).
        </p>
      </header>
      <section className="flex flex-wrap gap-2" aria-label="띄우기">
        <Button variant="secondary" data-testid="saved" onClick={fire.saved}>저장 성공</Button>
        <Button variant="secondary" data-testid="neutral" onClick={fire.neutral}>기본</Button>
        <Button variant="secondary" data-testid="info" onClick={fire.info}>안내</Button>
        <Button variant="secondary" data-testid="warning" onClick={fire.warning}>주의</Button>
        <Button variant="secondary" data-testid="error" onClick={fire.error}>실패</Button>
        <Button variant="secondary" data-testid="undo" onClick={fire.undo}>삭제 + 실행 취소</Button>
        <Button variant="secondary" data-testid="promise" onClick={fire.promise}>진행 → 성공</Button>
        <Button variant="secondary" data-testid="promise-fail" onClick={fire.promiseFail}>진행 → 실패</Button>
        <Button variant="secondary" data-testid="long" onClick={fire.long}>긴 메시지</Button>
        <Button variant="secondary" data-testid="burst" onClick={fire.burst}>연달아 5개</Button>
        <Button variant="secondary" data-testid="open-modal" onClick={open}>모달 열기</Button>
      </section>
      <dialog
        ref={dialog}
        aria-labelledby="toast-modal-title"
        onClose={() => {
          unregister.current?.();
          unregister.current = null;
        }}
        className="pg-toast-modal m-auto rounded-lg border-0 bg-surface-raised p-6 text-text shadow-2"
      >
        <h2 id="toast-modal-title" className="text-title font-semibold">일정 공유</h2>
        <p className="mt-2 text-text-hint">모달이 열려 있어도 알림은 그 위에 보이고 누를 수 있습니다.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" data-testid="modal-toast" onClick={() => toast("링크를 복사했습니다.", { tone: "success", action: { label: "열기", onClick: () => toast("새 탭에서 열었습니다.", { tone: "info" }) } })}>
            알림 띄우기
          </Button>
          <Button data-testid="close-modal" onClick={() => dialog.current!.close()}>닫기</Button>
        </div>
      </dialog>
      <SidebarRoom />
      <Toaster />
    </div>
  );
}

/** --toaster-inset-inline-start on :root: the stack is centred in the room beside a 240px sidebar (and narrows to it). */
function SidebarRoom() {
  const [room, setRoom] = useState(false);
  useEffect(() => {
    if (!room) return;
    const root = document.documentElement.style;
    root.setProperty("--toaster-inset-inline-start", "240px");
    return () => void root.removeProperty("--toaster-inset-inline-start");
  }, [room]);
  return (
    <section className="grid gap-2" aria-labelledby="toast-room-h">
      <h2 id="toast-room-h" className="text-title font-semibold">사이드바 옆에 띄우기</h2>
      <p className="text-sm text-text-hint">
        <code>:root</code>에 <code>--toaster-inset-inline-start</code>(또는 <code>-end</code>)를 주면 그만큼 비운 자리의 가운데에 쌓입니다. <code>--toaster-offset</code>은 아래 간격입니다.
      </p>
      <Button variant="secondary" className="justify-self-start" aria-pressed={room} data-testid="toast-room" onClick={() => setRoom((r) => !r)}>
        {room ? "240px 비움 끄기" : "왼쪽 240px 비우기"}
      </Button>
    </section>
  );
}
