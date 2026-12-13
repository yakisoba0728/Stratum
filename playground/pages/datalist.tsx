import { useState } from "react";
import { DataList } from "../../src/react/datalist";
import { Badge } from "../../src/react/badge";
import { SegmentedControl } from "../../src/react/tabs";

export const title = "DataList";

const WIDTHS = [{ value: "320", label: "320px" }, { value: "560", label: "560px" }, { value: "900", label: "900px" }];

export default function DataListPage() {
  const [width, setWidth] = useState("900");
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">DataList</h1>
        <p className="text-text-hint">라벨과 값의 쌍을 &lt;dl&gt;로 보여 줍니다. 열 수는 목록 자신의 폭을 보고 줄어듭니다(컨테이너 쿼리).</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-order">
        <h2 id="h-order" className="text-title font-semibold">주문 상세 (가로, 2열)</h2>
        <DataList columns={2} data-testid="order">
          <DataList.Item label="주문 번호"><span className="font-mono">A-20261214-1042</span></DataList.Item>
          <DataList.Item label="상태"><Badge tone="success">배송 중</Badge></DataList.Item>
          <DataList.Item label="받는 분">김하늘</DataList.Item>
          <DataList.Item label="연락처">010-1234-5678</DataList.Item>
          <DataList.Item label="쿠폰">{null}</DataList.Item>
          <DataList.Item label="결제 금액">₩48,000</DataList.Item>
          <DataList.Item label="배송지" span="full">서울시 마포구 월드컵북로 396, 12층</DataList.Item>
        </DataList>
      </section>

      <section className="grid gap-4" aria-labelledby="h-account">
        <h2 id="h-account" className="text-title font-semibold">계정 (테두리, 세로, 3열)</h2>
        <DataList variant="bordered" layout="vertical" columns={3} data-testid="account">
          <DataList.Item label="이름">이도윤</DataList.Item>
          <DataList.Item label="이메일">doyun@example.com</DataList.Item>
          <DataList.Item label="역할">관리자</DataList.Item>
          <DataList.Item label="2단계 인증">켜짐</DataList.Item>
          <DataList.Item label="마지막 로그인" span={2}>12월 14일 09:12 · 서울</DataList.Item>
          <DataList.Item label="소개" span="full">{""}</DataList.Item>
        </DataList>
      </section>

      <section className="grid gap-4" aria-labelledby="h-file">
        <h2 id="h-file" className="text-title font-semibold">파일 정보 (테두리, 가로, 작게)</h2>
        <DataList variant="bordered" size="sm" data-testid="file" className="max-w-md">
          <DataList.Item label="이름">분기 보고서.pdf</DataList.Item>
          <DataList.Item label="크기">2.4 MB</DataList.Item>
          <DataList.Item label="공유">팀 전체</DataList.Item>
          <DataList.Item label="만료" emptyValue="없음">{undefined}</DataList.Item>
        </DataList>
      </section>

      <section className="grid gap-4" aria-labelledby="h-fold">
        <h2 id="h-fold" className="text-title font-semibold">폭에 따라 접힘 (4열)</h2>
        <SegmentedControl aria-label="틀 폭" options={WIDTHS} value={width} onValueChange={setWidth} data-testid="fold-width" />
        <div className="rounded-lg border p-4" style={{ width: `${width}px`, maxWidth: "100%" }} data-testid="fold-frame">
          <DataList columns={4} layout="vertical" data-testid="fold">
            <DataList.Item label="프로젝트">결제 개편</DataList.Item>
            <DataList.Item label="담당">박서연</DataList.Item>
            <DataList.Item label="시작">3월 4일</DataList.Item>
            <DataList.Item label="마감">5월 30일</DataList.Item>
            <DataList.Item label="설명" span={3} data-testid="fold-wide">카드·계좌이체 결제를 한 화면으로 합칩니다.</DataList.Item>
            <DataList.Item label="예산">₩12,000,000</DataList.Item>
          </DataList>
        </div>
      </section>
    </div>
  );
}
