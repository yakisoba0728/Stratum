import { useState } from "react";
import { Highlight } from "../../src/react/highlight";
import { SearchInput } from "../../src/react/form";

export const title = "Highlight";

const ITEMS = [
  "김하늘 님이 '결제 모듈 리뷰' 일정에 댓글을 남겼습니다",
  "서울역 지점 재고가 10개 아래로 떨어졌습니다",
  "Invoice #1042 (VAT 포함) was paid",
  "부산 지점 배송이 늦어지고 있습니다",
  "팀 일정: 주간 회의가 10:00으로 바뀌었습니다",
  "파일 '분기 보고서.pdf'를 이도윤 님과 공유했습니다",
];

export default function HighlightPage() {
  const [q, setQ] = useState("일정");
  const words = q.split(/\s+/).filter(Boolean);
  return (
    <div className="grid max-w-2xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Highlight</h1>
        <p className="text-text-hint">글 안의 검색어를 &lt;mark&gt;로 칠합니다. 띄어 쓴 낱말은 각각, 대소문자는 무시하고, 한글 초성(ㅅㅇ → 서울)도 맞춥니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-search">
        <h2 id="h-search" className="text-title font-semibold">알림 검색</h2>
        <SearchInput aria-label="알림 검색" value={q} onChange={(e) => setQ(e.target.value)} data-testid="q" />
        <ul className="grid gap-2" data-testid="results">
          {ITEMS.map((t) => <li key={t} className="rounded-md bg-surface px-3 py-2 text-sm"><Highlight query={words}>{t}</Highlight></li>)}
        </ul>
      </section>

      <section className="grid gap-2" aria-labelledby="h-tone">
        <h2 id="h-tone" className="text-title font-semibold">톤</h2>
        <p data-testid="accent"><Highlight query="ㅂㄱㅅ" tone="accent">분기 보고서를 다시 올렸습니다.</Highlight></p>
        <p data-testid="special"><Highlight query="(vat">총액 (VAT 포함) $1.50*</Highlight></p>
      </section>
    </div>
  );
}
