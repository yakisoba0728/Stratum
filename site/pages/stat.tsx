import { useState } from "react";
import { AnimatedNumber, Button, Stat } from "@yakihyuk0728/stratum-ui";
import { indent, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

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
  label: ctl.text("Label", tr("매출", "Revenue")),
  value: ctl.text("Value", tr("₩12,500,000", "$12,500")),
  trend: ctl.radio("trend", ["up", "down", "flat"], "up"),
  tone: ctl.select("tone", [{ value: "auto", label: tr("자동 (trend에서)", "Auto (from trend)") }, "success", "danger", "neutral"], "auto", { description: tr("내려가서 좋은 값(비용·오류율)은 success.", "Use success for values where down is good (costs, error rates).") }),
  delta: ctl.text("Delta", "27%"),
  help: ctl.text("Help", tr("지난달 대비", "vs. last month")),
  chart: ctl.bool("Chart", true),
};

const MONTHS = [
  { name: tr("10월", "October"), revenue: tr(9840000, 9840), users: 7612, failure: 0.021, latency: 184, delta: { revenue: 4.2, users: 8.1, failure: 0.4, latency: 12 }, spark: [6, 8, 7, 9, 8, 10, 9] },
  { name: tr("11월", "November"), revenue: tr(12500000, 12500), users: 8204, failure: 0.013, latency: 201, delta: { revenue: 27, users: 7.8, failure: 0.8, latency: 17 }, spark: [8, 9, 11, 10, 12, 13, 15] },
];

function DashboardExample() {
  const [m, setM] = useState(1);
  const month = MONTHS[m]!;
  return (
    <div className="grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{tr(<>{month.name} 요약</>, <>{month.name} summary</>)}</p>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={m === 0} onClick={() => setM(0)}>{tr("10월", "Oct")}</Button>
          <Button size="sm" variant="secondary" disabled={m === 1} onClick={() => setM(1)}>{tr("11월", "Nov")}</Button>
        </div>
      </div>
      <div className="stat-grid">
        <Stat>
          <Stat.Label>{tr("매출", "Revenue")}</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.revenue} format={{ style: "currency", currency: tr("KRW", "USD"), maximumFractionDigits: 0 }} /></Stat.Value>
          <Stat.Delta trend="up">{month.delta.revenue}%</Stat.Delta>
          <Stat.Help>{tr("지난달 대비", "vs. last month")}</Stat.Help>
          <Stat.Chart><Sparkline values={month.spark} /></Stat.Chart>
        </Stat>
        <Stat>
          <Stat.Label>{tr("활성 사용자", "Active users")}</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.users} /></Stat.Value>
          <Stat.Delta trend="up">{month.delta.users}%</Stat.Delta>
          <Stat.Help>{tr("한 달에 한 번 이상 로그인", "Signed in at least once a month")}</Stat.Help>
        </Stat>
        <Stat>
          <Stat.Label>{tr("결제 실패율", "Payment failure rate")}</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.failure} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
          <Stat.Delta trend="down" tone="success">{month.delta.failure}{tr("%p", " pp")}</Stat.Delta>
          <Stat.Help>{tr("낮을수록 좋음", "Lower is better")}</Stat.Help>
        </Stat>
        <Stat>
          <Stat.Label>{tr("평균 응답 시간", "Avg. response time")}</Stat.Label>
          <Stat.Value><AnimatedNumber value={month.latency} animation="count" format={{ style: "unit", unit: "millisecond", unitDisplay: "short" }} /></Stat.Value>
          <Stat.Delta trend="up" tone="danger">{month.delta.latency}ms</Stat.Delta>
          <Stat.Help>{tr("알림 발송 API", "Notifications API")}</Stat.Help>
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
          title={tr("대시보드 요약 (.stat-grid)", "Dashboard summary (.stat-grid)")}
          description={tr(".stat-grid는 칸을 180px 이상으로 나눕니다. 달을 바꿔 보세요.", ".stat-grid splits into cells at least 180px wide. Try switching months.")}
          stage="fill"
          code={tr(`<div className="stat-grid">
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
</div>`, `<div className="stat-grid">
  <Stat>
    <Stat.Label>Revenue</Stat.Label>
    <Stat.Value><AnimatedNumber value={revenue} format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} /></Stat.Value>
    <Stat.Delta trend="up">27%</Stat.Delta>
    <Stat.Help>vs. last month</Stat.Help>
    <Stat.Chart><Sparkline values={spark} /></Stat.Chart>
  </Stat>
  <Stat>
    <Stat.Label>Payment failure rate</Stat.Label>
    <Stat.Value><AnimatedNumber value={0.013} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
    {/* down is good: tone="success" */}
    <Stat.Delta trend="down" tone="success">0.8 pp</Stat.Delta>
    <Stat.Help>Lower is better</Stat.Help>
  </Stat>
  <Stat>
    <Stat.Label>Avg. response time</Stat.Label>
    <Stat.Value><AnimatedNumber value={201} animation="count" format={{ style: "unit", unit: "millisecond", unitDisplay: "short" }} /></Stat.Value>
    {/* up is bad: tone="danger" */}
    <Stat.Delta trend="up" tone="danger">17ms</Stat.Delta>
  </Stat>
</div>`)}
        >
          <DashboardExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Stat"
          note={tr("<dl> 하나로, Label은 <dt>, 나머지는 <dd>입니다. 여러 개는 .stat-grid로 감쌉니다.", "A single <dl>: Label is the <dt>, the rest are <dd>s. Wrap several in .stat-grid.")}
          rows={[
            { name: "Stat.Label", type: "<dt>", description: tr("지표 이름.", "The metric's name.") },
            { name: "Stat.Value", type: "<dd>", description: tr("큰 값(tabular-nums). AnimatedNumber를 넣어도 됩니다.", "The big value (tabular-nums). An AnimatedNumber works too.") },
            { name: "Stat.Delta", type: "<dd>", description: tr("변화량(아래 표).", "The change (see the table below).") },
            { name: "Stat.Help", type: "<dd>", description: tr("값 아래 짧은 설명(\"지난달 대비\").", "A short note under the value (\"vs. last month\").") },
            { name: "Stat.Chart", type: "<dd>", description: tr("Stat 폭의 작은 차트 자리. 장식이면 aria-hidden을.", "A small, Stat-wide chart slot. Add aria-hidden if it's decorative.") },
          ]}
        />
        <PropsTable
          title="Stat.Delta"
          rows={[
            { name: "trend", type: '"up" | "down" | "flat"', required: true, description: tr("움직인 방향. 화살표와 기본 톤을 정합니다.", "The direction of change. Sets the arrow and the default tone.") },
            { name: "tone", type: '"success" | "danger" | "neutral"', default: "up→success, down→danger, flat→neutral", description: tr("내려가서 좋은 값(비용·오류)은 tone=\"success\".", "For values where down is good (costs, errors), use tone=\"success\".") },
            { name: "trendLabel", type: "string", default: tr('"증가" | "감소" | "변동 없음"', '"increase" | "decrease" | "no change"'), description: tr("화면 밖으로 읽는 낱말(\"12% 증가\"). \"\"이면 읽지 않습니다.", "The word read to screen readers (\"12% increase\"). \"\" reads nothing.") },
          ]}
        />
      </Props>
    </>
  );
}
