import { useState } from "react";
import { Gantt, expandRecurrence, type GanttItem } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

// Fixed times (UTC) so the page draws the same on every visit: the week of Monday 14 December 2026.
const H = 36e5, D = 864e5;
const MON = Date.UTC(2026, 11, 14);
const NOW = MON + 15 * H;
const WEEK = { start: MON - 7 * D, end: MON + 14 * D };

const rows = [
  { key: "db", label: "db-primary", description: "PostgreSQL 16" },
  { key: "replica", label: "db-replica" },
  { key: "api", label: "api-gateway" },
  { key: "web", label: tr("웹 프론트", "Web frontend") },
  { key: "batch", label: tr("배치 작업", "Batch jobs") },
];
const items: GanttItem[] = [
  ...expandRecurrence({ id: "db-maint", start: Date.UTC(2026, 10, 1, 2), duration: 2 * H, utc: true, item: { row: "db", label: tr("정기 점검", "Routine maintenance"), kind: "maintenance" as const } }, WEEK),
  ...expandRecurrence({ id: "backup", start: Date.UTC(2026, 10, 1, 3), duration: 40 * 6e4, every: "day", utc: true, item: { row: "replica", label: tr("백업", "Backup"), tone: "neutral" as const } }, WEEK),
  ...expandRecurrence({ id: "etl", start: Date.UTC(2026, 10, 2, 1), duration: 4 * H, weekdays: [1, 2, 3, 4, 5], utc: true, item: { row: "batch", label: tr("정산 집계", "Settlement"), tone: "success" as const } }, WEEK),
  { id: "deploy", row: "api", start: MON + 10 * H, end: MON + D + 14 * H, label: tr("v2.4 배포", "Deploy v2.4"), progress: 0.6 },
  { id: "load", row: "api", start: MON + 20 * H, end: MON + 2 * D + 6 * H, label: tr("부하 시험", "Load test"), tone: "neutral" },
  { id: "launch", row: "web", start: MON + 3 * D + 10 * H, label: tr("기획전 공개", "Sale goes live") },
  { id: "freeze", row: "web", start: MON + 4 * D + 18 * H, end: MON + 6 * D + 23 * H, label: tr("배포 동결", "Deploy freeze"), tone: "danger" },
];
const windows = [{ start: MON + 2 * D + 1 * H, end: MON + 2 * D + 3 * H, label: tr("네트워크 점검", "Network maintenance") }];
const LABEL = tr("주간 점검 일정", "Weekly maintenance schedule");

const controls = {
  view: ctl.radio("view", ["week", "day"], "week"),
  windows: ctl.bool("windows", true, { description: tr("모든 행을 덮는 점검 시간.", "A maintenance window across every row.") }),
  now: ctl.bool("now", true, { description: tr("지금 선. 서버 렌더에서는 now를 주세요.", "The now line. Give now when rendering on the server.") }),
  toolbar: ctl.bool("toolbar", true),
  rtl: rtlControl,
};

function PickExample() {
  const [picked, setPicked] = useState<GanttItem | null>(null);
  const [range, setRange] = useState({ start: new Date(MON - D), end: new Date(MON + 6 * D) });
  return (
    <div className="grid w-full min-w-0 gap-3">
      <Gantt label={LABEL} rows={rows.slice(2, 4)} items={items} range={range} onRangeChange={setRange} now={NOW} utc onItemClick={setPicked} />
      <p className="text-sm text-text-hint" aria-live="polite">{picked ? picked.label : tr("일정을 눌러 보세요.", "Click an item.")}</p>
    </div>
  );
}

export default function GanttPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        title={LABEL}
        description={tr(
          "서비스·호스트·작업을 행으로, 일정을 시간 축 위 막대로. 점검은 빗금과 렌치, \"점검\"이라는 말로 보입니다(색만으로 구분하지 않음). 화살표 키로 막대 사이를 옮기고, PageUp/PageDown으로 앞뒤 기간, +/−로 확대·축소합니다. 배경을 끌거나 Ctrl+휠로도 움직입니다. 시간 축은 차트와 같은 척도입니다.",
          "Services, hosts or jobs as rows, what happens when as bars on a time axis. Maintenance shows as hatching with a wrench and the word \"maintenance\" (never colour alone). Arrow keys move between bars, Page Up and Page Down to the previous and next period, + and − zoom. Dragging the background or Ctrl+wheel moves it too. The time axis is the charts' own scale.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full min-w-0">
              <Gantt key={v.view} label={LABEL} view={v.view} date={MON} rows={rows} items={items} windows={v.windows ? windows : undefined} now={v.now ? NOW : null} toolbar={v.toolbar} utc />
            </div>
          </Dir>
        )}
        code={(v) => dirCode(v.rtl, snippet(["Gantt", "expandRecurrence"], `const items = [
  // ${tr("매주 일요일 02:00–04:00", "Every Sunday 02:00–04:00")}
  ...expandRecurrence(
    { id: "db-maint", start: "2026-11-01T02:00:00Z", duration: 2 * 3600e3, utc: true,
      item: { row: "db", label: "${tr("정기 점검", "Routine maintenance")}", kind: "maintenance" } },
    range,
  ),
  { id: "deploy", row: "api", start: "2026-12-14T10:00:00Z", end: "2026-12-15T14:00:00Z", label: "${tr("v2.4 배포", "Deploy v2.4")}", progress: 0.6 },
  { id: "launch", row: "web", start: "2026-12-17T10:00:00Z", label: "${tr("기획전 공개", "Sale goes live")}" },
];

${jsx("Gantt", {
  label: LABEL,
  view: unless(v.view, "week"),
  rows: raw("rows"),
  items: raw("items"),
  windows: v.windows ? raw(`[{ start: "2026-12-16T01:00:00Z", end: "2026-12-16T03:00:00Z", label: "${tr("네트워크 점검", "Network maintenance")}" }]`) : undefined,
  now: v.now ? raw("now") : raw("null"),
  toolbar: v.toolbar ? undefined : raw("false"),
  utc: true,
})}`))}
      />

      <Examples>
        <Example
          title={tr("기간 제어와 누르기", "Controlling the span, clicking items")}
          description={tr("range와 onRangeChange로 기간을 제어합니다(앞뒤 버튼·오늘·확대·끌기 모두 같은 콜백). onItemClick은 누르기와 Enter·Space에서 불립니다.", "Control the span with range and onRangeChange (previous/next, today, zoom and dragging all go through it). onItemClick fires on click and on Enter or Space.")}
          stage="fill"
          code={`const [range, setRange] = useState({ start: weekStart, end: weekEnd });

<Gantt label="${LABEL}" rows={rows} items={items} range={range} onRangeChange={setRange} onItemClick={(item) => open(item.id)} />`}
        >
          <PickExample />
        </Example>

        <Example
          title={tr("반복 일정 펼치기", "Expanding recurring items")}
          description={tr("expandRecurrence는 \"매주 일요일 02:00\", \"평일 09:00\", \"격주 수요일\" 같은 규칙을 기간 안의 항목으로 펼칩니다. 날짜는 달력 날짜로 세서 일광 절약 시간에도 같은 시각에 놓입니다.", "expandRecurrence spreads a rule (\"every Sunday 02:00\", \"weekdays at 09:00\", \"every other Wednesday\") into the items inside a span. Days are calendar days, so a slot keeps its time across a daylight-saving change.")}
          code={`expandRecurrence({
  id: "standup",
  start: "2026-12-14T09:00:00",   // ${tr("첫 회", "the first one")}
  duration: 15 * 60e3,
  every: "week",                   // "day" | "week" | { days: n } | { weeks: n }
  weekdays: [1, 2, 3, 4, 5],       // ${tr("월–금", "Mon–Fri")}
  until: "2027-03-31",
  item: { row: "team", label: "${tr("스탠드업", "Stand-up")}", tone: "neutral" },
}, range);`}
        >
          <ul className="grid gap-1 font-mono text-sm">
            {expandRecurrence({ id: "s", start: MON + 9 * H, duration: 15 * 6e4, weekdays: [1, 2, 3, 4, 5], utc: true, item: {} }, { start: MON - D, end: MON + 6 * D }).map((o) => (
              <li key={o.id}>{new Date(o.start).toISOString().slice(0, 16).replace("T", " ")} – {new Date(o.end).toISOString().slice(11, 16)}</li>
            ))}
          </ul>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Gantt"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 일정 영역은 role=\"group\"(aria-roledescription \"일정표\"), 행마다 이름 있는 group, 막대는 버튼이고 탭 정지점은 하나입니다.", "Native attributes go to the outer <div>. The schedule is role=\"group\" (aria-roledescription \"schedule\"), each row a named group, each bar a button, with one tab stop.")}
          rows={[
            { name: "rows", type: "(string | { key, label, description? })[]", required: true, description: tr("행(서비스·호스트·작업).", "Rows (services, hosts, jobs).") },
            { name: "items", type: "GanttItem[]", required: true, description: tr("{ id, row, start, end?, label, tone?, kind?, progress?, description? }. end가 없으면 이정표.", "{ id, row, start, end?, label, tone?, kind?, progress?, description? }; without end it's a milestone.") },
            { name: "windows", type: "{ start, end, label, rows? }[]", description: tr("빗금 점검 시간(rows로 일부 행만).", "Hatched maintenance windows (rows limits them to some).") },
            { name: "view", type: '"day" | "week"', default: '"week"', description: tr("기본 기간과 앞뒤 버튼의 단위.", "The default span and the previous/next step.") },
            { name: "date", type: "Date | number | string", default: tr("now, 없으면 지금", "now, else the current time"), description: tr("기본 기간이 들어갈 날.", "A day inside the default span.") },
            { name: "range / defaultRange / onRangeChange", type: "{ start, end }", description: tr("보이는 기간(제어·비제어). 콜백은 Date로.", "The span shown (controlled or not); the callback gets Dates.") },
            { name: "now", type: "Date | number | string | null", description: tr("지금 선. 서버 렌더에서는 주세요. 빼면 브라우저가 그리고 1분마다 옮깁니다. null은 없음.", "The now line. Give it when rendering on the server; left out, the browser draws it and moves it each minute. null for none.") },
            { name: "weekStartsOn", type: "0–6", default: tr("locale(ko-KR·en-US는 일요일)", "the locale's (Sunday for ko-KR and en-US)"), description: tr("주의 첫날.", "The first day of the week.") },
            { name: "minSpan / maxSpan", type: "number", default: tr("1시간 / 92일", "1 hour / 92 days"), description: tr("확대·축소의 한계(ms).", "How far zoom goes (ms).") },
            { name: "toolbar", type: "boolean", default: "true", description: tr("이전·오늘·다음, 확대·축소 버튼.", "Previous, today, next and zoom buttons.") },
            { name: "label / description", type: "string", description: tr("일정표의 이름과 설명.", "The schedule's name and description.") },
            { name: "rowHeader", type: "ReactNode", default: tr('"대상"', '"Resource"'), description: tr("행 이름 위 글자.", "The text over the row names.") },
            { name: "laneHeight / minTimelineWidth / maxHeight", type: "number", default: "32 / 560 / —", description: tr("한 줄 높이, 시간 축 최소 너비(넘치면 가로 스크롤, 행 이름 고정), 세로 스크롤 높이(머리글 고정).", "Lane height; the narrowest the timeline gets (then it scrolls sideways, row names stay); the height it scrolls past (the header stays).") },
            { name: "utc / hour12 / locale", type: "boolean / boolean / string", description: tr("시각을 읽는 방식.", "How times are read and written.") },
            { name: "onItemClick / onActiveItemChange", type: "(item) => void", description: tr("막대를 누를 때, 활성 막대가 바뀔 때.", "When a bar is clicked; when the active bar changes.") },
            { name: "renderTooltip", type: "(item) => ReactNode", description: tr("툴팁 내용 바꾸기.", "Your own tooltip body.") },
          ]}
        />
        <PropsTable
          title="expandRecurrence(rule, range)"
          note={tr("시간 도우미 weekStartOf·startOfWeek·calendarRange·timeTicks는 차트와 함께 씁니다.", "The time helpers weekStartOf, startOfWeek, calendarRange and timeTicks are shared with the charts.")}
          rows={[
            { name: "id", type: "string", required: true, description: tr("항목 id는 `${id}@${ISO 시각}`.", "Item ids are `${id}@${ISO time}`.") },
            { name: "start", type: "Date | number | string", required: true, description: tr("첫 회. 그 시각이 매회의 시각.", "The first occurrence; its time of day is every one's.") },
            { name: "duration", type: "number", required: true, description: tr("한 회의 길이(ms).", "How long each lasts (ms).") },
            { name: "every", type: '"day" | "week" | { days } | { weeks }', default: '"week"', description: tr("간격.", "How often.") },
            { name: "weekdays", type: "number[]", description: tr("주 단위일 때 요일(0 = 일요일).", "With weekly rules, the weekdays (0 = Sunday).") },
            { name: "until / count", type: "Date | number | string / number", description: tr("끝나는 때, 최대 횟수.", "When it ends; at most this many.") },
            { name: "utc", type: "boolean", description: tr("날짜와 시각을 UTC로.", "Read days and times in UTC.") },
            { name: "item", type: "object", required: true, description: tr("매회에 복사할 필드(row, label, kind…).", "Fields copied onto each (row, label, kind…).") },
          ]}
        />
      </Props>
    </>
  );
}
