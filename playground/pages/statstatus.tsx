import { Stat } from "../../src/react/stat";

export const title = "Stat 상태";

/** A tiny line chart standing in for a Sparkline: it fills whatever box Stat.Chart gives it. */
function Spark({ values }: { values: number[] }) {
  const w = 96, h = 32, max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - ((v - min) / (max - min || 1)) * (h - 4)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points={pts} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function StatStatusPage() {
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Stat 상태</h1>
        <p className="text-text-hint">지표에 상태를 붙이면 시작 쪽에 그 색의 띠, 라벨 앞에 StatusDot이 생기고 상태 낱말을 함께 읽습니다. 차트는 값 아래나 옆에 같은 높이로 놓입니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-tiles">
        <h2 id="h-tiles" className="text-title font-semibold">서비스 지표</h2>
        <div className="stat-grid" data-testid="tiles">
          <Stat status="operational" data-testid="tile-ok">
            <Stat.Label>결제 성공률</Stat.Label>
            <Stat.Value>99.97%</Stat.Value>
            <Stat.Help>지난 24시간</Stat.Help>
            <Stat.Chart><Spark values={[99.9, 99.95, 99.97, 99.96, 99.98, 99.97, 99.97]} /></Stat.Chart>
          </Stat>
          <Stat status="degraded" data-testid="tile-slow">
            <Stat.Label>평균 응답 시간</Stat.Label>
            <Stat.Value>840ms</Stat.Value>
            <Stat.Delta trend="up" tone="danger">320ms</Stat.Delta>
            <Stat.Chart placement="end" data-testid="chart-end"><Spark values={[420, 460, 510, 620, 700, 790, 840]} /></Stat.Chart>
          </Stat>
          <Stat status="outage" data-testid="tile-down">
            <Stat.Label>로그인</Stat.Label>
            <Stat.Value>0건/분</Stat.Value>
            <Stat.Help>12분째 실패</Stat.Help>
          </Stat>
          <Stat tone="info" dot={false} data-testid="tile-band">
            <Stat.Label>예정된 점검</Stat.Label>
            <Stat.Value>1건</Stat.Value>
          </Stat>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-single">
        <h2 id="h-single" className="text-title font-semibold">하나만</h2>
        <Stat status="maintenance" data-testid="single" className="max-w-xs">
          <Stat.Label>검색 색인</Stat.Label>
          <Stat.Value>점검 중</Stat.Value>
        </Stat>
      </section>
    </div>
  );
}
