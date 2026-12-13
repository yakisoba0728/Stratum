import { useState } from "react";
import { StageBar, type StageBarRun, type StageBarSegment } from "../../src/react/stagebar";
import { Button } from "../../src/react/button";

export const title = "StageBar";

// A deploy pipeline: four stages with their p95s, five recent runs. #1207's build and tests overran.
const stages = [
  { key: "queue", label: "대기", p95: 45_000 },
  { key: "build", label: "빌드", p95: 180_000 },
  { key: "test", label: "시험", p95: 240_000 },
  { key: "deploy", label: "배포", p95: 90_000 },
];
const pipeline: StageBarRun[] = [
  { id: "1203", label: "#1203", stages: [{ key: "queue", duration: 12_000 }, { key: "build", duration: 151_000 }, { key: "test", duration: 203_000 }, { key: "deploy", duration: 64_000 }] },
  { id: "1204", label: "#1204", stages: [{ key: "queue", duration: 31_000 }, { key: "build", duration: 162_000 }, { key: "test", duration: 221_000 }, { key: "deploy", duration: 71_000 }] },
  { id: "1205", label: "#1205 (캐시)", stages: [{ key: "queue", duration: 8_000 }, { key: "build", duration: 58_000 }, { key: "test", duration: 199_000 }, { key: "deploy", duration: 62_000 }] },
  { id: "1206", label: "#1206 (실패)", stages: [{ key: "queue", duration: 22_000 }, { key: "build", duration: 170_000 }, { key: "test", duration: 96_000 }, { key: "deploy", duration: null }] },
  { id: "1207", label: "#1207", stages: [{ key: "queue", duration: 41_000 }, { key: "build", duration: 236_000 }, { key: "test", duration: 262_000 }, { key: "deploy", duration: 66_000 }] },
];

// A page load in ms: some steps overlap (an explicit start).
const load = [
  { key: "dns", label: "DNS", p95: 40 },
  { key: "tls", label: "TLS", p95: 120 },
  { key: "ttfb", label: "첫 바이트", p95: 280 },
  { key: "html", label: "HTML", p95: 160 },
  { key: "js", label: "스크립트", p95: 420 },
];
const loads: StageBarRun[] = [
  { id: "seoul", label: "서울", stages: [{ key: "dns", duration: 12 }, { key: "tls", duration: 64 }, { key: "ttfb", duration: 190 }, { key: "html", duration: 84 }, { key: "js", start: 300, duration: 380 }] },
  { id: "busan", label: "부산", stages: [{ key: "dns", duration: 18 }, { key: "tls", duration: 70 }, { key: "ttfb", duration: 240 }, { key: "html", duration: 92 }, { key: "js", start: 360, duration: 410 }] },
  { id: "jeju", label: "제주", stages: [{ key: "dns", duration: 52 }, { key: "tls", duration: 118 }, { key: "ttfb", duration: 600 }, { key: "html", duration: 140 }, { key: "js", start: 820, duration: 395 }] },
];

export default function StageBarPage() {
  const [runs, setRuns] = useState(pipeline);
  const [picked, setPicked] = useState<StageBarSegment | null>(null);
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">StageBar</h1>
        <p className="text-text-hint">실행마다 단계가 언제 시작해 얼마나 걸렸는지. 검은 눈금이 단계의 p95이고, 넘은 단계는 넘은 부분이 빗금, 끝에 경고 아이콘, 이름에 "p95 초과"가 붙습니다. 화살표 키로 단계를 옮깁니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-pipe">
        <h2 id="h-pipe" className="text-title font-semibold">배포 파이프라인</h2>
        <StageBar data-testid="pipeline" label="최근 배포 파이프라인" stages={stages} runs={runs} onSegmentClick={setPicked} />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" data-testid="add-run" onClick={() => setRuns((r) => [...r, { id: "1208", label: "#1208", stages: [{ key: "queue", duration: 9_000 }, { key: "build", duration: 140_000 }, { key: "test", duration: 230_000 }, { key: "deploy", duration: 95_000 }] }])}>새 실행</Button>
          <span className="text-sm" data-testid="picked">{picked ? `${picked.run.label} ${picked.stage.label}` : "단계를 누르면 여기에 나옵니다"}</span>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-load">
        <h2 id="h-load" className="text-title font-semibold">페이지 로드 (지역별, ms)</h2>
        <StageBar data-testid="load" label="지역별 페이지 로드 단계" stages={load} runs={loads} />
      </section>

      <section className="grid gap-3" aria-labelledby="h-ratio">
        <h2 id="h-ratio" className="text-title font-semibold">한 줄 요약 (비율)</h2>
        <StageBar data-testid="ratio" label="#1207 단계 비율" variant="ratio" stages={stages} runs={runs.slice(4, 5)} legend={false} table={false} />
      </section>

      <section className="grid gap-3" aria-labelledby="h-rtl" dir="rtl">
        <h2 id="h-rtl" className="text-title font-semibold">오른쪽에서 왼쪽 (RTL)</h2>
        <StageBar data-testid="rtl" label="RTL 단계" stages={load} runs={loads.slice(0, 2)} legend={false} />
      </section>
    </div>
  );
}
