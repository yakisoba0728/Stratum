import { useState } from "react";
import { Button, Field, formatTimeRange, resolveTimeRange, TimeRangePicker, type TimeRange } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const EXPORT = tr("내보낼 기간", "Export period");

const controls = {
  start: ctl.select(tr("처음 범위", "Initial range"), [
    { value: "now-1h|now", label: tr("지난 1시간", "Last 1 hour") },
    { value: "now/d|now/d", label: tr("오늘", "Today") },
    { value: "now-7d|now", label: tr("지난 7일", "Last 7 days") },
    { value: "2026-12-14T09:00:00|2026-12-14T18:00:00", label: tr("절대 범위", "Absolute range") },
  ], "now-1h|now"),
  timeZone: ctl.radio("timeZone", ["local", "UTC"], "local"),
  timeZoneSwitch: ctl.bool("timeZoneSwitch", false),
  maxNow: ctl.bool(tr("max = now (미래 제외)", "max = now (no future)"), false),
  navigation: ctl.bool("navigation", true),
  size: ctl.radio("size", ["md", "sm"], "md"),
  locale: ctl.select("locale", ["ko-KR", "en-US", "en-GB", "ja-JP"], tr("ko-KR", "en-US")),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

function DashboardExample() {
  const [range, setRange] = useState<TimeRange>({ from: "now-6h", to: "now" });
  const [recent, setRecent] = useState<TimeRange[]>([]);
  const r = resolveTimeRange(range);
  return (
    <div className="grid w-full gap-3">
      <TimeRangePicker value={range} onValueChange={setRange} recentRanges={recent} onRecentRangesChange={setRecent} addon={<Button size="sm" variant="secondary">{tr("새로 고침", "Refresh")}</Button>} />
      <p className="m-0 font-mono text-xs text-text-hint">
        {range.from} → {range.to}
        {r && <><br />{r.from.toISOString()} → {r.to.toISOString()}</>}
      </p>
    </div>
  );
}

function ChartExample() {
  const [range, setRange] = useState<TimeRange>({ from: "now-24h", to: "now" });
  return (
    <div className="grid w-full gap-3">
      <TimeRangePicker value={range} onValueChange={setRange} max="now" />
      <div>
        <Button size="sm" variant="secondary" onClick={() => {
          const end = new Date();
          end.setMinutes(0, 0, 0);
          // What a chart's onRangeSelect hands over after a drag: absolute ISO moments.
          setRange({ from: new Date(end.getTime() - 2 * 36e5).toISOString(), to: end.toISOString() });
        }}>{tr("차트에서 두 시간 끌어 고르기", "Drag two hours on the chart")}</Button>
      </div>
    </div>
  );
}

export default function TimeRangePickerPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("대시보드의 조회 기간. 상대 범위(now-1h, now/d)와 절대 범위를 함께 다룹니다.", "A dashboard's time range: relative (now-1h, now/d) and absolute ranges alike.")}
        render={(v) => {
          const [from, to] = v.start.split("|") as [string, string];
          return (
            <Dir rtl={v.rtl}>
              <TimeRangePicker
                key={`${v.start}-${v.locale}`}
                defaultValue={{ from, to }}
                defaultTimeZone={v.timeZone as "local" | "UTC"}
                timeZoneSwitch={v.timeZoneSwitch}
                max={v.maxNow ? "now" : undefined}
                navigation={v.navigation}
                size={v.size}
                locale={v.locale}
                disabled={v.disabled}
              />
            </Dir>
          );
        }}
        code={(v) => {
          const [from, to] = v.start.split("|") as [string, string];
          return snippet(["TimeRangePicker"], dirCode(v.rtl, jsx("TimeRangePicker", {
            defaultValue: raw(`{ from: "${from}", to: "${to}" }`),
            timeZone: unless(v.timeZone, "local"),
            timeZoneSwitch: v.timeZoneSwitch,
            max: v.maxNow ? "now" : undefined,
            navigation: v.navigation ? undefined : raw("false"),
            size: unless(v.size, "md"),
            locale: unless(v.locale, "ko-KR"),
            disabled: v.disabled,
          })));
        }}
      />

      <Examples>
        <Example
          title={tr("대시보드와 최근 범위", "Dashboard with recent ranges")}
          description={tr("직접 지정해 적용한 범위가 최근 목록에 오릅니다. 저장은 앱 몫이라 onRecentRangesChange로 받아 돌려줍니다. addon 자리에는 새로 고침 메뉴 등을 둡니다.", "Ranges applied from the fields join the recent list. Keeping them is the app's: take onRecentRangesChange and pass them back. The addon slot holds a refresh menu or the like.")}
          stage="start"
          code={`const [range, setRange] = useState<TimeRange>({ from: "now-6h", to: "now" });
const [recent, setRecent] = useState<TimeRange[]>(() => load("recent"));

<TimeRangePicker
  value={range}
  onValueChange={setRange}
  recentRanges={recent}
  onRecentRangesChange={(r) => { setRecent(r); save("recent", r); }}
  addon={<RefreshMenu />}
/>

resolveTimeRange(range); // { from: Date, to: Date }`}
        >
          <DashboardExample />
        </Example>

        <Example
          title={tr("차트에서 끌어 고른 범위", "A range dragged on a chart")}
          description={tr("차트의 onRangeSelect가 주는 절대 ISO 범위를 그대로 value로 받습니다. max=\"now\"면 미래로는 가지 않습니다.", "Takes the absolute ISO range a chart's onRangeSelect reports as the value. With max=\"now\" it never moves into the future.")}
          stage="start"
          code={`<TimeSeriesChart onRangeSelect={setRange} … />
<TimeRangePicker value={range} onValueChange={setRange} max="now" />`}
        >
          <ChartExample />
        </Example>

        <Example
          title={tr("폼", "In a form")}
          description={tr("name 하나로 두 끝을 차례로 제출합니다(getAll(name) → [from, to]). fromName·toName으로 따로 이름을 줘도 됩니다.", "One name submits both ends in order (getAll(name) → [from, to]). Or give fromName and toName.")}
          stage="start"
          code={`<Field label="${EXPORT}">
  <TimeRangePicker name="range" defaultValue={{ from: "now-24h", to: "now" }} />
</Field>`}
        >
          <form className="w-full max-w-md" onSubmit={(e) => e.preventDefault()}>
            <Field label={EXPORT}><TimeRangePicker name="range" defaultValue={{ from: "now-24h", to: "now" }} /></Field>
          </form>
        </Example>

        <Example
          title={tr("범위 함수", "Range functions")}
          description={tr("React 없이 서버에서도 부를 수 있습니다. to 쪽의 /d는 그날 끝으로 올림합니다.", "Callable on a server, without React. At the to end, /d rounds up to the end of the day.")}
          stage="start"
          code={`import { formatTimeRange, resolveTimeRange, shiftTimeRange, zoomTimeRange } from "@yakihyuk0728/stratum-ui";

resolveTimeRange({ from: "now/d", to: "now/d" }); // ${tr("오늘 00:00 ~ 23:59:59.999", "today 00:00 to 23:59:59.999")}
formatTimeRange({ from: "now-15m", to: "now" }, { locale: "en-US" }); // "Last 15 minutes"
formatTimeRange({ from: "now-1d/d", to: "now-1d/d" }); // "어제"
shiftTimeRange({ from: "now-1h", to: "now" }, -1); // ${tr("그 전 한 시간(절대)", "the hour before (absolute)")}
zoomTimeRange({ from: "now-1h", to: "now" }); // { from: "now-2h", to: "now" }`}
        >
          <ul className="grid gap-1 font-mono text-sm">
            {([["now-15m", "now"], ["now-1d/d", "now-1d/d"], ["now/w", "now"], ["now-2d", "now-1d"]] as const).map(([from, to]) => (
              <li key={from}>{from} → {to}: "{formatTimeRange({ from, to }, { locale: tr("ko-KR", "en-US") })}"</li>
            ))}
          </ul>
        </Example>
      </Examples>

      <Props description={tr("범위는 { from, to }. 각 끝은 상대 표현(now-1h, now/d, now-1d/d)이나 절대 ISO 시각입니다.", "A range is { from, to }. Each end is a relative expression (now-1h, now/d, now-1d/d) or an absolute ISO moment.")}>
        <PropsTable
          title="TimeRangePicker"
          note={tr("네이티브 속성은 바깥 그룹 <div>로 갑니다. Field 안에서는 그 이름이 트리거를 범위와 함께 읽힙니다.", "Native attributes go to the outer group <div>. Inside a Field its label names the trigger along with the range.")}
          rows={[
            { name: "value / defaultValue", type: "TimeRange", default: '{ from: "now-1h", to: "now" }', description: tr("지금 범위.", "The current range.") },
            { name: "onValueChange", type: "(value: TimeRange) => void", description: tr("패널에서 고르거나 ◀ ▶·넓히기를 누를 때(뒤의 둘은 절대 시각).", "Called on a choice in the panel, or on ◀ ▶ and zoom out (those give absolute moments).") },
            { name: "presets", type: "(TimeRange | { label?, range })[]", default: tr("지난 5분–30일, 오늘, 어제, 이번 주", "last 5 minutes to 30 days, today, yesterday, this week"), description: tr("빠른 선택 목록.", "The quick list.") },
            { name: "min / max", type: "string", description: tr("허용 범위(\"now-90d\", \"now\", ISO). 밖이면 오류, 프리셋은 비활성.", "Allowed bounds (\"now-90d\", \"now\", ISO). Outside is an error; presets turn disabled.") },
            { name: "timeZone / defaultTimeZone / onTimeZoneChange", type: '"local" | "UTC"', default: '"local"', description: tr("시간대 없는 시각, 올림, 라벨의 시간대.", "The zone for zone-less moments, rounding and labels.") },
            { name: "timeZoneSwitch", type: "boolean", default: "false", description: tr("패널 아래에 로컬·UTC 전환.", "A local/UTC switch at the panel's foot.") },
            { name: "recentRanges / defaultRecentRanges / onRecentRangesChange", type: "TimeRange[]", description: tr("직접 지정해 적용한 범위들(앱이 저장).", "Ranges applied from the fields (the app keeps them).") },
            { name: "recentLimit", type: "number", default: "4", description: tr("기억할 개수.", "How many to keep.") },
            { name: "name / fromName / toName / form", type: "string", description: tr("폼 제출: name 하나에 두 값, 또는 끝마다 이름.", "Form submission: both ends under one name, or a name for each.") },
            { name: "navigation", type: "boolean", default: "true", description: tr("◀ ▶와 넓히기 버튼.", "The ◀ ▶ and zoom-out buttons.") },
            { name: "addon", type: "ReactNode", description: tr("막대 뒤 자리(자동 새로 고침 메뉴 등).", "A slot after the bar (an auto-refresh menu…).") },
            { name: "locale / weekStartsOn", type: "string / number", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("날짜 형식, 문구, now/w의 주 시작.", "Date format, words, and the week start for now/w.") },
            { name: "now", type: "() => Date", description: tr("지금(시험·고정 시각용).", "What now is (for tests or a fixed clock).") },
            { name: "size / disabled", type: '"md" | "sm" / boolean', description: tr("막대 높이, 비활성.", "Bar height; disabled.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: tr("패널 열림 제어.", "Controls whether the panel is open.") },
          ]}
        />
        <PropsTable
          title={tr("함수", "Functions")}
          note={tr("모두 순수 함수라 서버에서도 부를 수 있습니다. 옵션은 { timeZone, weekStartsOn }.", "All pure: safe on a server. Options are { timeZone, weekStartsOn }.")}
          rows={[
            { name: "resolveTimeRange", type: "(range, now?, options?) => { from: Date; to: Date } | null", description: tr("두 끝을 Date로. to 쪽 올림은 단위의 끝.", "Both ends as Dates; rounding at the to end goes to the unit's end.") },
            { name: "formatTimeRange", type: "(range, { locale?, timeZone?, words? }) => string", description: tr("\"지난 1시간\", \"오늘\", 절대는 locale 날짜 형식.", "\"Last 1 hour\", \"Today\", absolute ranges in the locale's date format.") },
            { name: "shiftTimeRange", type: "(range, -1 | 1, now?, options?) => TimeRange | null", description: tr("범위 길이만큼 앞뒤로(절대 시각).", "Moved by its own length (absolute moments).") },
            { name: "zoomTimeRange", type: "(range, factor?, now?, options?) => TimeRange | null", description: tr("가운데를 두고 factor배(기본 2).", "factor times as long around its middle (default 2).") },
            { name: "parseRelative", type: "(expr, now, roundUp?, options?) => Date | null", description: tr("now-15m, now/d 같은 표현 하나.", "One expression like now-15m or now/d.") },
            { name: "defaultTimeRangePresets", type: "TimeRange[]", description: tr("기본 빠른 선택.", "The default quick list.") },
          ]}
        />
      </Props>
    </>
  );
}
