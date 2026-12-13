import { useState } from "react";
import { Sparkline } from "../../src/react/chart";
import { Stat } from "../../src/react/stat";
import { Button } from "../../src/react/button";

export const title = "Sparkline";

const visitors = [820, 932, 901, 1034, 1290, 1330, 1320, 1180, 1404, 1520, 1488, 1610];
const errors = [12, 9, 14, 8, 6, 22, 7, 5, 4, 6, 3, 4];
const shipping = [3.1, 2.9, 3.4, null, 3.0, 2.7, 2.6, 2.8, 2.5];

export default function SparklinePage() {
  const [week, setWeek] = useState(visitors);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Sparkline</h1>
        <p className="text-text-hint">축 없는 작은 추이. 기본은 둘레 글자색(currentColor)이라 Stat.Chart 안에서 강조색을 그대로 따릅니다. label을 주면 최저·최고·마지막 값을 읽는 이미지가 됩니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-stat">
        <h2 id="h-stat" className="text-title font-semibold">Stat 안에</h2>
        <div className="stat-grid">
          <Stat data-testid="stat-visitors">
            <Stat.Label>주간 방문자</Stat.Label>
            <Stat.Value>{week.at(-1)!.toLocaleString("ko-KR")}</Stat.Value>
            <Stat.Delta trend="up">8%</Stat.Delta>
            <Stat.Chart><Sparkline data-testid="spark-visitors" data={week} variant="area" label="주간 방문자" /></Stat.Chart>
          </Stat>
          <Stat>
            <Stat.Label>결제 오류</Stat.Label>
            <Stat.Value>4건</Stat.Value>
            <Stat.Delta trend="down" tone="success">33%</Stat.Delta>
            <Stat.Chart><Sparkline data-testid="spark-errors" data={errors} variant="bar" tone="neutral" /></Stat.Chart>
          </Stat>
          <Stat>
            <Stat.Label>평균 배송일</Stat.Label>
            <Stat.Value>2.8일</Stat.Value>
            <Stat.Delta trend="down" tone="success">0.3일</Stat.Delta>
            <Stat.Chart><Sparkline data-testid="spark-shipping" data={shipping} showMinMax curve="monotone" /></Stat.Chart>
          </Stat>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" data-testid="spark-next" onClick={() => setWeek((w) => [...w.slice(1), Math.round(w.at(-1)! * 1.06)])}>다음 주</Button>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-inline">
        <h2 id="h-inline" className="text-title font-semibold">목록 안에 (고정 크기)</h2>
        <ul className="grid gap-2">
          {[
            { name: "api-gateway", data: [42, 45, 44, 51, 63, 58, 61], tone: "warning" as const },
            { name: "auth", data: [12, 11, 13, 12, 12, 11, 12], tone: "success" as const },
            { name: "search", data: [70, 75, 82, 91, 94, 97, 96], tone: "danger" as const },
          ].map((s) => (
            <li key={s.name} className="flex items-center justify-between gap-4 text-sm">
              <span>{s.name}</span>
              <Sparkline data={s.data} width={96} height={24} tone={s.tone} label={`${s.name} CPU`} unit="percent" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
