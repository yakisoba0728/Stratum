import { useState, type FormEvent, type ReactNode } from "react";
import "../../src/css/components/datepicker.css";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { Calendar, DatePicker, DateRangePicker, toISODate, type DateRange } from "../../src/react/datepicker";

export const title = "DatePicker";

const Card = ({ heading, note, children, testId }: { heading: string; note?: string; children: ReactNode; testId?: string }) => (
  <section className="grid content-start gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid={testId}>
    <div>
      <h2 className="m-0 text-base font-semibold">{heading}</h2>
      {note && <p className="m-0 text-sm text-text-hint">{note}</p>}
    </div>
    {children}
  </section>
);

const weekend = (d: string) => [0, 6].includes(new Date(`${d}T12:00`).getDay());

export default function DatePickerPage() {
  const [meeting, setMeeting] = useState("2026-11-23");
  const [trip, setTrip] = useState<DateRange>({ start: "2026-12-21", end: "2026-12-26" });
  const [due, setDue] = useState("");
  const [stay, setStay] = useState<DateRange>({ start: "", end: "" });
  const [sent, setSent] = useState("");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new URLSearchParams(new FormData(e.currentTarget) as unknown as Record<string, string>).toString());
  };

  return (
    <div className="grid max-w-5xl gap-6">
      <header>
        <h1 className="m-0 text-title font-semibold">DatePicker · Calendar</h1>
        <p className="m-0 text-sm text-text-hint">화살표로 하루·한 주, PageUp/PageDown으로 한 달(Shift는 한 해), Home/End로 주의 처음과 끝. 입력란에는 YYYY-MM-DD를 직접 써도 됩니다.</p>
      </header>

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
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
    </div>
  );
}
