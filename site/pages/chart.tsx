import { useState } from "react";
import { BarChart, Button, ChartBase, DonutChart, TimeSeriesChart, formatTimestamp, formatUnit, timeTicks, useChart } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

// Fixed times (UTC) so the page draws the same on every visit.
const T0 = Date.UTC(2026, 11, 14, 0, 0);
const HOUR = 36e5;
const wave = (i: number, phase = 0) => Math.sin(i / 6 + phase);
const cpu = Array.from({ length: 48 }, (_, i) => ({
  time: T0 + i * HOUR / 2,
  web1: Math.round(Math.min(99, 42 + 22 * wave(i) + ((i * 37) % 11) + (i > 30 && i < 35 ? 28 : 0))),
  web2: i >= 20 && i <= 22 ? null : Math.round(30 + 15 * wave(i, 1) + ((i * 17) % 9)),
}));
const CPU_SERIES = [{ key: "web1", label: "web-1" }, { key: "web2", label: "web-2" }];
const traffic = Array.from({ length: 48 }, (_, i) => ({
  time: T0 + i * HOUR / 2,
  ok: Math.round(900 + 400 * wave(i) + ((i * 53) % 120)),
  redirect: Math.round(80 + ((i * 29) % 40)),
  error: i > 30 && i < 35 ? 160 : 10 + ((i * 7) % 20),
}));
const sales = tr(
  [{ month: "7월", online: 4200000, store: 3100000 }, { month: "8월", online: 4800000, store: 2900000 }, { month: "9월", online: 3900000, store: 3300000 }, { month: "10월", online: 5200000, store: 3000000 }, { month: "11월", online: 6100000, store: 3500000 }, { month: "12월", online: 5700000, store: 4100000 }],
  [{ month: "Jul", online: 4200, store: 3100 }, { month: "Aug", online: 4800, store: 2900 }, { month: "Sep", online: 3900, store: 3300 }, { month: "Oct", online: 5200, store: 3000 }, { month: "Nov", online: 6100, store: 3500 }, { month: "Dec", online: 5700, store: 4100 }],
);
const money = (v: number) => tr(`₩${new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 }).format(v)}`, `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(v)}`);
const regions = tr(
  [{ region: "서울", onTime: 1240, late: 86 }, { region: "경기 남부", onTime: 980, late: 120 }, { region: "부산·경남", onTime: 610, late: 41 }, { region: "제주", onTime: 120, late: 33 }],
  [{ region: "Seattle", onTime: 1240, late: 86 }, { region: "Portland", onTime: 980, late: 120 }, { region: "Boise", onTime: 610, late: 41 }, { region: "Anchorage", onTime: 120, late: 33 }],
);
const storage = [
  { key: "photo", label: tr("사진", "Photos"), value: 42.5 * 1024 ** 3 },
  { key: "video", label: tr("동영상", "Videos"), value: 31.2 * 1024 ** 3 },
  { key: "doc", label: tr("문서", "Documents"), value: 8.4 * 1024 ** 3 },
  { key: "etc", label: tr("기타", "Other"), value: 3.1 * 1024 ** 3 },
];

const CPU = tr("호스트별 CPU 사용률", "CPU by host");
const WARN = tr("경고", "Warning");
const DANGER = tr("위험", "Critical");
const DEPLOY = tr("배포 v2.3", "Deploy v2.3");

const controls = {
  variant: ctl.radio("variant", ["line", "area", "stacked"], "line"),
  curve: ctl.radio("curve", ["linear", "monotone", "step"], "linear"),
  thresholds: ctl.bool("thresholds", true, { description: tr("경고 80%·위험 95% 선, 경고 위쪽은 옅게 칠합니다.", "Warning 80% and critical 95% lines; tints above the warning.") }),
  annotations: ctl.bool("annotations", true, { description: tr("배포 구간을 세로 띠로.", "A deploy window as a vertical band.") }),
  legend: ctl.bool("legend", true),
  state: ctl.radio(tr("상태", "State"), [{ value: "data", label: tr("데이터", "Data") }, { value: "loading", label: "loading" }, { value: "empty", label: tr("빈 데이터", "Empty") }], "data"),
};

function ZoomExample() {
  const [range, setRange] = useState<{ start: Date; end: Date } | null>(null);
  const shown = range ? cpu.filter((d) => d.time >= +range.start && d.time <= +range.end) : cpu;
  return (
    <div className="grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-text-hint">
        <span>{range ? `${formatTimestamp(+range.start, { utc: true, locale: tr("ko-KR", "en-US") })} – ${formatTimestamp(+range.end, { utc: true, locale: tr("ko-KR", "en-US") })}` : tr("플롯을 가로로 끌어 보세요.", "Drag across the plot.")}</span>
        {range && <Button size="sm" variant="secondary" onClick={() => setRange(null)}>{tr("전체 기간", "Full range")}</Button>}
      </div>
      <TimeSeriesChart label={CPU} data={shown} series={CPU_SERIES} x={{ key: "time", utc: true }} unit="percent" y={{ domain: [0, 100] }} onRangeSelect={setRange} syncId="docs" height={200} />
      <TimeSeriesChart label={tr("상태별 요청 처리량", "Requests by status")} data={range ? traffic.filter((d) => d.time >= +range.start && d.time <= +range.end) : traffic} series={[{ key: "ok", label: "2xx" }, { key: "redirect", label: "3xx" }, { key: "error", label: "5xx", color: 8 }]} x={{ key: "time", utc: true }} variant="stacked" unit="req/s" syncId="docs" height={160} />
    </div>
  );
}

/** A custom mark: one dot per value, read from the chart. */
function Dots() {
  const c = useChart<{ team: string; tasks: number }>();
  return <>{c.data.map((d, i) => <circle key={d.team} cx={c.point(i, d.tasks)[0]} cy={c.point(i, d.tasks)[1]} r={c.active?.index === i ? 7 : 5} fill="var(--chart-3)" />)}</>;
}

export default function ChartPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "운영 대시보드용 시계열. 시간 축은 분·시·일 경계에 눈금을 두고 locale대로 씁니다. 범례 항목을 눌러 계열을 숨기고, 플롯에 초점을 두고 화살표 키로 값을 하나씩 들어 볼 수 있습니다.",
          "Time series for an ops dashboard. The time axis puts ticks on minute, hour and day boundaries, written in the locale. Click a legend item to hide a series; focus the plot and use the arrow keys to step through the values.",
        )}
        render={(v) => (
          <div className="w-full min-w-0">
            <TimeSeriesChart
              label={CPU}
              data={v.state === "empty" ? [] : cpu}
              loading={v.state === "loading"}
              series={CPU_SERIES}
              x={{ key: "time", utc: true }}
              variant={v.variant}
              curve={v.curve}
              unit="percent"
              y={{ domain: [0, 100] }}
              legend={v.legend}
              thresholds={v.thresholds ? [{ value: 80, label: WARN, tone: "warning", fill: "above" }, { value: 95, label: DANGER, tone: "danger" }] : undefined}
              annotations={v.annotations ? [{ start: T0 + 17.5 * HOUR, end: T0 + 18.5 * HOUR, label: DEPLOY, tone: "accent" }] : undefined}
            />
          </div>
        )}
        code={(v) => snippet(["TimeSeriesChart"], jsx("TimeSeriesChart", {
          label: CPU,
          data: raw(v.state === "empty" ? "[]" : "cpu"),
          loading: v.state === "loading" || undefined,
          series: raw(`[{ key: "web1", label: "web-1" }, { key: "web2", label: "web-2" }]`),
          x: raw(`{ key: "time", utc: true }`),
          variant: unless(v.variant, "line"),
          curve: unless(v.curve, "linear"),
          unit: "percent",
          y: raw("{ domain: [0, 100] }"),
          legend: v.legend ? undefined : raw("false"),
          thresholds: v.thresholds ? raw(`[\n    { value: 80, label: "${WARN}", tone: "warning", fill: "above" },\n    { value: 95, label: "${DANGER}", tone: "danger" },\n  ]`) : undefined,
          annotations: v.annotations ? raw(`[{ start: deployStart, end: deployEnd, label: "${DEPLOY}", tone: "accent" }]`) : undefined,
        }))}
      />

      <Examples>
        <Example
          title={tr("끌어서 확대, 십자선 맞추기", "Drag to zoom, synced crosshairs")}
          description={tr("onRangeSelect는 끈 구간의 시작·끝을 Date로 줍니다(Shift+화살표와 Enter로도). 같은 syncId의 차트는 십자선을 같은 시각에 둡니다.", "onRangeSelect gets the dragged range as Dates (Shift+arrows then Enter works too). Charts with the same syncId keep their crosshairs at the same time.")}
          stage="fill"
          code={`const [range, setRange] = useState(null);
const shown = range ? cpu.filter((d) => d.time >= +range.start && d.time <= +range.end) : cpu;

<TimeSeriesChart label="${CPU}" data={shown} series={hosts} unit="percent" onRangeSelect={setRange} syncId="ops" />
<TimeSeriesChart label="${tr("요청 처리량", "Requests")}" data={traffic} series={statuses} variant="stacked" unit="req/s" syncId="ops" />`}
        >
          <ZoomExample />
        </Example>

        <Example
          title={tr("단위", "Units")}
          description={tr("unit 하나로 축 눈금·툴팁·표가 같은 단위를 씁니다. 바이트는 축 전체가 한 단위(GB)로 맞춰지고, 툴팁은 값마다 알맞은 단위로 씁니다.", "One unit for the axis, tooltip and table. Bytes put the whole axis in one unit (GB); the tooltip picks the best unit per value.")}
          stage="fill"
          code={`<TimeSeriesChart unit="bytes" variant="area" … />   // 0 GB, 1 GB… / 3.4 GB
<TimeSeriesChart unit="ms" … />                       // 120 ms, 1.2 s
<TimeSeriesChart unit="req/s" … />                    // 1,200 req/s
<TimeSeriesChart formatValue={(v) => \`\${v} pts\`} … />

formatUnit(1572864, "bytes"); // "${formatUnit(1572864, "bytes", { locale: tr("ko-KR", "en-US") })}"
formatUnit(2400, "ms");       // "${formatUnit(2400, "ms", { locale: tr("ko-KR", "en-US") })}"`}
        >
          <div className="w-full min-w-0">
            <TimeSeriesChart label={tr("메모리 사용량", "Memory used")} data={cpu.map((d, i) => ({ time: d.time, used: (3.1 + Math.sin(i / 9) * 0.6 + i * 0.02) * 1024 ** 3 }))} series={[{ key: "used", label: tr("사용 중", "Used") }]} x={{ key: "time", utc: true }} variant="area" curve="monotone" unit="bytes" height={180} />
          </div>
        </Example>

        <Example
          title={tr("막대: 묶음·누적·가로", "Bars: grouped, stacked, horizontal")}
          description={tr("막대는 24px을 넘지 않고, 끝만 둥글고, 누적 조각 사이는 2px 띕니다. 긴 이름은 가로 막대로.", "Bars stay under 24px, round only their end, and stacked pieces keep a 2px gap. Long names read better as horizontal bars.")}
          stage="fill"
          code={`<BarChart label="${tr("채널별 월 매출", "Monthly revenue by channel")}" data={sales} x="month" series={channels} formatValue={money} />
<BarChart label="${tr("지역별 배송", "Deliveries by region")}" data={regions} x="region" series={statuses} orientation="horizontal" stacked unit="${tr("건", "orders")}" />
<BarChart label="${tr("시간대별 주문", "Orders by hour")}" data={hourly} x={{ key: "time", type: "time" }} series={[{ key: "orders", label: "${tr("주문", "Orders")}" }]} />`}
        >
          <div className="grid w-full min-w-0 gap-6">
            <BarChart label={tr("채널별 월 매출", "Monthly revenue by channel")} data={sales} series={[{ key: "online", label: tr("온라인", "Online") }, { key: "store", label: tr("매장", "In store") }]} x="month" formatValue={money} height={200} />
            <BarChart label={tr("지역별 배송", "Deliveries by region")} data={regions} series={[{ key: "onTime", label: tr("제때 도착", "On time") }, { key: "late", label: tr("지연", "Late") }]} x="region" orientation="horizontal" stacked unit={tr("건", "orders")} height={180} />
          </div>
        </Example>

        <Example
          title={tr("도넛·파이", "Donut and pie")}
          description={tr("한 전체의 부분. 범례로 조각을 숨기면 나머지가 틈을 메우고, 툴팁과 표는 비율을 함께 보입니다.", "Parts of one whole. Hiding a part in the legend closes the gap; the tooltip and table show each share.")}
          code={`<DonutChart label="${tr("저장 공간", "Storage")}" unit="bytes" data={[
  { key: "photo", label: "${tr("사진", "Photos")}", value: 42.5 * 1024 ** 3 },
  { key: "video", label: "${tr("동영상", "Videos")}", value: 31.2 * 1024 ** 3 },
  …
]} />`}
        >
          <div className="grid w-full max-w-xl gap-6 sm:grid-cols-2">
            <DonutChart label={tr("저장 공간", "Storage")} data={storage} unit="bytes" size={180} />
            <DonutChart label={tr("결제 수단", "Payment methods")} variant="pie" data={[{ key: "card", label: tr("카드", "Card"), value: 68 }, { key: "bank", label: tr("계좌 이체", "Bank transfer"), value: 22 }, { key: "point", label: tr("포인트", "Points"), value: 10 }]} unit="percent" size={180} />
          </div>
        </Example>

        <Example
          title={tr("ChartBase에 직접 그리기", "Your own marks on ChartBase")}
          description={tr("축·범례·툴팁·키보드·표 보기는 ChartBase가 맡고, 표식은 useChart()의 척도로 그립니다. point(i, v)가 데이터 i, 값 v의 SVG 좌표입니다.", "ChartBase does the axes, legend, tooltip, keyboard and table; you draw marks with useChart()'s scales. point(i, v) is the SVG position of datum i at value v.")}
          stage="fill"
          code={`function Dots() {
  const c = useChart();
  return c.data.map((d, i) => {
    const [x, y] = c.point(i, d.tasks);
    return <circle key={d.team} cx={x} cy={y} r={c.active?.index === i ? 7 : 5} fill="var(--chart-3)" />;
  });
}

<ChartBase label="${tr("팀별 진행 중인 일", "Open tasks by team")}" data={teams} x={{ key: "team", type: "band" }} series={[{ key: "tasks", label: "${tr("진행 중", "Open")}" }]}>
  <Dots />
</ChartBase>`}
        >
          <div className="w-full min-w-0">
            <ChartBase label={tr("팀별 진행 중인 일", "Open tasks by team")} data={[{ team: tr("디자인", "Design"), tasks: 12 }, { team: tr("프론트엔드", "Frontend"), tasks: 21 }, { team: tr("백엔드", "Backend"), tasks: 17 }, { team: "QA", tasks: 6 }]} series={[{ key: "tasks", label: tr("진행 중", "Open"), color: 3 }]} x={{ key: "team", type: "band" }} height={180}>
              <Dots />
            </ChartBase>
          </div>
        </Example>

        <Example
          title={tr("시간 눈금 도우미", "Time tick helpers")}
          description={tr("차트가 쓰는 시간 척도를 그대로 꺼내 씁니다(Gantt 같은 다른 시각화에도).", "The charts' time scale, for your own use (a Gantt chart, a timeline).")}
          code={`timeTicks(start, end, { count: 6, locale: "${tr("ko-KR", "en-US")}", utc: true })
// ${timeTicks(T0 + 21 * HOUR, T0 + 27 * HOUR, { count: 6, utc: true, locale: tr("ko-KR", "en-US") }).map((t) => t.label).join(", ")}`}
        >
          <ul className="flex flex-wrap gap-3 font-mono text-sm">
            {timeTicks(T0 + 21 * HOUR, T0 + 27 * HOUR, { count: 6, utc: true, locale: tr("ko-KR", "en-US") }).map((t) => <li key={t.value} className={t.major ? "font-semibold" : undefined}>{t.label}</li>)}
          </ul>
        </Example>
      </Examples>

      <Props description={tr("TimeSeriesChart·BarChart·DonutChart는 ChartBase의 props를 함께 받습니다.", "TimeSeriesChart, BarChart and DonutChart take ChartBase's props too.")}>
        <PropsTable
          title="ChartBase"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 플롯(svg)이 하나의 탭 정지점이고 role=\"group\"·aria-roledescription=\"차트\"입니다.", "Native attributes go to the outer <div>. The plot (svg) is one tab stop, role=\"group\" with aria-roledescription=\"chart\".")}
          rows={[
            { name: "data", type: "T[]", required: true, description: tr("행 배열. x로 정렬되어 있어야 합니다.", "The rows, sorted by x.") },
            { name: "series", type: "{ key, label, color? }[]", required: true, description: tr("그릴 필드. color는 팔레트 칸(1–8)이나 CSS 색. 9번째부터는 --chart-other.", "Fields to draw. color is a palette slot (1–8) or a CSS colour; the ninth on take --chart-other.") },
            { name: "x", type: "{ key, type?, domain?, label?, format?, tickCount?, hide?, utc?, hour12? }", required: true, description: tr("time(기본)·linear·band. 시간은 Date·epoch ms·ISO 문자열.", "time (default), linear or band. Times may be Dates, epoch ms or ISO strings.") },
            { name: "y", type: "{ domain?, zero?, tickCount?, hide? }", description: tr("값 축. zero 기본 true.", "The value axis. zero defaults to true.") },
            { name: "unit", type: '"percent" | "ratio" | "ms" | "s" | "bytes" | "bytes/s" | "bits/s" | string', description: tr("축·툴팁·표·요약의 단위. 그 밖의 글자는 숫자 뒤에 붙습니다.", "The unit for the axis, tooltip, table and summary. Any other text follows the number.") },
            { name: "formatValue", type: "(value: number) => string", description: tr("툴팁·표·요약의 값 글자(축은 unit으로 둥근 눈금).", "Value text for the tooltip, table and summary (the axis keeps round ticks in unit).") },
            { name: "label", type: "string", description: tr("접근 가능한 이름(aria-label·aria-labelledby도 됩니다).", "The accessible name (aria-label or aria-labelledby work too).") },
            { name: "description", type: "string", description: tr("보조 기술에 읽어 줄 설명.", "A description for assistive technology.") },
            { name: "height / width", type: "number", default: "240 / —", description: tr("너비를 주지 않으면 부모를 채우고 따라갑니다(ResizeObserver).", "Without a width it fills its parent and follows it (ResizeObserver).") },
            { name: "legend", type: "boolean", default: tr("계열 2개 이상", "2+ series"), description: tr("누르면 계열을 숨기는 범례.", "A legend whose items hide series.") },
            { name: "hiddenSeries / defaultHiddenSeries / onHiddenSeriesChange", type: "string[]", description: tr("숨긴 계열(제어·비제어).", "Hidden series (controlled or not).") },
            { name: "tooltip / crosshair", type: "boolean", default: "true", description: tr("툴팁과 십자선.", "The tooltip and crosshair.") },
            { name: "syncId", type: "string", description: tr("같은 값의 차트끼리 십자선을 맞춥니다.", "Charts sharing it move their crosshairs together.") },
            { name: "thresholds", type: "{ value, label?, tone?, fill? }[]", description: tr("기준선·임계선. fill로 위·아래를 옅게.", "Reference and limit lines; fill tints above or below.") },
            { name: "annotations", type: "{ start, end?, label, tone? }[]", description: tr("x 축의 구간(배포·인시던트). end가 없으면 선.", "Spans on the x axis (deploys, incidents); a line without end.") },
            { name: "onRangeSelect", type: "({ start, end }) => void", description: tr("끌거나 Shift+화살표·Enter로 고른 범위(시간 축은 epoch ms).", "The range picked by dragging or Shift+arrows then Enter (epoch ms on a time axis).") },
            { name: "loading / emptyLabel", type: "boolean / ReactNode", description: tr("불러오는 중 덮개, 빈 데이터 글자.", "The loading note and the empty text.") },
            { name: "table", type: "boolean", default: "true", description: tr("\"표로 보기\" 버튼.", "The \"Show as table\" button.") },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: tr("horizontal은 범주를 세로로(가로 막대).", "horizontal puts categories down the side (horizontal bars).") },
            { name: "stacked", type: "boolean", default: "false", description: tr("값을 쌓아 값 축을 합으로.", "Piles values up; the value axis covers the sums.") },
            { name: "locale", type: "string", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("숫자와 날짜의 locale.", "Locale of numbers and dates.") },
            { name: "onActiveChange / renderTooltip", type: "(active) => … ", description: tr("십자선이 움직일 때, 툴팁 내용 바꾸기.", "As the crosshair moves; your own tooltip body.") },
            { name: "children", type: "ReactNode | (chart) => ReactNode", description: tr("표식. useChart()로 척도를 읽습니다.", "The marks; read the scales with useChart().") },
          ]}
        />
        <PropsTable
          title="TimeSeriesChart"
          rows={[
            { name: "x", type: "string | ChartXAxis", default: '"time"', description: tr("시간 필드.", "The time field.") },
            { name: "variant", type: '"line" | "area" | "stacked"', default: '"line"', description: tr("선, 옅은 영역, 누적 영역.", "Lines, washed areas or stacked areas.") },
            { name: "curve", type: '"linear" | "monotone" | "step"', default: '"linear"', description: tr("점을 잇는 방식(monotone은 넘치지 않는 곡선).", "How points join (monotone never overshoots).") },
            { name: "points", type: 'boolean | "auto"', default: '"auto"', description: tr("점마다 동그라미(auto: 구별될 만큼 적을 때).", "A dot per point (auto: when few enough to tell apart).") },
            { name: "onRangeSelect", type: "({ start: Date, end: Date }) => void", description: tr("끌어서 고른 시간 범위.", "The dragged time range.") },
          ]}
        />
        <PropsTable
          title="BarChart"
          rows={[
            { name: "x", type: "string | ChartXAxis", required: true, description: tr("범주 필드(band), 또는 { key, type: \"time\" }.", "The category field (band), or { key, type: \"time\" }.") },
            { name: "stacked", type: "boolean", default: "false", description: tr("누적(기본은 묶음).", "Stacked (grouped by default).") },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: tr("가로 막대.", "Horizontal bars.") },
            { name: "interval", type: "number", default: tr("데이터의 가장 작은 간격", "the data's smallest gap"), description: tr("시간 축에서 막대 하나의 길이(ms).", "On a time axis, each bar's length in ms.") },
            { name: "maxBarSize", type: "number", default: "24", description: tr("막대의 최대 두께(px).", "The thickest a bar gets (px).") },
          ]}
        />
        <PropsTable
          title="DonutChart"
          rows={[
            { name: "data", type: "{ key, label, value, color? }[]", required: true, description: tr("전체의 부분(위에서 시계 방향).", "Parts of the whole (clockwise from the top).") },
            { name: "variant", type: '"donut" | "pie"', default: '"donut"', description: tr("고리 또는 원판.", "A ring or a disc.") },
            { name: "size", type: "number", default: "200", description: tr("높이(고리 지름).", "Height (the ring's diameter).") },
            { name: "total / totalLabel", type: "ReactNode | false", default: tr("합계", "the sum"), description: tr("가운데 글자.", "The middle text.") },
          ]}
        />
        <PropsTable
          title={tr("도우미", "Helpers")}
          note={tr("순수 함수라 서버에서도 부를 수 있습니다.", "Pure functions, safe on the server.")}
          rows={[
            { name: "timeTicks(start, end, options)", type: "TimeTick[]", description: tr("달력 경계 눈금과 locale 이름표(분·시·일·월·년).", "Ticks on calendar boundaries with locale labels (minute, hour, day, month, year).") },
            { name: "scaleTime / scaleLinear / scaleBand", type: "Scale", description: tr("값 → 픽셀 척도.", "Value → pixel scales.") },
            { name: "timeInterval / floorTime / addTime / formatTimestamp", type: "…", description: tr("간격 고르기, 경계로 내리기, 달력 단위로 더하기, 툴팁용 시각.", "Pick an interval, floor to a boundary, add calendar steps, a tooltip time.") },
            { name: "formatUnit(value, unit, options)", type: "string", description: tr("단위가 붙은 값(크기에 맞는 단위).", "A value with its unit (in the size that suits it).") },
            { name: "unitTicks(min, max, unit, count)", type: "UnitTicks", description: tr("한 단위로 맞춘 둥근 축 눈금.", "Round axis ticks in one unit.") },
            { name: "linePath / barPath / arcPath, ChartPath", type: "string / component", description: tr("표식 경로와, 데이터가 바뀔 때 모양을 옮기는 경로.", "Mark paths, and a path that morphs when the data changes.") },
          ]}
        />
      </Props>
    </>
  );
}
