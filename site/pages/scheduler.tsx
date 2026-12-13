import { useState, type CSSProperties } from "react";
import { Badge, Scheduler, type SchedulerEvent, type SchedulerView } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

/** A day this week, `n` days from today ("YYYY-MM-DD", local): the demos stay current. */
const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const sample = (): SchedulerEvent[] => [
  { id: "standup", title: tr("스탠드업", "Stand-up"), start: `${day(0)}T09:00`, end: `${day(0)}T09:30`, tone: "success" },
  { id: "review", title: tr("디자인 리뷰", "Design review"), start: `${day(0)}T09:15`, end: `${day(0)}T10:30` },
  { id: "client", title: tr("고객사 미팅", "Client meeting"), start: `${day(0)}T15:00`, end: `${day(0)}T16:00`, tone: "warning" },
  { id: "invoice", title: tr("청구서 발행", "Send invoices"), start: day(1), tone: "danger" },
  { id: "trip", title: tr("부산 출장", "Trip to Busan"), start: day(2), end: day(4), tone: "warning" },
  { id: "onboard", title: tr("신규 입사자 온보딩", "New hire onboarding"), start: `${day(1)}T10:00`, end: `${day(1)}T12:00` },
  { id: "deploy", title: tr("야간 배포", "Night deploy"), start: `${day(2)}T23:00`, end: `${day(3)}T01:30`, tone: "danger" },
  { id: "backup", title: tr("파일 백업 점검", "Backup check"), start: `${day(-1)}T16:00`, end: `${day(-1)}T17:00`, tone: "neutral" },
  { id: "retro", title: tr("회고", "Retro"), start: `${day(6)}T15:00`, end: `${day(6)}T16:30`, tone: "success" },
];

const controls = {
  view: ctl.radio("view", ["month", "week", "day", "list"], "month"),
  editable: ctl.bool(tr("끌어 옮기기 (onEventChange)", "Drag to move (onEventChange)"), true),
  maxEvents: ctl.number("maxEvents", 3, { min: 1, max: 6 }),
  slotMinutes: ctl.radio("slotMinutes", ["15", "30", "60"], "30"),
  locale: ctl.select("locale", ["ko-KR", "en-US", "en-GB", "ja-JP", "ar-EG"], tr("ko-KR", "en-US")),
  rtl: rtlControl,
};

function Live({ view, editable, maxEvents, slotMinutes, locale }: { view: SchedulerView; editable: boolean; maxEvents: number; slotMinutes: number; locale: string }) {
  const [events, setEvents] = useState(sample);
  const [said, setSaid] = useState("");
  return (
    <div className="grid w-full gap-2">
      <Scheduler
        key={locale}
        events={events}
        defaultView={view}
        maxEvents={maxEvents}
        slotMinutes={slotMinutes}
        locale={locale}
        style={{ "--scheduler-height": "480px" } as CSSProperties}
        onSelect={(r) => {
          setEvents((all) => [...all, { id: crypto.randomUUID(), title: tr("새 일정", "New event"), ...r }]);
          setSaid(`onSelect ${r.start} → ${r.end}`);
        }}
        onEventOpen={(e) => setSaid(`onEventOpen ${e.title}`)}
        onEventChange={editable ? (next) => {
          setEvents((all) => all.map((e) => (e.id === next.id ? next : e)));
          setSaid(`onEventChange ${next.title}: ${next.start} → ${next.end}`);
        } : undefined}
      />
      <p className="m-0 min-h-5 font-mono text-xs text-text-hint">{said}</p>
    </div>
  );
}

function TeamExample() {
  type Shift = SchedulerEvent & { person: string };
  const [shifts, setShifts] = useState<Shift[]>(() => [
    { id: "s1", title: tr("고객 지원", "Support"), person: tr("지민", "Jimin"), start: `${day(0)}T08:00`, end: `${day(0)}T12:00`, tone: "accent" },
    { id: "s2", title: tr("고객 지원", "Support"), person: tr("서연", "Seoyeon"), start: `${day(0)}T12:00`, end: `${day(0)}T18:00`, tone: "accent" },
    { id: "s3", title: tr("결제 모니터링", "Payments on call"), person: tr("도윤", "Doyun"), start: `${day(0)}T09:00`, end: `${day(0)}T13:00`, tone: "warning" },
  ]);
  return (
    <Scheduler
      aria-label={tr("교대 근무표", "Shift rota")}
      events={shifts}
      defaultView="day"
      views={["day", "week"]}
      minHour={7}
      maxHour={20}
      scrollTime="07:00"
      style={{ "--scheduler-height": "420px" } as CSSProperties}
      renderEvent={(s, { time }) => (
        <>
          <span className="scheduler-event-title">{s.title}</span>
          <span className="scheduler-event-time">{(s as Shift).person} · {time}</span>
        </>
      )}
      onEventChange={(next) => setShifts((all) => all.map((s) => (s.id === next.id ? next : s)))}
    />
  );
}

export default function SchedulerPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "일정표. 빈 칸을 클릭하거나 끌면 onSelect로 범위를 받고(만드는 화면은 앱 몫), 일정은 끌어 옮기거나 아래 끝을 끌어 늘입니다(15분 단위). 격자는 화살표로 다니고, Tab으로 그날 일정에, Alt+화살표로 옮깁니다.",
          "A calendar of events. Click or drag over empty cells and onSelect gets the range (making the event is the app's); drag events to move them, or their bottom edge to stretch them (15-minute steps). Arrow keys move around the grid, Tab reaches the day's events, Alt+arrows move one.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Live key={`${v.view}-${v.slotMinutes}`} view={v.view as SchedulerView} editable={v.editable} maxEvents={v.maxEvents} slotMinutes={Number(v.slotMinutes)} locale={v.locale} />
          </Dir>
        )}
        code={(v) => snippet(["Scheduler"], dirCode(v.rtl, jsx("Scheduler", {
          events: raw("events"),
          defaultView: unless(v.view, "month"),
          maxEvents: v.maxEvents === 3 ? undefined : raw(String(v.maxEvents)),
          slotMinutes: v.slotMinutes === "30" ? undefined : raw(v.slotMinutes),
          locale: unless(v.locale, "ko-KR"),
          onSelect: raw("(range) => openCreateDialog(range)"),
          onEventOpen: raw("(event) => openEvent(event)"),
          onEventChange: v.editable ? raw("(next) => save(next)") : undefined,
        })))}
      />

      <Examples>
        <Example
          title={tr("일정 데이터", "Event data")}
          description={tr(
            "시간 있는 일정은 \"YYYY-MM-DDTHH:mm\"(끝은 포함하지 않음), 하루 종일은 날짜만(끝 날 포함). 톤은 Badge와 같습니다. 앱의 필드를 더 붙여도 콜백이 그대로 돌려줍니다.",
            "Timed events are \"YYYY-MM-DDTHH:mm\" (the end not included), all-day ones days alone (the last day included). Tones are Badge's. Fields of your own ride along: callbacks hand them back.",
          )}
          stage="start"
          code={`const events: SchedulerEvent[] = [
  { id: "standup", title: "${tr("스탠드업", "Stand-up")}", start: "2026-12-14T09:00", end: "2026-12-14T09:30", tone: "success" },
  { id: "trip", title: "${tr("부산 출장", "Trip to Busan")}", start: "2026-12-16", end: "2026-12-18", tone: "warning" },
  { id: "pay", title: "${tr("급여 지급", "Payroll")}", start: "2026-12-24", allDay: true, tone: "danger" },
];`}
        >
          <div className="flex flex-wrap gap-2">
            {(["neutral", "accent", "success", "warning", "danger"] as const).map((t) => <Badge key={t} tone={t}>{t}</Badge>)}
          </div>
        </Example>

        <Example
          title={tr("교대 근무표", "A shift rota")}
          description={tr(
            "일 보기에 7–20시만, renderEvent로 담당자를 함께 씁니다. 버튼과 색은 그대로입니다. 한 화면에 일정표가 여럿이면 aria-label로 이름을 나눕니다(일정표마다 region).",
            "A day view from 7 to 20, with renderEvent adding who is on. The button and colour stay. With more than one scheduler on a page, tell them apart with aria-label (each is a region).",
          )}
          stage="fill"
          code={`<Scheduler
  aria-label="교대 근무표"
  events={shifts}
  defaultView="day"
  minHour={7}
  maxHour={20}
  renderEvent={(s, { time }) => <>{s.title} · {s.person} · {time}</>}
  onEventChange={(next) => save(next)}
/>`}
        >
          <TeamExample />
        </Example>

        <Example
          title={tr("서버 렌더", "Server rendering")}
          description={tr(
            "서버는 사용자의 시간대를 모르므로 now(또는 date)를 주어야 기간이 그려집니다. 없으면 오늘 표시와 현재 시각 선은 브라우저에서 나타납니다.",
            "A server doesn't know the user's time zone: give now (or date) to render the period there. Without them, today's mark and the current-time line appear in the browser.",
          )}
          stage="start"
          code={`<Scheduler events={events} now={nowInUserZone} />
<Scheduler events={events} date="2026-12-14" defaultView="week" />`}
        >
          <p className="m-0 text-sm text-text-hint">{tr("코드만 보세요.", "See the code.")}</p>
        </Example>
      </Examples>

      <Props description={tr("SchedulerEvent: { id, title, start, end?, allDay?, tone?, editable? } — 앱의 필드를 더 붙여도 됩니다.", "SchedulerEvent: { id, title, start, end?, allDay?, tone?, editable? } — add fields of your own.")}>
        <PropsTable
          title="Scheduler"
          note={tr("네이티브 속성은 바깥 region <div>로 갑니다. 높이는 --scheduler-height(시간 격자), 한 시간 높이는 --scheduler-hour로 바꿉니다.", "Native attributes go to the outer region <div>. Set --scheduler-height (the time grid) and --scheduler-hour (an hour's height) to resize.")}
          rows={[
            { name: "events", type: "SchedulerEvent[]", description: tr("보여 줄 일정.", "The events to show.") },
            { name: "view / defaultView / onViewChange", type: '"month" | "week" | "day" | "list"', default: '"month"', description: tr("보기.", "The view.") },
            { name: "views", type: "SchedulerView[]", default: tr("넷 다", "all four"), description: tr("전환에 낼 보기(하나면 전환 없음).", "The views offered (one hides the switch).") },
            { name: "date / defaultDate / onDateChange", type: "string", default: tr("오늘", "today"), description: tr("기간의 기준 날(\"YYYY-MM-DD\").", "The day the period is around (\"YYYY-MM-DD\").") },
            { name: "now", type: "Date | string", description: tr("지금. 서버 렌더에서 기간을 그리려면 필요.", "What now is; needed to render a period on a server.") },
            { name: "onSelect", type: "(range: SchedulerRange) => void", description: tr("빈 칸을 클릭·끌기·Enter로 고름. { start, end, allDay }.", "Empty cells picked by click, drag or Enter: { start, end, allDay }.") },
            { name: "onEventOpen", type: "(event) => void", description: tr("일정 클릭이나 Enter.", "An event clicked, or Enter on it.") },
            { name: "onEventChange", type: "(next, previous) => void", description: tr("끌어 옮기기·늘이기, Alt+화살표. 받은 next로 events를 바꿔 돌려주세요.", "Dragged, stretched, or moved with Alt+arrows. Pass the events back with next in.") },
            { name: "editable", type: "boolean", default: tr("onEventChange가 있으면 true", "true with onEventChange"), description: tr("옮길 수 있는지. 일정의 editable: false가 이깁니다.", "Whether events move; an event's editable: false wins.") },
            { name: "slotMinutes / snapMinutes", type: "number", default: "30 / 15", description: tr("시간 칸 길이 / 끌기 단위.", "A time row's length / the drag step.") },
            { name: "minHour / maxHour / scrollTime", type: 'number / number / "HH:mm"', default: '0 / 24 / "08:00"', description: tr("시간 격자의 시간 범위와 처음 스크롤 위치.", "The hours shown and where the grid opens.") },
            { name: "maxEvents", type: "number", default: "3", description: tr("월 칸에 보이는 줄 수, 넘치면 \"+N개\".", "Lanes in a month's day before \"+N\".") },
            { name: "renderEvent", type: "(event, { view, time }) => ReactNode", description: tr("일정 안 내용.", "An event's content.") },
            { name: "toolbar / actions", type: "boolean / ReactNode", default: "true", description: tr("도구 막대와 그 끝 자리.", "The toolbar and a slot at its end.") },
            { name: "locale / weekStartsOn", type: "string / number", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("이름·시간 형식과 주 시작(Calendar와 같은 규칙).", "Names, time format and the week start (Calendar's rule).") },
          ]}
        />
        <PropsTable
          title={tr("키보드", "Keyboard")}
          rows={[
            { name: "← → ↑ ↓", type: "", description: tr("월: 날·주 / 주·일: 칸·날. 기간 밖으로 가면 기간이 따라갑니다.", "Month: by day and week / week, day: by slot and day. Leaving the period moves it.") },
            { name: "Home / End, PageUp / PageDown", type: "", description: tr("주의 처음·끝 / 이전·다음 기간(월은 Shift로 해).", "The week's first and last day / previous and next period (Shift: a year, in a month).") },
            { name: "Shift + ↑ ↓ (← →), Enter", type: "", description: tr("여러 칸을 고르고 onSelect.", "Pick several cells, then onSelect.") },
            { name: "Tab", type: "", description: tr("그 날의 일정으로, 마지막 다음은 격자 밖으로.", "On to the day's events, then out of the grid.") },
            { name: "Alt + ← → ↑ ↓, Alt + Shift", type: "", description: tr("일정 옮기기(월: 날·주, 시간: 15분·날), Shift는 끝만.", "Move an event (month: a day or week; times: 15 minutes or a day); with Shift, its end.") },
          ]}
        />
      </Props>
    </>
  );
}
