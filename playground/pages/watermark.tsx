import { useState } from "react";
import { Watermark } from "../../src/react/watermark";
import { Button } from "../../src/react/button";
import { DataList } from "../../src/react/datalist";

export const title = "Watermark";

/** A small mark as an SVG data URI (same origin, so it can be turned in a canvas). */
const LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40"><rect x="1" y="1" width="38" height="38" rx="9" fill="#3b5bdb"/><path d="M12 26 20 12l8 14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="48" y="26" font-family="sans-serif" font-size="15" font-weight="700" fill="#3b5bdb">Stratum</text></svg>')}`;

export default function WatermarkPage() {
  const [clicks, setClicks] = useState(0);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Watermark</h1>
        <p className="text-text-hint">내용 위에 글이나 이미지를 비스듬히 흐리게 반복합니다. 클릭은 그대로 통과하고, 화면 읽기 프로그램은 읽지 않으며, 인쇄에도 남습니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-text">
        <h2 id="h-text" className="text-title font-semibold">대외비 문서 (보호 켬)</h2>
        <Watermark content={["대외비", "김하늘 · 2026-12-14"]} protect data-testid="doc" className="rounded-lg border bg-surface p-6">
          <h3 className="m-0 mb-3 text-base font-semibold">4분기 결제 장애 회고</h3>
          <DataList columns={2}>
            <DataList.Item label="기간">12월 3일 14:02–14:47</DataList.Item>
            <DataList.Item label="영향">카드 결제 12%</DataList.Item>
            <DataList.Item label="원인" span="full">승인 서버 연결 풀 고갈</DataList.Item>
          </DataList>
          <div className="mt-4 flex items-center gap-3">
            <Button size="sm" variant="secondary" data-testid="under" onClick={() => setClicks((n) => n + 1)}>아래 버튼</Button>
            <span className="text-sm text-text-hint" data-testid="clicks">{clicks}번 눌림</span>
          </div>
        </Watermark>
      </section>

      <section className="grid gap-4" aria-labelledby="h-image">
        <h2 id="h-image" className="text-title font-semibold">이미지, 각도·간격</h2>
        <Watermark image={LOGO} imageWidth={120} imageHeight={40} rotate={-15} gap={[48, 40]} data-testid="logo" className="rounded-lg border p-6">
          <p className="m-0 h-40 text-sm text-text-hint">시안 이미지 위에 회사 로고를 얹습니다.</p>
        </Watermark>
        <Watermark content="DRAFT" rotate={0} gap={[40, 24]} fontSize={20} opacity={0.2} data-testid="flat" className="rounded-lg border p-6">
          <p className="m-0 h-24 text-sm">기울이지 않은 초안 표시</p>
        </Watermark>
      </section>
    </div>
  );
}
