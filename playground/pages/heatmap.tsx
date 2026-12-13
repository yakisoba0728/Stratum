import { useState } from "react";
import { Heatmap, type HeatmapCell } from "../../src/react/chart";

export const title = "Heatmap";

const T0 = Date.UTC(2026, 11, 14, 0, 0);
const hosts = ["web-1", "web-2", "web-3", "api-1", "api-2", "worker-1", "worker-2", "db-primary", "db-replica", "cache-1", "search-1", "queue-1"];
// 12 hosts × 288 five-minute buckets (a day): 3,456 cells.
const columns = Array.from({ length: 288 }, (_, i) => T0 + i * 5 * 6e4);
const values = hosts.map((h, r) => columns.map((_, c) => {
  if (h === "worker-2" && c >= 140 && c < 152) return null; // a gap in the metrics
  const wave = 40 + 30 * Math.sin((c / 288) * Math.PI * 2 - 1.2 + r * 0.4);
  const spike = h === "db-primary" && c > 200 && c < 214 ? 45 : 0;
  return Math.max(0, Math.min(100, Math.round(wave + spike + ((r * 7 + c * 13) % 11))));
}));
const days = ["월", "화", "수", "목", "금", "토", "일"];
const slots = ["0–6시", "6–12시", "12–18시", "18–24시"];
const orders = days.map((_, d) => slots.map((_, s) => (d === 2 && s === 0 ? null : Math.round(20 + 80 * Math.sin(((s + 1) * Math.PI) / 5) * (d >= 5 ? 1.4 : 1)))));

export default function HeatmapPage() {
  const [picked, setPicked] = useState<HeatmapCell | null>(null);
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Heatmap</h1>
        <p className="text-text-hint">호스트 × 시간 구간 격자. 값이 클수록 짙어지고(다크에서는 밝아지고), 값이 없는 칸은 빗금입니다. 화살표 키로 칸을 옮기고 Enter로 고릅니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-cpu">
        <h2 id="h-cpu" className="text-title font-semibold">호스트별 CPU (5분 단위, 하루)</h2>
        <Heatmap
          data-testid="hosts"
          label="호스트별 CPU 사용률"
          rows={hosts}
          columns={columns}
          values={values}
          unit="percent"
          utc
          maxHeight={260}
          minCellWidth={4}
          onCellClick={setPicked}
        />
        <p className="text-sm text-text-hint" data-testid="picked">
          {picked ? `${picked.row.label} · ${new Date(picked.column as number).toISOString().slice(11, 16)} UTC · ${picked.value ?? "값 없음"}` : "칸을 고르면 여기에 나옵니다"}
        </p>
      </section>

      <section className="grid gap-4" aria-labelledby="h-orders">
        <h2 id="h-orders" className="text-title font-semibold">요일 × 시간대 주문</h2>
        <Heatmap data-testid="orders" label="요일과 시간대별 주문 수" rows={days} columns={slots} values={orders} unit="건" cellHeight={32} />
      </section>
    </div>
  );
}
