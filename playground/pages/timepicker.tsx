import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { TimePicker } from "../../src/react/timepicker";
import { DateTimePicker } from "../../src/react/datetimepicker";
import { LocaleProvider } from "../../src/react/locale";

export const title = "TimePicker";

const Card = ({ heading, note, children, testId }: { heading: string; note?: string; children: ReactNode; testId?: string }) => (
  <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" style={{ alignContent: "start" }} data-testid={testId}>
    <div>
      <h2 className="m-0 text-base font-semibold">{heading}</h2>
      {note && <p className="m-0 text-sm text-text-hint">{note}</p>}
    </div>
    {children}
  </section>
);

const lunch = (t: string) => t >= "12:00" && t < "13:00";

export default function TimePickerPage() {
  const [standup, setStandup] = useState("09:30");
  const [alarm, setAlarm] = useState("");
  const [launch, setLaunch] = useState("2026-12-24T18:30");
  const [sent, setSent] = useState("");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new URLSearchParams(new FormData(e.currentTarget) as unknown as Record<string, string>).toString());
  };

  return (
    <div className="grid gap-6" style={{ maxWidth: 1024 }}>
      <header>
        <h1 className="m-0 text-title font-semibold">TimePicker · DateTimePicker</h1>
        <p className="m-0 text-sm text-text-hint">
          시간은 직접 써도 됩니다: 930, 9:30, 21:30, 오후 9:30, 9:30 pm, 3시 5분. 칸을 벗어나면 locale 표기로 정리됩니다. Alt+↓나 시계 버튼으로 목록을 열고, 목록에서는 ↑↓·PageUp/PageDown(한 시간)·Home/End, 숫자를 치면 그 시각으로 갑니다.
        </p>
      </header>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        <Card heading="데일리 스탠드업" note={`값: ${standup || "없음"}`} testId="standup">
          <Field label="시작 시각">
            <TimePicker value={standup} onValueChange={setStandup} step={15} data-testid="standup-input" />
          </Field>
        </Card>
        <Card heading="상담 예약" note="9시부터 18시, 점심(12시대) 제외, 30분 간격" testId="limited">
          <Field label="상담 시간" description="9:00–18:00">
            <TimePicker min="09:00" max="18:00" isTimeDisabled={lunch} defaultValue="10:00" data-testid="limited-input" />
          </Field>
        </Card>
        <Card heading="Deploy window" note="locale en-US, 12-hour clock" testId="en">
          <LocaleProvider locale="en-US">
            <Field label="Starts at">
              <TimePicker defaultValue="21:00" step={60} data-testid="en-input" />
            </Field>
          </LocaleProvider>
        </Card>
        <Card heading="서버 점검 (24시간제, 초)" note={`알림: ${alarm || "없음"}`} testId="seconds">
          <Field label="알림 시각">
            <TimePicker value={alarm} onValueChange={setAlarm} hourCycle={24} seconds step={60} size="sm" data-testid="seconds-input" />
          </Field>
        </Card>
      </div>

      <form className="grid max-w-md gap-5 rounded-lg bg-surface p-5 shadow-1" onSubmit={submit} data-testid="form">
        <Field label="결제 알림 시각" required>
          <TimePicker name="notify" defaultValue="08:00" data-testid="notify" />
        </Field>
        <Field label="출시 일시" description="날짜와 시간을 모두 고르세요" required>
          <DateTimePicker name="launch" value={launch} onValueChange={setLaunch} min="2026-12-01T09:00" defaultTime="09:00" data-testid="launch" />
        </Field>
        <Field label="팀 회식">
          <DateTimePicker name="dinner" step={15} months={2} data-testid="dinner" />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit">저장</Button>
          <Button type="reset" variant="secondary">되돌리기</Button>
          <output className="font-mono text-xs text-text-hint" data-testid="sent">{sent}</output>
        </div>
      </form>
      <p className="m-0 font-mono text-xs text-text-hint" data-testid="launch-value">launch: {launch || "(없음)"}</p>
    </div>
  );
}
