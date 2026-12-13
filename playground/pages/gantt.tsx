import { useMemo, useState } from "react";
import { Gantt, expandRecurrence, type GanttItem, type GanttRange } from "../../src/react/gantt";
import { formatTimestamp } from "../../src/react/chart";

export const title = "Gantt";

// Fixed times (UTC) so every run draws the same: Monday 14 December 2026, "now" at 15:00.
const H = 36e5, D = 864e5;
const MON = Date.UTC(2026, 11, 14);
const NOW = MON + 15 * H;

const rows = [
  { key: "db", label: "db-primary", description: "PostgreSQL 16" },
  { key: "replica", label: "db-replica" },
  { key: "api", label: "api-gateway", description: "3대" },
  { key: "web", label: "웹 프론트" },
  { key: "search", label: "검색" },
  { key: "batch", label: "배치 작업" },
];

function weekItems(range: { start: number; end: number }): GanttItem[] {
  return [
    // Every Sunday 02:00–04:00: the database's maintenance window.
    ...expandRecurrence({ id: "db-maint", start: Date.UTC(2026, 10, 1, 2), duration: 2 * H, utc: true, item: { row: "db", label: "정기 점검", kind: "maintenance" as const, description: "VACUUM·인덱스 재구성" } }, range),
    // Nightly backups at 03:00 for 40 minutes.
    ...expandRecurrence({ id: "backup", start: Date.UTC(2026, 10, 1, 3), duration: 40 * 6e4, every: "day", utc: true, item: { row: "replica", label: "백업", tone: "neutral" as const } }, range),
    // Batch on weekdays 01:00–05:00.
    ...expandRecurrence({ id: "etl", start: Date.UTC(2026, 10, 2, 1), duration: 4 * H, weekdays: [1, 2, 3, 4, 5], utc: true, item: { row: "batch", label: "정산 집계", tone: "success" as const } }, range),
    { id: "deploy", row: "api", start: MON + 10 * H, end: MON + D + 14 * H, label: "v2.4 배포 (단계적)", progress: 0.6, description: "카나리 10% → 50% → 100%" },
    { id: "loadtest", row: "api", start: MON + 20 * H, end: MON + 2 * D + 6 * H, label: "부하 시험", tone: "neutral" },
    { id: "os", row: "search", start: MON + 2 * D + 1 * H, end: MON + 2 * D + 5 * H, label: "OS 보안 패치", kind: "maintenance" },
    { id: "reindex", row: "search", start: MON + 3 * D + 9 * H, end: MON + 4 * D + 12 * H, label: "색인 다시 만들기", tone: "warning", progress: 0.1 },
    { id: "launch", row: "web", start: MON + 3 * D + 10 * H, label: "연말 기획전 공개" },
    { id: "freeze", row: "web", start: MON + 4 * D + 18 * H, end: MON + 6 * D + 23 * H, label: "배포 동결", tone: "danger" },
  ];
}
const windows = [{ start: MON + 2 * D + 1 * H, end: MON + 2 * D + 3 * H, label: "네트워크 점검" }];

const fleet = Array.from({ length: 30 }, (_, i) => ({ key: `h${i}`, label: `worker-${String(i + 1).padStart(2, "0")}` }));
const fleetItems: GanttItem[] = fleet.map((h, i) => ({ id: `p${i}`, row: h.key, start: MON + (i % 7) * D + 2 * H, end: MON + (i % 7) * D + 3 * H, label: "커널 패치", kind: "maintenance" as const }));

export default function GanttPage() {
  const [range, setRange] = useState<{ start: number; end: number }>({ start: MON - D, end: MON + 6 * D });
  const items = useMemo(() => weekItems({ start: range.start - 7 * D, end: range.end + 7 * D }), [range]);
  const [picked, setPicked] = useState<GanttItem | null>(null);
  const onRange = (r: GanttRange) => setRange({ start: +r.start, end: +r.end });

  return (
    <div className="grid max-w-5xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Gantt</h1>
        <p className="text-text-hint">서비스별 일정. 점검은 빗금과 렌치·이름으로 보이고, 빨간 선이 지금입니다. 화살표 키로 일정 사이를 옮기고, PageUp/PageDown·+/−로 기간을 바꿉니다. 배경을 끌거나 Ctrl+휠로도 움직입니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-week">
        <h2 id="h-week" className="text-title font-semibold">주간 점검 일정</h2>
        <Gantt
          data-testid="schedule"
          label="주간 점검 일정"
          rows={rows}
          items={items}
          windows={windows}
          range={range}
          onRangeChange={onRange}
          now={NOW}
          utc
          onItemClick={setPicked}
        />
        <p className="text-sm text-text-hint" data-testid="range-text">{formatTimestamp(range.start, { utc: true })} – {formatTimestamp(range.end, { utc: true })}</p>
        <p className="text-sm" data-testid="picked">{picked ? `${picked.label} (${picked.id})` : "일정을 누르면 여기에 나옵니다"}</p>
      </section>

      <section className="grid gap-3" aria-labelledby="h-day">
        <h2 id="h-day" className="text-title font-semibold">오늘 하루</h2>
        <Gantt data-testid="today" label="오늘 일정" view="day" date={MON} rows={rows.slice(0, 4)} items={weekItems({ start: MON - D, end: MON + 2 * D })} now={NOW} utc />
      </section>

      <section className="grid gap-3" aria-labelledby="h-fleet">
        <h2 id="h-fleet" className="text-title font-semibold">서버 30대 패치 (세로 스크롤, 머리글 고정)</h2>
        <Gantt data-testid="fleet" label="서버 패치 일정" rows={fleet} items={fleetItems} date={MON} now={NOW} utc maxHeight={320} weekStartsOn={1} />
      </section>

      <section className="grid gap-3" aria-labelledby="h-rtl" dir="rtl">
        <h2 id="h-rtl" className="text-title font-semibold">오른쪽에서 왼쪽 (RTL)</h2>
        <Gantt data-testid="rtl" label="RTL 일정" rows={rows.slice(0, 3)} items={items} date={MON} now={NOW} utc toolbar={false} />
      </section>
    </div>
  );
}
