import { useState } from "react";
import { Pagination } from "../../src/react/pagination";
import "../../src/css/components/pagination.css";

export const title = "Pagination";

const notices = Array.from({ length: 87 }, (_, i) => `알림 ${i + 1} · ${["결제 완료", "새 팀원 합류", "파일 공유", "일정 변경"][i % 4]}`);

export default function PaginationPage() {
  const [page, setPage] = useState(1);
  const per = 5;
  const count = Math.ceil(notices.length / per);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Pagination</h1>
        <p className="text-text-hint">페이지 번호와 이전/다음, 긴 범위는 말줄임으로 줄입니다. 번호 칸 수가 일정해서 다음 버튼이 움직이지 않습니다. 폰 폭에서는 “3 / 18”로 줄어듭니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="controlled-h">
        <h2 id="controlled-h" className="text-title font-semibold">알림 목록 (제어)</h2>
        <ul className="grid divide-y divide-line rounded-lg border border-line bg-surface" data-testid="list">
          {notices.slice((page - 1) * per, page * per).map((n) => <li key={n} className="px-4 py-2.5">{n}</li>)}
        </ul>
        <Pagination data-testid="controlled" aria-label="알림 페이지" count={count} page={page} onPageChange={setPage} />
      </section>

      <section className="grid gap-3" aria-labelledby="variants-h">
        <h2 id="variants-h" className="text-title font-semibold">비제어 · 짧은 범위 · 넓은 창</h2>
        <Pagination data-testid="short" aria-label="파일 페이지" count={5} defaultPage={3} />
        <Pagination aria-label="프로젝트 페이지" count={240} defaultPage={120} siblings={2} />
      </section>
    </div>
  );
}
