import { useMemo, useState } from "react";
import { BarChart, ChartBase, DonutChart, TimeSeriesChart, formatTimestamp, useChart } from "../../src/react/chart";
import { Button } from "../../src/react/button";

export const title = "Chart";

// Fixed times and a seeded generator: the same drawing on every run (tests read it).
const T0 = Date.UTC(2026, 11, 14, 0, 0);
const MIN = 6e4;
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function cpuData(seed: number) {
  const rnd = seeded(seed);
  return Array.from({ length: 48 }, (_, i) => {
    const base = 35 + 25 * Math.sin(i / 7);
    return {
      time: T0 + i * 30 * MIN,
      web1: Math.round(Math.min(99, base + rnd() * 18 + (i > 30 && i < 35 ? 30 : 0))),
      web2: i >= 20 && i <= 22 ? null : Math.round(base * 0.7 + rnd() * 12),
    };
  });
}
const memory = Array.from({ length: 48 }, (_, i) => ({ time: T0 + i * 30 * MIN, used: (3.1 + Math.sin(i / 9) * 0.6 + i * 0.02) * 1024 ** 3 }));
const throughput = Array.from({ length: 48 }, (_, i) => {
  const r = seeded(i + 7);
  return { time: T0 + i * 30 * MIN, ok: Math.round(900 + 400 * Math.sin(i / 6) + r() * 120), redirect: Math.round(80 + r() * 40), error: Math.round(i > 30 && i < 35 ? 160 : 10 + r() * 20) };
});
const sales = [
  { month: "7월", online: 4200000, store: 3100000 },
  { month: "8월", online: 4800000, store: 2900000 },
  { month: "9월", online: 3900000, store: 3300000 },
  { month: "10월", online: 5200000, store: 3000000 },
  { month: "11월", online: 6100000, store: 3500000 },
  { month: "12월", online: 5700000, store: 4100000 },
];
const regions = [
  { region: "서울", onTime: 1240, late: 86 },
  { region: "경기 남부", onTime: 980, late: 120 },
  { region: "부산·경남", onTime: 610, late: 41 },
  { region: "제주", onTime: 120, late: 33 },
];
const hourly = Array.from({ length: 12 }, (_, i) => ({ time: T0 + (8 + i) * 60 * MIN, orders: Math.round(20 + 30 * Math.sin((i + 1) / 3) ** 2) }));
const storage = [
  { key: "photo", label: "사진", value: 42.5 * 1024 ** 3 },
  { key: "video", label: "동영상", value: 31.2 * 1024 ** 3 },
  { key: "doc", label: "문서", value: 8.4 * 1024 ** 3 },
  { key: "etc", label: "기타", value: 3.1 * 1024 ** 3 },
];
const many = Array.from({ length: 20000 }, (_, i) => {
  const r = seeded(i)();
  return { time: T0 + i * 5000, latency: Math.round(120 + 40 * Math.sin(i / 400) + r * 30 + (i % 3700 === 0 ? 400 : 0)) };
});
const fmtWon = (v: number) => `₩${new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 }).format(v)}`;

/** A custom mark on ChartBase: a dot per value, sized by it. */
function Bubbles() {
  const c = useChart<{ team: string; tasks: number }>();
  return (
    <>
      {c.data.map((d, i) => {
        const [x, y] = c.point(i, d.tasks);
        return <circle key={d.team} cx={x} cy={y} r={4 + d.tasks / 6} fill="var(--chart-3)" fillOpacity={c.active?.index === i ? 0.9 : 0.55} />;
      })}
    </>
  );
}

export default function ChartPage() {
  const [seed, setSeed] = useState(1);
  const cpu = useMemo(() => cpuData(seed), [seed]);
  const [range, setRange] = useState<{ start: Date; end: Date } | null>(null);
  const [state, setState] = useState<"data" | "empty" | "loading">("data");
  const [stacked, setStacked] = useState(false);
  const shown = range ? cpu.filter((d) => d.time >= +range.start && d.time <= +range.end) : cpu;

  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Chart</h1>
        <p className="text-text-hint">ChartBase 위의 시계열·막대·도넛. 축과 눈금은 locale을 따르고, 단위(%·bytes·ms·req/s)는 축·툴팁·표에 같게 쓰입니다. 범례로 계열을 숨기고, 화살표 키로 값을 오가고, 표로 볼 수 있습니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-ops">
        <h2 id="h-ops" className="text-title font-semibold">운영 대시보드</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" data-testid="cpu-refresh" onClick={() => setSeed((s) => s + 1)}>새 데이터</Button>
          <Button size="sm" variant="secondary" data-testid="cpu-empty" onClick={() => setState("empty")}>빈 데이터</Button>
          <Button size="sm" variant="secondary" data-testid="cpu-loading" onClick={() => setState("loading")}>불러오는 중</Button>
          <Button size="sm" variant="secondary" data-testid="cpu-data" onClick={() => setState("data")}>데이터</Button>
          {range && <Button size="sm" variant="secondary" data-testid="cpu-reset" onClick={() => setRange(null)}>전체 기간</Button>}
          <span className="text-sm text-text-hint" data-testid="cpu-range">{range ? `${formatTimestamp(+range.start, { utc: true })} – ${formatTimestamp(+range.end, { utc: true })}` : "끌어서 확대"}</span>
        </div>
        <TimeSeriesChart
          data-testid="cpu"
          label="호스트별 CPU 사용률"
          description="web-1이 18시 무렵 경고선을 넘었다가 배포 뒤 내려옵니다."
          data={state === "empty" ? [] : shown}
          loading={state === "loading"}
          series={[{ key: "web1", label: "web-1" }, { key: "web2", label: "web-2" }]}
          x={{ key: "time", utc: true, label: "시각" }}
          y={{ domain: [0, 100] }}
          unit="percent"
          thresholds={[{ value: 80, label: "경고", tone: "warning", fill: "above" }, { value: 95, label: "위험", tone: "danger" }]}
          annotations={[{ start: T0 + 17.5 * 60 * MIN, end: T0 + 18.5 * 60 * MIN, label: "배포 v2.3", tone: "accent" }, { start: T0 + 10 * 60 * MIN, label: "인시던트", tone: "danger" }]}
          syncId="ops"
          onRangeSelect={setRange}
        />
        <TimeSeriesChart
          data-testid="memory"
          label="메모리 사용량"
          data={memory}
          series={[{ key: "used", label: "사용 중" }]}
          x={{ key: "time", utc: true }}
          variant="area"
          curve="monotone"
          unit="bytes"
          height={160}
          syncId="ops"
        />
        <TimeSeriesChart
          data-testid="throughput"
          label="상태별 요청 처리량"
          data={throughput}
          series={[{ key: "ok", label: "2xx" }, { key: "redirect", label: "3xx" }, { key: "error", label: "5xx", color: 8 }]}
          x={{ key: "time", utc: true }}
          variant="stacked"
          unit="req/s"
          height={180}
          syncId="ops"
        />
      </section>

      <section className="grid gap-4" aria-labelledby="h-bar">
        <h2 id="h-bar" className="text-title font-semibold">막대</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" data-testid="sales-stack" onClick={() => setStacked((s) => !s)}>{stacked ? "나란히" : "쌓기"}</Button>
        </div>
        <BarChart data-testid="sales" label="채널별 월 매출" data={sales} series={[{ key: "online", label: "온라인" }, { key: "store", label: "매장" }]} x="month" stacked={stacked} formatValue={fmtWon} unit="원" />
        <BarChart data-testid="regions" label="지역별 배송" data={regions} series={[{ key: "onTime", label: "제때 도착" }, { key: "late", label: "지연" }]} x="region" orientation="horizontal" stacked unit="건" height={200} />
        <BarChart data-testid="orders" label="시간대별 주문" data={hourly} series={[{ key: "orders", label: "주문" }]} x={{ key: "time", type: "time", utc: true }} unit="건" height={180} />
      </section>

      <section className="grid gap-4" aria-labelledby="h-donut">
        <h2 id="h-donut" className="text-title font-semibold">도넛</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <DonutChart data-testid="storage" label="저장 공간" data={storage} unit="bytes" />
          <DonutChart data-testid="payments" label="결제 수단" variant="pie" data={[{ key: "card", label: "카드", value: 68 }, { key: "bank", label: "계좌 이체", value: 22 }, { key: "point", label: "포인트", value: 10 }]} unit="percent" />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-many">
        <h2 id="h-many" className="text-title font-semibold">점 2만 개</h2>
        <TimeSeriesChart data-testid="latency" label="응답 시간 (5초 간격, 하루 남짓)" data={many} series={[{ key: "latency", label: "p50" }]} x={{ key: "time", utc: true }} unit="ms" thresholds={[{ value: 300, label: "SLO", tone: "neutral" }]} table={false} />
      </section>

      <section className="grid gap-4" aria-labelledby="h-custom">
        <h2 id="h-custom" className="text-title font-semibold">직접 그리기</h2>
        <ChartBase data-testid="custom" label="팀별 진행 중인 일" data={[{ team: "디자인", tasks: 12 }, { team: "프론트엔드", tasks: 21 }, { team: "백엔드", tasks: 17 }, { team: "QA", tasks: 6 }]} series={[{ key: "tasks", label: "진행 중", color: 3 }]} x={{ key: "team", type: "band" }} unit="건" height={200}>
          <Bubbles />
        </ChartBase>
      </section>
    </div>
  );
}
