import { useState } from "react";
import { Timeline } from "../../src/react/timeline";
import { RelativeTime } from "../../src/react/relativetime";
import { Button } from "../../src/react/button";

export const title = "Timeline";

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const CHECK = "M20 6 9 17l-5-5";
const BOX = "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8";
const TRUCK = "M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z";
const HOME = "m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z";

const ago = (min: number) => new Date(Date.now() - min * 60_000);

export default function TimelinePage() {
  const [step, setStep] = useState(2);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Timeline</h1>
        <p className="text-text-hint">일어난 일을 차례로 보여 줍니다. 현재 지점(active)까지 선이 차오르고, 아직 일정이 없는 항목은 점선입니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-delivery">
        <h2 id="h-delivery" className="text-title font-semibold">배송 현황</h2>
        <Timeline active={step} aria-labelledby="h-delivery" data-testid="delivery">
          <Timeline.Item title="주문 접수" time={<RelativeTime date={ago(180)} />} icon={<Icon d={CHECK} />} tone="success">결제를 확인했습니다.</Timeline.Item>
          <Timeline.Item title="상품 준비" time={<RelativeTime date={ago(95)} />} icon={<Icon d={BOX} />}>물류 센터에서 포장 중입니다.</Timeline.Item>
          <Timeline.Item title="배송 시작" time={<RelativeTime date={ago(12)} />} icon={<Icon d={TRUCK} />}>서울 송파 터미널을 떠났습니다.</Timeline.Item>
          <Timeline.Item title="배송 완료" icon={<Icon d={HOME} />}>문 앞에 두고 사진을 보내 드립니다.</Timeline.Item>
        </Timeline>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid="step-back" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>이전 단계</Button>
          <Button size="sm" variant="secondary" data-testid="step-next" disabled={step === 4} onClick={() => setStep((s) => Math.min(4, s + 1))}>다음 단계</Button>
          <Button size="sm" variant="secondary" data-testid="step-start" onClick={() => setStep(0)}>처음으로</Button>
          <Button size="sm" variant="secondary" data-testid="step-done" onClick={() => setStep(4)}>모두 완료</Button>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-activity">
        <h2 id="h-activity" className="text-title font-semibold">계정 활동 (지난 일만)</h2>
        <Timeline aria-labelledby="h-activity" size="sm" data-testid="activity">
          <Timeline.Item title="비밀번호를 바꿨습니다" time="오늘 09:12" tone="warning" />
          <Timeline.Item title="새 기기에서 로그인" time="어제 22:40" tone="danger">iPhone · 부산</Timeline.Item>
          <Timeline.Item title="팀 '디자인'에 초대됨" time="11월 28일" tone="neutral" />
          <Timeline.Item title="계정을 만들었습니다" time="2025년 3월 2일" tone="neutral" />
        </Timeline>
      </section>

      <section className="grid gap-4" aria-labelledby="h-plan">
        <h2 id="h-plan" className="text-title font-semibold">프로젝트 일정 (양쪽 교대, 좁으면 한쪽)</h2>
        <Timeline align="alternate" active={2} aria-labelledby="h-plan" data-testid="plan">
          <Timeline.Item title="기획 확정" time="3월 4일">요구 사항과 범위를 정했습니다.</Timeline.Item>
          <Timeline.Item title="디자인 시안" time="3월 18일">세 가지 방향 중 하나를 골랐습니다.</Timeline.Item>
          <Timeline.Item title="개발" time="4월 1일–5월 9일">결제·알림·파일 기능.</Timeline.Item>
          <Timeline.Item title="출시" pending>날짜는 검수 뒤에 정합니다.</Timeline.Item>
        </Timeline>
      </section>
    </div>
  );
}
