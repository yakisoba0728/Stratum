import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { Checkbox } from "../../src/react/selection";
import { Calendar, DatePicker, DateRangePicker, toISODate, type DateRange, type DateRangePreset } from "../../src/react/datepicker";

export const title = "DatePicker";

const Card = ({ heading, note, children, testId }: { heading: string; note?: string; children: ReactNode; testId?: string }) => (
  <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" style={{ alignContent: "start" }} data-testid={testId}>
    <div>
      <h2 className="m-0 text-base font-semibold">{heading}</h2>
      {note && <p className="m-0 text-sm text-text-hint">{note}</p>}
    </div>
    {children}
  </section>
);

const weekend = (d: string) => [0, 6].includes(new Date(`${d}T12:00`).getDay());

/** Today moved by days or months, as YYYY-MM-DD (the playground renders only in the browser, so "today" is safe here). */
const day = (days = 0, months = 0, date?: number) => {
  const d = new Date();
  d.setHours(12);
  d.setMonth(d.getMonth() + months, date ?? d.getDate() + days);
  return toISODate(d);
};
const presets = (): DateRangePreset[] => [
  { label: "오늘", range: { start: day(), end: day() } },
  { label: "최근 7일", range: { start: day(-6), end: day() } },
  { label: "최근 30일", range: { start: day(-29), end: day() } },
  { label: "이번 달", range: { start: day(0, 0, 1), end: day() } },
  { label: "지난달", range: { start: day(0, -1, 1), end: day(0, 0, 0) } },
  { label: "최근 2년", range: { start: day(0, -24), end: day() } }, // before min: disabled
];

export default function DatePickerPage() {
  const [meeting, setMeeting] = useState("2026-11-23");
  const [trip, setTrip] = useState<DateRange>({ start: "2026-12-21", end: "2026-12-26" });
  const [due, setDue] = useState("");
  const [stay, setStay] = useState<DateRange>({ start: "", end: "" });
  const [sent, setSent] = useState("");
  const [vacation, setVacation] = useState<DateRange>({ start: "2026-12-28", end: "2027-01-04" });
  const [report, setReport] = useState<DateRange>({ start: "", end: "" });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new URLSearchParams(new FormData(e.currentTarget) as unknown as Record<string, string>).toString());
  };

  return (
    <div className="grid gap-6" style={{ maxWidth: 1024 }}>
      <header>
        <h1 className="m-0 text-title font-semibold">DatePicker · Calendar</h1>
        <p className="m-0 text-sm text-text-hint">화살표로 하루·한 주, PageUp/PageDown으로 한 달(Shift는 한 해), Home/End로 주의 처음과 끝. 입력란에는 YYYY-MM-DD를 직접 써도 됩니다.</p>
      </header>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
        <Card heading="회의 날짜" note={`선택: ${meeting || "없음"}`} testId="single">
          <Calendar value={meeting} onValueChange={setMeeting} aria-label="회의 날짜" />
        </Card>
        <Card heading="여행 기간" note={trip.start ? `${trip.start} → ${trip.end || "끝 날짜를 고르세요"}` : "시작 날짜를 고르세요"} testId="range">
          <Calendar mode="range" value={trip} onValueChange={setTrip} aria-label="여행 기간" />
        </Card>
        <Card heading="배송 희망일" note="11월 24일부터 12월 20일까지, 주말 제외" testId="limited">
          <Calendar defaultMonth="2026-11-01" min="2026-11-24" max="2026-12-20" isDateDisabled={weekend} aria-label="배송 희망일" />
        </Card>
        <Card heading="Release schedule" note="locale en-GB: 월요일 시작, 영어 이름" testId="en">
          <Calendar locale="en-GB" defaultValue="2026-11-23" prevLabel="Previous month" nextLabel="Next month" aria-label="Release date" />
        </Card>
      </div>

      <form className="grid max-w-md gap-5 rounded-lg bg-surface p-5 shadow-1" onSubmit={submit} data-testid="form">
        <Field label="결제 마감일" description="YYYY-MM-DD, 오늘 이후" required>
          <DatePicker name="due" value={due} onValueChange={setDue} min={toISODate(new Date())} data-testid="due" />
        </Field>
        <Field label="숙소 예약 기간" description="체크인과 체크아웃 날짜">
          <DateRangePicker startName="checkin" endName="checkout" value={stay} onValueChange={setStay} startLabel="체크인" endLabel="체크아웃" />
        </Field>
        <Field label="알림 보낼 날 (작게)">
          <DatePicker size="sm" defaultValue="2026-12-01" />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit">저장</Button>
          <output className="font-mono text-xs text-text-hint" data-testid="sent">{sent}</output>
        </div>
      </form>

      <section className="grid gap-4" aria-labelledby="two-h">
        <div>
          <h2 id="two-h" className="m-0 text-base font-semibold">두 달 보기 · 빠른 선택</h2>
          <p className="m-0 text-sm text-text-hint">
            <code>months=&#123;2&#125;</code>: 두 달을 나란히 보여 주고, 화살표로 두 달 사이를 오가도 화면이 넘어가지 않습니다. 폰 폭에서는 한 달만 보입니다. 프리셋은 범위를 한 번에 고릅니다.
          </p>
        </div>
        <Card heading="휴가 기간" note={vacation.start ? `${vacation.start} → ${vacation.end || "끝 날짜를 고르세요"}` : "시작 날짜를 고르세요"} testId="two">
          <Calendar mode="range" months={2} value={vacation} onValueChange={setVacation} aria-label="휴가 기간" />
        </Card>
        <div className="grid max-w-md gap-2 rounded-lg bg-surface p-5 shadow-1" data-testid="report">
          <Field label="보고서 기간" description="최근 1년 안에서">
            <DateRangePicker months={2} presets={presets()} min={day(-365)} max={day()} value={report} onValueChange={setReport} startLabel="시작" endLabel="끝" />
          </Field>
          <output className="font-mono text-xs text-text-hint" data-testid="report-value">{report.start && `${report.start} ~ ${report.end}`}</output>
        </div>
      </section>

      <ControlledOpen />
    </div>
  );
}

/** The calendars' open state held by the page: buttons open them, a checkbox makes the page refuse every change. */
function ControlledOpen() {
  const [open, setOpen] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [lock, setLock] = useState(false);
  const [asks, setAsks] = useState<string[]>([]);
  const ask = (who: string, o: boolean, set: (o: boolean) => void) => {
    setAsks((a) => [...a, `${who}:${o}`]);
    if (!lock) set(o);
  };
  return (
    <section className="grid gap-4" aria-labelledby="open-h">
      <div>
        <h2 id="open-h" className="m-0 text-base font-semibold">제어되는 열림</h2>
        <p className="m-0 text-sm text-text-hint">달력의 열림 상태를 페이지가 쥐고 있습니다. 기간은 시작 날짜를 고른 뒤에도 열려 있고, 끝 날짜에서 닫힙니다.</p>
      </div>
      <div className="grid max-w-md gap-4 rounded-lg bg-surface p-5 shadow-1" data-testid="open">
        <Field label="계약 시작일">
          <DatePicker defaultValue="2026-11-23" open={open} onOpenChange={(o) => ask("date", o, setOpen)} data-testid="open-date" />
        </Field>
        <Field label="출장 기간">
          <DateRangePicker open={rangeOpen} onOpenChange={(o) => ask("range", o, setRangeOpen)} startLabel="출발" endLabel="복귀" />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)} data-testid="open-date-show">날짜 달력 열기</Button>
          <Button variant="secondary" size="sm" onClick={() => setRangeOpen(true)} data-testid="open-range-show">기간 달력 열기</Button>
          <Checkbox label="변경 거절" checked={lock} onCheckedChange={setLock} data-testid="open-lock" />
        </div>
        <output className="font-mono text-xs text-text-hint" data-testid="open-log">
          date={String(open)} · range={String(rangeOpen)} · onOpenChange {asks.length}번{asks.length ? ` (마지막 ${asks.at(-1)})` : ""}
        </output>
      </div>
    </section>
  );
}
