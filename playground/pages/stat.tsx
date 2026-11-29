import { useState } from "react";
import { Stat } from "../../src/react/stat";
import { AnimatedNumber } from "../../src/react/animatednumber";
import { Button } from "../../src/react/button";

export const title = "Stat · AnimatedNumber";

const MONTHS = [
  { name: "10월", revenue: 9840000, users: 7612, failure: 0.021, latency: 184, delta: { revenue: 4.2, users: 8.1, failure: 0.4, latency: 12 }, spark: [6, 8, 7, 9, 8, 10, 9] },
  { name: "11월", revenue: 12500000, users: 8204, failure: 0.013, latency: 201, delta: { revenue: 27, users: 7.8, failure: 0.8, latency: 17 }, spark: [8, 9, 11, 10, 12, 13, 15] },
];

/** A tiny line chart: decorative here (the figures say the same). */
function Sparkline({ values }: { values: number[] }) {
  const w = 96, h = 32, max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - ((v - min) / (max - min || 1)) * (h - 4)}`).join(" ");
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points={pts} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function StatPage() {
  const [m, setM] = useState(1);
  const month = MONTHS[m]!;
  const [count, setCount] = useState(1280);
  const [score, setScore] = useState(72);

  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Stat · AnimatedNumber</h1>
        <p className="text-text-hint">핵심 수치를 이름·변화량·설명과 함께 보여 줍니다. 값이 바뀌면 숫자가 자리마다 굴러가고, 화면 읽기 프로그램은 마지막 값만 읽습니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-stats">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="h-stats" className="text-title font-semibold">{month.name} 요약</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" data-testid="prev-month" disabled={m === 0} onClick={() => setM(0)}>10월</Button>
            <Button size="sm" variant="secondary" data-testid="next-month" disabled={m === 1} onClick={() => setM(1)}>11월</Button>
          </div>
        </div>
        <div className="stat-grid" data-testid="stats">
          <Stat data-testid="stat-revenue">
            <Stat.Label>매출</Stat.Label>
            <Stat.Value><AnimatedNumber value={month.revenue} format={{ style: "currency", currency: "KRW" }} /></Stat.Value>
            <Stat.Delta trend="up">{month.delta.revenue}%</Stat.Delta>
            <Stat.Help>지난달 대비</Stat.Help>
            <Stat.Chart><Sparkline values={month.spark} /></Stat.Chart>
          </Stat>
          <Stat data-testid="stat-users">
            <Stat.Label>활성 사용자</Stat.Label>
            <Stat.Value><AnimatedNumber value={month.users} /></Stat.Value>
            <Stat.Delta trend="up">{month.delta.users}%</Stat.Delta>
            <Stat.Help>한 달에 한 번 이상 로그인</Stat.Help>
          </Stat>
          <Stat data-testid="stat-failure">
            <Stat.Label>결제 실패율</Stat.Label>
            <Stat.Value><AnimatedNumber value={month.failure} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
            <Stat.Delta trend="down" tone="success">{month.delta.failure}%p</Stat.Delta>
            <Stat.Help>낮을수록 좋음</Stat.Help>
          </Stat>
          <Stat data-testid="stat-latency">
            <Stat.Label>평균 응답 시간</Stat.Label>
            <Stat.Value><AnimatedNumber value={month.latency} animation="count" format={{ style: "unit", unit: "millisecond", unitDisplay: "short" }} /></Stat.Value>
            <Stat.Delta trend="up" tone="danger">{month.delta.latency}ms</Stat.Delta>
            <Stat.Help>알림 발송 API</Stat.Help>
          </Stat>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-roll">
        <h2 id="h-roll" className="text-title font-semibold">AnimatedNumber</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="grid gap-3">
            <p className="text-sm text-text-hint">자리마다 굴러감 (roll, 기본)</p>
            <p className="text-display font-semibold"><AnimatedNumber data-testid="roll" value={count} /><span className="text-base text-text-hint"> 개 파일</span></p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" data-testid="roll-plus" onClick={() => setCount((c) => c + 1)}>+1</Button>
              <Button size="sm" variant="secondary" data-testid="roll-many" onClick={() => setCount((c) => c + 873)}>+873</Button>
              <Button size="sm" variant="secondary" data-testid="roll-minus" onClick={() => setCount((c) => Math.max(0, c - 500))}>−500</Button>
            </div>
          </div>
          <div className="grid gap-3">
            <p className="text-sm text-text-hint">세어 올라감 (count)</p>
            <p className="text-display font-semibold"><AnimatedNumber data-testid="count" animation="count" value={score} /><span className="text-base text-text-hint"> 점</span></p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" data-testid="count-up" onClick={() => setScore(98)}>98점으로</Button>
              <Button size="sm" variant="secondary" data-testid="count-down" onClick={() => setScore(12)}>12점으로</Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
