import { useState } from "react";
import { AnimatedNumber, Button, Stat } from "@yakihyuk0728/stratum-ui";
import { indent, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

/** A tiny decorative line chart (the figures say the same). */
function Sparkline({ values }: { values: number[] }) {
  const w = 96, h = 32, max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - ((v - min) / (max - min || 1)) * (h - 4)}`).join(" ");
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points={pts} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const controls = {
  label: ctl.text("Label", "매출"),
  value: ctl.text("Value", "₩12,500,000"),
  trend: ctl.radio("trend", ["up", "down", "flat"], "up"),
  tone: ctl.select("tone", [{ value: "auto", label: "자동 (trend에서)" }, "success", "danger", "neutral"], "auto", { description: "오르면 좋은지 나쁜지. 비용·오류율은 내려갈 때 success." }),
  delta: ctl.text("Delta", "27%"),
  help: ctl.text("Help", "지난달 대비"),
  chart: ctl.bool("Chart", true),
};

const MONTHS = [
  { name: "10월", revenue: 9840000, users: 7612, failure: 0.021, latency: 184, delta: { revenue: 4.2, users: 8.1, failure: 0.4, latency: 12 }, spark: [6, 8, 7, 9, 8, 10, 9] },
  { name: "11월", revenue: 12500000, users: 8204, failure: 0.013, latency: 201, delta: { revenue: 27, users: 7.8, failure: 0.8, latency: 17 }, spark: [8, 9, 11, 10, 12, 13, 15] },
];

function DashboardExample() {
  const [m, setM] = useState(1);
  const month = MONTHS[m]!;
  return (
    <div className="grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{month.name} 요약</p>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={m === 0} onClick={() => setM(0)}>10월</Button>
          <Button size="sm" variant="secondary" disabled={m === 1} onClick={() => setM(1)}>11월</Button>
        </div>
      </div>
      <div className="stat-grid">
        <Stat>
          <Stat.Label>매출</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.revenue} format={{ style: "currency", currency: "KRW" }} /></Stat.Value>
          <Stat.Delta trend="up">{month.delta.revenue}%</Stat.Delta>
          <Stat.Help>지난달 대비</Stat.Help>
          <Stat.Chart><Sparkline values={month.spark} /></Stat.Chart>
        </Stat>
        <Stat>
          <Stat.Label>활성 사용자</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.users} /></Stat.Value>
          <Stat.Delta trend="up">{month.delta.users}%</Stat.Delta>
          <Stat.Help>한 달에 한 번 이상 로그인</Stat.Help>
        </Stat>
        <Stat>
          <Stat.Label>결제 실패율</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.failure} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
          <Stat.Delta trend="down" tone="success">{month.delta.failure}%p</Stat.Delta>
          <Stat.Help>낮을수록 좋음</Stat.Help>
        </Stat>
        <Stat>
          <Stat.Label>평균 응답 시간</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.latency} animation="count" format={{ style: "unit", unit: "millisecond", unitDisplay: "short" }} /></Stat.Value>
          <Stat.Delta trend="up" tone="danger">{month.delta.latency}ms</Stat.Delta>
          <Stat.Help>알림 발송 API</Stat.Help>
        </Stat>
      </div>
    </div>
  );
}

export default function StatPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <div className="w-full max-w-xs rounded-lg bg-surface p-4 ring">
            <Stat>
              <Stat.Label>{v.label}</Stat.Label>
              <Stat.Value>{v.value}</Stat.Value>
              {v.delta && <Stat.Delta trend={v.trend} tone={v.tone === "auto" ? undefined : v.tone}>{v.delta}</Stat.Delta>}
              {v.help && <Stat.Help>{v.help}</Stat.Help>}
              {v.chart && <Stat.Chart><Sparkline values={[8, 9, 11, 10, 12, 13, 15]} /></Stat.Chart>}
            </Stat>
          </div>
        )}
        code={(v) =>
          snippet(["Stat"], `<Stat>
${indent([
            `<Stat.Label>${v.label}</Stat.Label>`,
            `<Stat.Value>${v.value}</Stat.Value>`,
            v.delta && `<Stat.Delta trend="${v.trend}"${v.tone !== "auto" ? ` tone="${v.tone}"` : ""}>${v.delta}</Stat.Delta>`,
            v.help && `<Stat.Help>${v.help}</Stat.Help>`,
            v.chart && `<Stat.Chart><Sparkline aria-hidden /></Stat.Chart>`,
          ].filter(Boolean).join("\n"))}
</Stat>`)
        }
      />

      <Examples>
        <Example
          title="대시보드 요약 (.stat-grid)"
          description=".stat-grid는 칸이 최소 180px가 되도록 들어가는 만큼 열을 만들고 사이에 가는 선을 그립니다. 값에 AnimatedNumber를 넣으면 달을 바꿀 때 숫자가 굴러갑니다."
          stage="fill"
          code={`<div className="stat-grid">
  <Stat>
    <Stat.Label>매출</Stat.Label>
    <Stat.Value><AnimatedNumber value={revenue} format={{ style: "currency", currency: "KRW" }} /></Stat.Value>
    <Stat.Delta trend="up">27%</Stat.Delta>
    <Stat.Help>지난달 대비</Stat.Help>
    <Stat.Chart><Sparkline values={spark} /></Stat.Chart>
  </Stat>
  <Stat>
    <Stat.Label>결제 실패율</Stat.Label>
    <Stat.Value><AnimatedNumber value={0.013} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
    {/* 내려가서 좋은 값: tone="success" */}
    <Stat.Delta trend="down" tone="success">0.8%p</Stat.Delta>
    <Stat.Help>낮을수록 좋음</Stat.Help>
  </Stat>
  <Stat>
    <Stat.Label>평균 응답 시간</Stat.Label>
    <Stat.Value><AnimatedNumber value={201} animation="count" format={{ style: "unit", unit: "millisecond", unitDisplay: "short" }} /></Stat.Value>
    {/* 올라서 나쁜 값: tone="danger" */}
    <Stat.Delta trend="up" tone="danger">17ms</Stat.Delta>
  </Stat>
</div>`}
        >
          <DashboardExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Stat"
          note="<dl> 하나입니다. Label은 <dt>, Value·Delta·Help·Chart는 <dd>라 각자 네이티브 속성을 받습니다. 여러 개는 감싸는 요소에 .stat-grid 클래스를 씁니다."
          rows={[
            { name: "Stat.Label", type: "<dt>", description: "지표 이름(힌트 색 작은 글자)." },
            { name: "Stat.Value", type: "<dd>", description: "값(크고 tabular-nums). AnimatedNumber를 넣으면 바뀔 때 움직입니다." },
            { name: "Stat.Delta", type: "<dd>", description: "변화량: 화살표와 톤, 화면 밖 낱말. 아래 표." },
            { name: "Stat.Help", type: "<dd>", description: "값 아래 짧은 설명(\"지난달 대비\")." },
            { name: "Stat.Chart", type: "<dd>", description: "글 아래, Stat 폭만큼의 작은 차트 자리. 장식이면 aria-hidden, 정보를 주면 자체 이름이 필요합니다." },
          ]}
        />
        <PropsTable
          title="Stat.Delta"
          rows={[
            { name: "trend", type: '"up" | "down" | "flat"', required: true, description: "움직인 방향. 화살표와 기본 톤·낱말을 정합니다." },
            { name: "tone", type: '"success" | "danger" | "neutral"', default: "up→success, down→danger, flat→neutral", description: "좋은지 나쁜지. 내려가서 좋은 값(비용·오류)은 tone=\"success\"." },
            { name: "trendLabel", type: "string", default: '"증가" | "감소" | "변동 없음"', description: "양 뒤에 화면 밖으로 읽는 낱말(\"12% 증가\"). \"\"이면 읽지 않습니다." },
          ]}
        />
      </Props>
    </>
  );
}
