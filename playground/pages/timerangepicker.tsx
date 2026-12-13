import { useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { LocaleProvider } from "../../src/react/locale";
import { TimeRangePicker, resolveTimeRange, type TimeRange } from "../../src/react/timerangepicker";

export const title = "TimeRangePicker";

/** Kept in localStorage, as an app would (the picker only reports them). */
const RECENT = "pg-timerange-recent";
const loadRecent = (): TimeRange[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? "[]") as TimeRange[];
  } catch {
    return [];
  }
};

export default function TimeRangePickerPage() {
  const [range, setRange] = useState<TimeRange>({ from: "now-6h", to: "now" });
  const [recent, setRecent] = useState<TimeRange[]>(loadRecent);
  const [tz, setTz] = useState<"local" | "UTC">("local");
  const [sent, setSent] = useState("");
  const resolved = resolveTimeRange(range, new Date(), { timeZone: tz });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new URLSearchParams(new FormData(e.currentTarget) as unknown as Record<string, string>).toString());
  };

  return (
    <div className="grid gap-6" style={{ maxWidth: 1024 }}>
      <header>
        <h1 className="m-0 text-title font-semibold">TimeRangePicker</h1>
        <p className="m-0 text-sm text-text-hint">
          대시보드의 조회 기간. 상대(now-6h, now/d)와 절대(ISO) 범위, ◀ ▶는 범위 길이만큼, 돋보기는 두 배로 넓힙니다. 패널의 시작·끝 칸에는 15m, 2h 같은 축약도 됩니다.
        </p>
      </header>

      <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="dashboard">
        <h2 className="m-0 text-base font-semibold">결제 지표 대시보드</h2>
        <div className="flex flex-wrap items-center gap-3">
          <TimeRangePicker
            value={range}
            onValueChange={setRange}
            timeZone={tz}
            onTimeZoneChange={setTz}
            timeZoneSwitch
            recentRanges={recent}
            onRecentRangesChange={(r) => {
              setRecent(r);
              try {
                localStorage.setItem(RECENT, JSON.stringify(r));
              } catch {}
            }}
            min="now-90d"
            addon={<Button size="sm" variant="secondary">새로 고침</Button>}
            data-testid="main"
          />
          <Button size="sm" variant="transparent" data-testid="chart-zoom" onClick={() => {
            // What a chart's drag-to-zoom would report: an absolute ISO range.
            const end = new Date();
            end.setMinutes(0, 0, 0);
            setRange({ from: new Date(end.getTime() - 90 * 60e3).toISOString(), to: end.toISOString() });
          }}>차트에서 90분 끌어 고르기</Button>
        </div>
        <p className="m-0 font-mono text-xs text-text-hint" data-testid="value">
          {range.from} → {range.to}
          {resolved && <><br />{resolved.from.toISOString()} → {resolved.to.toISOString()}</>}
        </p>
      </section>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="alerts">
          <h2 className="m-0 text-base font-semibold">알림 기록 (지난 30일 안, 미래 제외)</h2>
          <TimeRangePicker defaultValue={{ from: "now/d", to: "now" }} min="now-30d" max="now" size="sm" />
        </section>
        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="en">
          <h2 className="m-0 text-base font-semibold">Team activity (en-US)</h2>
          <LocaleProvider locale="en-US">
            <TimeRangePicker defaultValue={{ from: "now-7d", to: "now" }} presets={[{ from: "now-24h", to: "now" }, { from: "now-7d", to: "now" }, { label: "Sprint so far", range: { from: "now/w", to: "now" } }]} />
          </LocaleProvider>
        </section>
      </div>

      <form className="grid max-w-md gap-5 rounded-lg bg-surface p-5 shadow-1" onSubmit={submit} data-testid="form">
        <Field label="내보낼 기간" description="로그를 CSV로 내보냅니다">
          <TimeRangePicker name="range" defaultValue={{ from: "now-24h", to: "now" }} data-testid="export" />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit">내보내기</Button>
          <Button type="reset" variant="secondary">되돌리기</Button>
          <output className="font-mono text-xs text-text-hint" data-testid="sent">{sent}</output>
        </div>
      </form>
    </div>
  );
}
