import { useState, type CSSProperties } from "react";
import { Button } from "../../src/react/button";
import { LocaleProvider } from "../../src/react/locale";
import { Scheduler, type SchedulerEvent, type SchedulerRange } from "../../src/react/scheduler";

export const title = "Scheduler";

// A fixed "now" (Monday 2026-12-14, 10:20) for the team calendar, so its days and the current-time line hold still.
const NOW = "2026-12-14T10:20";

type TeamEvent = SchedulerEvent & { owner?: string };
const TEAM: TeamEvent[] = [
  { id: "standup", title: "스탠드업", start: "2026-12-14T09:00", end: "2026-12-14T09:30", tone: "success", owner: "제품팀" },
  { id: "design", title: "디자인 리뷰", start: "2026-12-14T09:15", end: "2026-12-14T10:30", owner: "서연" },
  { id: "push", title: "푸시 알림 발송", start: "2026-12-14T13:00", end: "2026-12-14T13:15", tone: "neutral" },
  { id: "client", title: "고객사 미팅", start: "2026-12-14T15:00", end: "2026-12-14T16:00", tone: "warning" },
  { id: "code", title: "코드 리뷰", start: "2026-12-14T16:30", end: "2026-12-14T17:00" },
  { id: "settle", title: "결제 정산 마감", start: "2026-12-15", tone: "danger" },
  { id: "one", title: "지민과 1:1", start: "2026-12-15T14:00", end: "2026-12-15T14:30", tone: "neutral" },
  { id: "trip", title: "부산 출장", start: "2026-12-16", end: "2026-12-18", tone: "warning" },
  { id: "onboard", title: "신규 입사자 온보딩", start: "2026-12-17T10:00", end: "2026-12-17T12:00" },
  { id: "deploy", title: "야간 배포", start: "2026-12-17T23:00", end: "2026-12-18T01:30", tone: "danger" },
  { id: "backup", title: "파일 백업 점검", start: "2026-12-18T16:00", end: "2026-12-18T17:00", tone: "neutral", editable: false },
  { id: "retro", title: "연말 회고", start: "2026-12-22T15:00", end: "2026-12-22T17:00", tone: "success" },
  { id: "pay", title: "급여 지급", start: "2026-12-24", tone: "danger" },
  { id: "holiday", title: "연말 휴무", start: "2026-12-26", end: "2027-01-02", tone: "success" }, // Saturday on: two weeks
];

/** Days from today, for the live week ("YYYY-MM-DD" in local time). */
const dayFromToday = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const say = (r: SchedulerRange) => (r.allDay ? (r.start === r.end ? r.start : `${r.start}~${r.end}`) : `${r.start}~${r.end.slice(11)}`);

export default function SchedulerPage() {
  const [events, setEvents] = useState(TEAM);
  const [log, setLog] = useState("");
  const [count, setCount] = useState(0);
  const live: SchedulerEvent[] = [
    { id: "a", title: "주간 계획", start: `${dayFromToday(0)}T09:30`, end: `${dayFromToday(0)}T10:30` },
    { id: "b", title: "청구서 발행", start: dayFromToday(1), tone: "warning" },
    { id: "c", title: "파일 이관", start: `${dayFromToday(-1)}T14:00`, end: `${dayFromToday(-1)}T16:00`, tone: "neutral" },
  ];

  return (
    <div className="grid gap-6" style={{ maxWidth: 1120 }}>
      <header>
        <h1 className="m-0 text-title font-semibold">Scheduler</h1>
        <p className="m-0 text-sm text-text-hint">
          일정표. 월·주·일·목록 보기, 빈 칸을 클릭하거나 끌어 범위 고르기(만드는 화면은 앱 몫), 일정 끌어 옮기기·아래 끝으로 늘이기(15분 단위). 격자는 화살표로 다니고 Tab으로 그날 일정에, Alt+화살표로 옮깁니다.
        </p>
      </header>

      <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="team">
        <h2 className="m-0 text-base font-semibold" id="team-title">제품팀 일정 (지금은 2026-12-14 10:20으로 고정)</h2>
        <Scheduler
          aria-labelledby="team-title"
          events={events}
          now={NOW}
          onSelect={(r) => {
            const id = `new-${count + 1}`;
            setCount(count + 1);
            setEvents((all) => [...all, { id, title: `새 일정 ${count + 1}`, ...r, tone: "accent" }]);
            setLog(`만듦: ${say(r)}`);
          }}
          onEventOpen={(e) => setLog(`열기: ${e.title}`)}
          onEventChange={(next, prev) => {
            setEvents((all) => all.map((e) => (e.id === next.id ? next : e)));
            setLog(`바꿈: ${prev.title} ${prev.start}→${next.start} ~ ${next.end}`);
          }}
          actions={<Button size="sm" variant="secondary" onClick={() => setEvents(TEAM)}>되돌리기</Button>}
          data-testid="scheduler"
        />
        <p className="m-0 font-mono text-xs text-text-hint" data-testid="log" aria-live="polite">{log}</p>
      </section>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(420px, 1fr))" }}>
        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="live">
          <h2 className="m-0 text-base font-semibold" id="live-title">이번 주 (실제 시계, 7–21시, 1시간 칸)</h2>
          <Scheduler
            aria-labelledby="live-title"
            events={live}
            defaultView="week"
            views={["week", "day"]}
            minHour={7}
            maxHour={21}
            slotMinutes={60}
            style={{ "--scheduler-height": "420px" } as CSSProperties}
          />
        </section>
        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="en">
          <h2 className="m-0 text-base font-semibold">Billing calendar (en-US, list)</h2>
          <LocaleProvider locale="en-US">
            <Scheduler events={events} now={NOW} defaultView="list" views={["list", "month"]} maxEvents={2} />
          </LocaleProvider>
        </section>
      </div>
    </div>
  );
}
