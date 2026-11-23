import { EmptyState } from "../../src/react/emptystate";
import { Button } from "../../src/react/button";
import "../../src/css/components/emptystate.css";

export const title = "EmptyState";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export default function EmptyStatePage() {
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">EmptyState</h1>
        <p className="text-text-hint">아직 아무것도 없을 때: 아이콘, 제목, 설명, 다음에 할 일.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface">
          <EmptyState
            data-testid="files"
            icon={icon("M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 12v6M9 15h6")}
            title="아직 파일이 없습니다"
            description="파일을 끌어다 놓거나 업로드 버튼을 눌러 팀과 공유하세요."
            actions={<><Button>파일 업로드</Button><Button variant="secondary">폴더 만들기</Button></>}
          />
        </div>
        <div className="rounded-lg border border-line bg-surface">
          <EmptyState
            icon={icon("M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0")}
            title="새 알림이 없습니다"
            description="결제, 일정, 팀원 소식이 생기면 여기에 표시됩니다."
          />
        </div>
        <div className="rounded-lg border border-line bg-surface sm:col-span-2">
          <EmptyState
            icon={icon("m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14")}
            title="‘회의록’에 맞는 결과가 없습니다"
            description="철자를 확인하거나 다른 검색어를 써 보세요."
            actions={<Button variant="transparent">검색어 지우기</Button>}
          />
        </div>
      </div>
    </div>
  );
}
