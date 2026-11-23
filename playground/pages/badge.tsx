import { Badge } from "../../src/react/badge";

export const title = "Badge";

export default function BadgePage() {
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Badge</h1>
        <p className="text-text-hint">역할·상태·개수를 짧게 표시합니다. neutral · accent · success · warning · danger, 점(dot), 개수(count).</p>
      </header>
      <section className="flex flex-wrap items-center gap-2" aria-label="역할">
        <Badge>뷰어</Badge>
        <Badge tone="accent">관리자</Badge>
        <Badge tone="success">편집자</Badge>
        <Badge tone="warning">초대됨</Badge>
        <Badge tone="danger">정지됨</Badge>
      </section>
      <section className="flex flex-wrap items-center gap-2" aria-label="상태">
        <Badge dot>보관됨</Badge>
        <Badge tone="accent" dot>진행 중</Badge>
        <Badge tone="success" dot>결제 완료</Badge>
        <Badge tone="warning" dot>대기</Badge>
        <Badge tone="danger" dot>실패</Badge>
      </section>
      <section className="flex flex-wrap items-center gap-4" aria-label="개수">
        <span className="inline-flex items-center gap-2">받은 알림 <Badge count tone="accent">3</Badge></span>
        <span className="inline-flex items-center gap-2">검토할 파일 <Badge count>12</Badge></span>
        <span className="inline-flex items-center gap-2">실패한 결제 <Badge count tone="danger">99+</Badge></span>
      </section>
    </div>
  );
}
