import { StageBar, formatDuration, type StageBarRun } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const stages = [
  { key: "queue", label: tr("대기", "Queue"), p95: 45_000 },
  { key: "build", label: tr("빌드", "Build"), p95: 180_000 },
  { key: "test", label: tr("시험", "Test"), p95: 240_000 },
  { key: "deploy", label: tr("배포", "Deploy"), p95: 90_000 },
];
const runs: StageBarRun[] = [
  { id: "1204", label: "#1204", stages: [{ key: "queue", duration: 31_000 }, { key: "build", duration: 162_000 }, { key: "test", duration: 221_000 }, { key: "deploy", duration: 71_000 }] },
  { id: "1205", label: "#1205", stages: [{ key: "queue", duration: 8_000 }, { key: "build", duration: 58_000 }, { key: "test", duration: 199_000 }, { key: "deploy", duration: 62_000 }] },
  { id: "1206", label: "#1206", stages: [{ key: "queue", duration: 22_000 }, { key: "build", duration: 170_000 }, { key: "test", duration: 96_000 }, { key: "deploy", duration: null }] },
  { id: "1207", label: "#1207", stages: [{ key: "queue", duration: 41_000 }, { key: "build", duration: 236_000 }, { key: "test", duration: 262_000 }, { key: "deploy", duration: 66_000 }] },
];
const LABEL = tr("최근 배포 파이프라인", "Recent deploy pipelines");

const controls = {
  variant: ctl.radio("variant", ["waterfall", "ratio"], "waterfall"),
  legend: ctl.bool("legend", true),
  totals: ctl.bool("totals", true),
  rtl: rtlControl,
};

export default function StageBarPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "실행마다 단계가 언제 시작해 얼마나 걸렸는지 한 축에 놓습니다. 막대 위의 짧은 세로 눈금이 그 단계의 p95입니다. 넘은 단계는 넘은 부분을 위험 색 빗금으로, 끝에 경고 아이콘을, 이름에 \"p95 초과 +26초\"를 붙입니다. 시간 단위는 길이에 맞춰 ms·초·분으로 바뀝니다.",
          "Each run's stages on one axis, at their start and length. The short tick across a bar is that stage's p95. A stage past it is flagged three ways: the overrun hatched in the danger colour, a warning icon at its end, and \"over p95 by +26 sec\" in its name. The time unit follows the length: ms, seconds or minutes.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full min-w-0">
              <StageBar label={LABEL} stages={stages} runs={v.variant === "ratio" ? runs.slice(3) : runs} variant={v.variant} legend={v.legend} totals={v.totals} />
            </div>
          </Dir>
        )}
        code={(v) => dirCode(v.rtl, snippet(["StageBar"], `const stages = [
  { key: "queue", label: "${tr("대기", "Queue")}", p95: 45_000 },
  { key: "build", label: "${tr("빌드", "Build")}", p95: 180_000 },
  { key: "test", label: "${tr("시험", "Test")}", p95: 240_000 },
  { key: "deploy", label: "${tr("배포", "Deploy")}", p95: 90_000 },
];
const runs = [
  { id: "1207", label: "#1207", stages: [
    { key: "queue", duration: 41_000 },
    { key: "build", duration: 236_000 },   // ${tr("p95 초과", "over p95")}
    { key: "test", duration: 262_000 },
    { key: "deploy", duration: 66_000 },
  ] },
  …
];

${jsx("StageBar", {
  label: LABEL,
  stages: raw("stages"),
  runs: raw("runs"),
  variant: unless(v.variant, "waterfall"),
  legend: v.legend ? undefined : raw("false"),
  totals: v.totals ? undefined : raw("false"),
})}`))}
      />

      <Examples>
        <Example
          title={tr("겹치는 단계", "Overlapping stages")}
          description={tr("start를 주면 그 시각(실행 시작부터 ms)에 놓습니다. 없으면 앞 단계가 끝난 때입니다. 아래는 지역별 페이지 로드: 스크립트는 HTML과 함께 받습니다.", "A start puts a stage at that time (ms from the run's start); without one it follows the previous stage. Below, page loads by region: scripts download alongside the HTML.")}
          stage="fill"
          code={`<StageBar label="${tr("지역별 페이지 로드", "Page load by region")}" stages={steps} runs={[
  { id: "seoul", label: "${tr("서울", "Seoul")}", stages: [
    { key: "dns", duration: 12 }, { key: "tls", duration: 64 }, { key: "ttfb", duration: 190 },
    { key: "html", duration: 84 }, { key: "js", start: 300, duration: 380 },
  ] },
  …
]} />`}
        >
          <div className="w-full min-w-0">
            <StageBar
              label={tr("지역별 페이지 로드", "Page load by region")}
              stages={[{ key: "dns", label: "DNS", p95: 40 }, { key: "tls", label: "TLS", p95: 120 }, { key: "ttfb", label: tr("첫 바이트", "First byte"), p95: 280 }, { key: "html", label: "HTML", p95: 160 }, { key: "js", label: tr("스크립트", "Scripts"), p95: 420 }]}
              runs={[
                { id: "a", label: tr("서울", "Seoul"), stages: [{ key: "dns", duration: 12 }, { key: "tls", duration: 64 }, { key: "ttfb", duration: 190 }, { key: "html", duration: 84 }, { key: "js", start: 300, duration: 380 }] },
                { id: "b", label: tr("제주", "Jeju"), stages: [{ key: "dns", duration: 52 }, { key: "tls", duration: 118 }, { key: "ttfb", duration: 600 }, { key: "html", duration: 140 }, { key: "js", start: 820, duration: 395 }] },
              ]}
            />
          </div>
        </Example>

        <Example
          title={tr("한 줄 요약", "A one-line summary")}
          description={tr("variant=\"ratio\"는 실행 하나를 전체 너비 한 줄로, 단계마다 차지한 비율로 나눕니다. 표 칸이나 카드에.", "variant=\"ratio\" draws a run as one full-width line split by each stage's share. For a table cell or a card.")}
          code={`<StageBar label="#1207" variant="ratio" stages={stages} runs={[run]} legend={false} table={false} />

formatDuration(262_000); // "${formatDuration(262_000, { locale: tr("ko-KR", "en-US") })}"`}
        >
          <div className="grid w-full max-w-md gap-1">
            <StageBar label="#1207" variant="ratio" stages={stages} runs={runs.slice(3)} legend={false} table={false} totals={false} />
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="StageBar"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 막대 영역은 role=\"group\", 실행마다 이름 있는 group, 단계는 이름 있는 img(onSegmentClick이 있으면 버튼)이고 탭 정지점은 하나입니다.", "Native attributes go to the outer <div>. The bars are role=\"group\", each run a named group, each stage a named img (a button with onSegmentClick), with one tab stop.")}
          rows={[
            { name: "stages", type: "{ key, label, p95?, color? }[]", required: true, description: tr("단계 정의. 순서대로 팔레트 색, p95는 ms.", "The stages, coloured in order; p95 in ms.") },
            { name: "runs", type: "{ id, label, stages: { key, start?, duration }[] }[]", required: true, description: tr("실행들. start는 실행 시작부터 ms(없으면 앞 단계 뒤), duration이 null이면 건너뜀.", "The runs. start is ms from the run's start (else after the previous stage); a null duration skips the stage.") },
            { name: "variant", type: '"waterfall" | "ratio"', default: '"waterfall"', description: tr("시간 축 위 폭포, 또는 비율 한 줄.", "A waterfall on a time axis, or one line of shares.") },
            { name: "domain", type: "number", description: tr("축의 끝(ms). 기본은 가장 긴 실행을 둥글게.", "The axis end (ms); by default the longest run, rounded up.") },
            { name: "label / description", type: "string", description: tr("이름과 설명.", "The name and description.") },
            { name: "legend / table / totals", type: "boolean", default: "true", description: tr("범례(색과 p95), 표로 보기, 실행 이름 옆 합계.", "The key (colours and p95s), the table view, each run's total.") },
            { name: "formatDuration", type: "(ms) => string", default: tr("ms·초·분 자동", "ms, s or min"), description: tr("길이 글자.", "Duration text.") },
            { name: "locale", type: "string", description: tr("숫자와 단위의 locale.", "The locale of numbers and units.") },
            { name: "onSegmentClick / onActiveSegmentChange", type: "(segment) => void", description: tr("단계를 누를 때, 활성 단계가 바뀔 때. segment에는 run, stage, start, duration, over(p95 초과 ms), share.", "When a stage is clicked; when the active one changes. A segment has run, stage, start, duration, over (ms past p95) and share.") },
            { name: "renderTooltip", type: "(segment) => ReactNode", description: tr("툴팁 내용 바꾸기.", "Your own tooltip body.") },
          ]}
        />
        <PropsTable
          title={tr("도우미", "Helpers")}
          rows={[
            { name: "formatDuration(ms, { locale, unit?, signed? })", type: "string", description: tr("\"320ms\", \"4.2초\", \"2분 5초\".", "\"320ms\", \"4.2 sec\", \"2 min 5 sec\".") },
            { name: "durationTicks(max, count, { locale })", type: "{ ticks, max, unit, format }", description: tr("한 단위로 맞춘 길이 축 눈금.", "Duration axis ticks in one unit.") },
          ]}
        />
      </Props>
    </>
  );
}
