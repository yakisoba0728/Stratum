import { useState } from "react";
import {
  addDays, addMonths, Button, Calendar, DatePicker, DateRangePicker, Field, Input, parseISODate, todayISO, toISODate, toast,
  type DateRange, type DateRangePreset,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

/** Today moved by days, as YYYY-MM-DD (local time). */
const day = (days = 0) => addDays(todayISO(), days);
const weekend = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00`).getDay());
const presets = (): DateRangePreset[] => {
  const today = todayISO();
  const first = `${today.slice(0, 7)}-01`;
  return [
    { label: P.today, range: { start: today, end: today } },
    { label: P.last7, range: { start: addDays(today, -6), end: today } },
    { label: tr("최근 30일", "Last 30 days"), range: { start: addDays(today, -29), end: today } },
    { label: P.thisMonth, range: { start: first, end: today } },
    { label: P.lastMonth, range: { start: addMonths(first, -1), end: addDays(first, -1) } },
  ];
};
const P = {
  today: tr("오늘", "Today"),
  last7: tr("최근 7일", "Last 7 days"),
  thisMonth: tr("이번 달", "This month"),
  lastMonth: tr("지난달", "Last month"),
};
const DUE = tr("마감일", "Due date");
const VACATION = tr("휴가 기간", "Vacation");
const ROOM_PERIOD = tr("회의실 사용 기간", "Room booking dates");
const ROOM_HINT = tr("오늘부터, 주말은 고를 수 없습니다.", "From today; weekends aren't available.");
const REPORT_PERIOD = tr("매출 보고서 기간", "Sales report period");

const controls = {
  kind: ctl.select(tr("컴포넌트", "Component"), [{ value: "date", label: "DatePicker" }, { value: "range", label: "DateRangePicker" }, { value: "calendar", label: "Calendar" }, { value: "calendarRange", label: "Calendar (range)" }], "date"),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "date" || v.kind === "range" }),
  months: ctl.radio("months", [{ value: "1", label: "1" }, { value: "2", label: "2" }], "1", { description: tr("폰에서는 늘 한 달.", "Always one month on phones.") }),
  locale: ctl.select("locale", ["ko-KR", "en-US", "ja-JP", "de-DE"], tr("ko-KR", "en-US")),
  minToday: ctl.bool(tr("min = 오늘", "min = today"), false, { description: tr("오늘 이전은 고를 수 없습니다.", "Days before today can't be picked.") }),
  noWeekends: ctl.bool(tr("isDateDisabled: 주말", "isDateDisabled: weekends"), false),
  presets: ctl.bool("presets", false, { when: (v) => v.kind === "range" }),
  readOnly: ctl.bool("readOnly", false, { when: (v) => v.kind === "date" || v.kind === "range" }),
  disabled: ctl.bool("disabled", false, { when: (v) => v.kind === "date" || v.kind === "range" }),
};

function BookingExample() {
  const [stay, setStay] = useState<DateRange>({ start: "", end: "" });
  return (
    <form
      className="grid w-full max-w-md gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        toast(tr(`${stay.start} ~ ${stay.end} 회의실을 예약했습니다`, `Room booked for ${stay.start} – ${stay.end}`), { tone: "success" });
      }}
    >
      <Field label={ROOM_PERIOD} description={ROOM_HINT} required>
        <DateRangePicker value={stay} onValueChange={setStay} min={day()} isDateDisabled={weekend} startName="from" endName="to" required />
      </Field>
      <div><Button type="submit">{tr("예약", "Book")}</Button></div>
    </form>
  );
}

function ReportExample() {
  const [range, setRange] = useState<DateRange>({ start: day(-6), end: day() });
  return (
    <Field label={REPORT_PERIOD} description={`${range.start || "…"} ~ ${range.end || "…"}`} className="w-full max-w-md">
      <DateRangePicker value={range} onValueChange={setRange} presets={presets()} months={2} max={day()} />
    </Field>
  );
}

function ParseExample() {
  const [text, setText] = useState("2026-02-30");
  const parsed = parseISODate(text);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label={tr("YYYY-MM-DD 입력", "Enter YYYY-MM-DD")}>
        <Input value={text} onChange={(e) => setText(e.target.value)} className="font-mono" />
      </Field>
      <p className="font-mono text-sm">parseISODate → {parsed === null ? tr("null (없는 날짜)", "null (no such date)") : `"${parsed}"`}</p>
      <p className="font-mono text-sm text-text-hint">toISODate(new Date()) → "{toISODate(new Date())}"</p>
      <p className="font-mono text-sm text-text-hint">addDays(todayISO(), 7) → "{addDays(todayISO(), 7)}"</p>
      <p className="font-mono text-sm text-text-hint">addMonths("2026-01-31", 1) → "{addMonths("2026-01-31", 1)}"</p>
    </div>
  );
}

export default function DatePickerPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        render={(v) => {
          const common = { months: Number(v.months), locale: v.locale, min: v.minToday ? day() : undefined, isDateDisabled: v.noWeekends ? weekend : undefined };
          const key = `${v.kind}-${v.months}-${v.locale}`;
          if (v.kind === "calendar") return <Calendar key={key} {...common} aria-label={DUE} defaultValue={day(3)} />;
          if (v.kind === "calendarRange") return <Calendar key={key} {...common} mode="range" aria-label={VACATION} defaultValue={{ start: day(2), end: day(6) }} />;
          const pick = { ...common, size: v.size, readOnly: v.readOnly, disabled: v.disabled };
          return v.kind === "date" ? (
            <Field label={DUE} className="w-full max-w-sm"><DatePicker key={key} {...pick} defaultValue={day(3)} /></Field>
          ) : (
            <Field label={VACATION} className="w-full max-w-md"><DateRangePicker key={key} {...pick} presets={v.presets ? presets() : undefined} defaultValue={{ start: day(2), end: day(6) }} /></Field>
          );
        }}
        code={(v) => {
          const common = {
            months: v.months === "1" ? undefined : Number(v.months),
            locale: unless(v.locale, "ko-KR"),
            min: v.minToday ? raw("todayISO()") : undefined,
            isDateDisabled: v.noWeekends ? raw("isWeekend") : undefined,
          };
          const pick = { size: unless(v.size, "md"), readOnly: v.readOnly, disabled: v.disabled };
          const names = ["Field"];
          let body: string;
          if (v.kind === "calendar") body = jsx("Calendar", { "aria-label": DUE, value: raw("due"), onValueChange: raw("setDue"), ...common });
          else if (v.kind === "calendarRange") body = jsx("Calendar", { mode: "range", "aria-label": VACATION, value: raw("range"), onValueChange: raw("setRange"), ...common });
          else if (v.kind === "date") body = jsx("Field", { label: DUE }, jsx("DatePicker", { value: raw("due"), onValueChange: raw("setDue"), ...common, ...pick }));
          else body = jsx("Field", { label: VACATION }, jsx("DateRangePicker", { value: raw("range"), onValueChange: raw("setRange"), ...common, ...pick, presets: v.presets ? raw("presets") : undefined }));
          const comp = { calendar: "Calendar", calendarRange: "Calendar", date: "DatePicker", range: "DateRangePicker" }[v.kind];
          if (v.kind === "date" || v.kind === "range") names.push(comp);
          else names.splice(0, 1, comp);
          if (v.minToday) names.push("todayISO");
          return snippet(names, body);
        }}
      />

      <Examples>
        <Example
          title={tr("회의실 예약 폼", "Room booking form")}
          description={tr("두 값은 startName·endName으로 폼에 제출됩니다.", "Both values are submitted with the form as startName and endName.")}
          stage="start"
          code={`const isWeekend = (d: string) => [0, 6].includes(new Date(\`\${d}T12:00\`).getDay());

<Field label="${ROOM_PERIOD}" description="${ROOM_HINT}" required>
  <DateRangePicker
    value={stay}
    onValueChange={setStay}
    min={todayISO()}
    isDateDisabled={isWeekend}
    startName="from"
    endName="to"
    required
  />
</Field>`}
        >
          <BookingExample />
        </Example>

        <Example
          title={tr("보고서 기간과 미리 정한 범위", "Report period with presets")}
          description={tr("months={2}는 넓은 화면에서만 두 달을 나란히 둡니다.", "months={2} shows two months side by side on wide screens only.")}
          stage="start"
          code={`const today = todayISO();
const first = \`\${today.slice(0, 7)}-01\`;
const presets: DateRangePreset[] = [
  { label: "${P.today}", range: { start: today, end: today } },
  { label: "${P.last7}", range: { start: addDays(today, -6), end: today } },
  { label: "${P.thisMonth}", range: { start: first, end: today } },
  { label: "${P.lastMonth}", range: { start: addMonths(first, -1), end: addDays(first, -1) } },
];

<Field label="${REPORT_PERIOD}">
  <DateRangePicker value={range} onValueChange={setRange} presets={presets} months={2} max={today} />
</Field>`}
        >
          <ReportExample />
        </Example>

        <Example
          title={tr("날짜 함수", "Date functions")}
          description={tr("없는 날짜(2월 30일)는 null입니다. todayISO는 브라우저에서만 쓰세요.", "A date that doesn't exist (Feb 30) is null. Use todayISO in the browser only.")}
          stage="start"
          code={`import { addDays, addMonths, parseISODate, todayISO, toISODate } from "@yakihyuk0728/stratum-ui";

parseISODate("2026-02-30"); // null
parseISODate(" 2026-11-30 "); // "2026-11-30"
toISODate(new Date()); // ${tr('오늘, 로컬 시간 기준 "YYYY-MM-DD"', 'today as "YYYY-MM-DD" in local time')}
todayISO(); // ${tr("위와 같음", "same as above")}
addDays("2026-11-30", 7); // "2026-12-07"
addMonths("2026-01-31", 1); // "2026-02-28"`}
        >
          <ParseExample />
        </Example>
      </Examples>

      <Props description={tr(`날짜는 모두 로컬 시간 "YYYY-MM-DD" 문자열, 빈 값은 "".`, `Every date is a local-time "YYYY-MM-DD" string; empty is "".`)}>
        <PropsTable
          title="DatePicker"
          note={tr("네이티브 <input> 속성(name, required 등)도 받습니다.", "Also takes native <input> attributes (name, required, and so on).")}
          rows={[
            { name: "value / defaultValue", type: "string", default: '""', description: tr("고른 날.", "The chosen day.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("허용된 날을 입력하거나 고를 때마다. 지우면 \"\".", "Called whenever an allowed day is typed or picked. \"\" when cleared.") },
            { name: "min / max", type: "string", description: tr("고를 수 있는 가장 이른·늦은 날.", "Earliest and latest selectable days.") },
            { name: "isDateDisabled", type: "(date: string) => boolean", description: tr("고를 수 없는 날(포커스는 됩니다).", "Days that can't be picked (still focusable).") },
            { name: "locale", type: "string", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("달·요일 이름, 숫자, 주의 첫날.", "Month and weekday names, digits, first day of the week.") },
            { name: "weekStartsOn", type: "number", description: tr("주의 첫날을 덮어씁니다(0 = 일요일).", "Overrides the first day of the week (0 = Sunday).") },
            { name: "months", type: "number", default: "1", description: tr("패널에 나란히 둘 달 수(폰에서는 1).", "Months side by side in the panel (1 on phones).") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("컨트롤 높이.", "Control height.") },
            { name: "invalidMessage", type: "string", default: tr('"YYYY-MM-DD 형식의 날짜를 입력하세요."', '"Enter a date as YYYY-MM-DD."'), description: tr("없는 날을 입력했을 때.", "When the typed date doesn't exist.") },
            { name: "unavailableMessage", type: "string", default: tr('"선택할 수 없는 날짜입니다."', '"This date isn\'t available."'), description: tr("범위 밖·비활성 날을 입력했을 때.", "When the typed date is out of range or disabled.") },
            { name: "openLabel / dialogLabel", type: "string", default: tr('"달력 열기" / "날짜 선택"', '"Open calendar" / "Choose a date"'), description: tr("달력 버튼과 패널의 이름.", "Accessible names of the calendar button and panel.") },
            { name: "prevLabel / nextLabel", type: "string", default: tr('"이전 달" / "다음 달"', '"Previous month" / "Next month"'), description: tr("달 이동 버튼의 이름.", "Accessible names of the month buttons.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: tr("달력 열림 제어. disabled·readOnly면 닫혀 있습니다.", "Controls whether the calendar is open. Stays closed when disabled or readOnly.") },
          ]}
        />
        <PropsTable
          title="DateRangePicker"
          note={tr("DatePicker와 같은 min·max·isDateDisabled·locale·months·size·열림 props를 받습니다.", "Takes the same min, max, isDateDisabled, locale, months, size and open props as DatePicker.")}
          rows={[
            { name: "value / defaultValue", type: "DateRange", default: '{ start: "", end: "" }', description: tr("{ start, end } 범위.", "A { start, end } range.") },
            { name: "onValueChange", type: "(value: DateRange) => void", description: tr("두 끝이 모두 허용되고 순서가 맞을 때.", "Called when both ends are allowed and in order.") },
            { name: "startName / endName", type: "string", description: tr("두 입력의 폼 이름.", "Form names of the two inputs.") },
            { name: "startLabel / endLabel", type: "string", default: tr('"시작 날짜" / "끝 날짜"', '"Start date" / "End date"'), description: tr("두 입력의 접근 가능한 이름.", "Accessible names of the two inputs.") },
            { name: "orderMessage", type: "string", default: tr('"끝 날짜가 시작 날짜보다 빠릅니다."', '"The end date is before the start date."'), description: tr("끝이 시작보다 이를 때의 오류.", "Error when the end is earlier than the start.") },
            { name: "presets", type: "DateRangePreset[]", description: tr("{ label, range } 목록. 범위 밖이면 비활성.", "A list of { label, range }. Disabled when out of range.") },
            { name: "presetsLabel", type: "string", default: tr('"빠른 선택"', '"Presets"'), description: tr("미리 정한 범위 목록의 이름.", "Accessible name of the preset list.") },
          ]}
        />
        <PropsTable
          title="Calendar"
          note={tr("mode에 따라 value 타입이 바뀝니다. 무엇을 고르는지 aria-label로 알려 주세요.", "The value type follows mode. Say what is being picked with aria-label.")}
          rows={[
            { name: "aria-label", type: "string", default: tr('"날짜 선택" / "기간 선택"', '"Choose a date" / "Choose a date range"'), description: tr("묶음의 이름(aria-labelledby가 있으면 그것).", "Name of the group (aria-labelledby wins if present).") },
            { name: "mode", type: '"single" | "range"', default: '"single"', description: tr("하루 또는 범위.", "One day or a range.") },
            { name: "value / defaultValue", type: "string | DateRange", description: tr("single이면 문자열, range면 { start, end }.", "A string for single; { start, end } for range.") },
            { name: "onValueChange", type: "(value) => void", description: tr("range는 첫 선택에 { start, end: \"\" }, 두 번째에 전체 범위.", "In range mode: { start, end: \"\" } on the first pick, the full range on the second.") },
            { name: "min / max / isDateDisabled", type: "string / (date) => boolean", description: tr("고를 수 있는 날.", "Which days can be picked.") },
            { name: "locale / weekStartsOn", type: "string / number", default: '"ko-KR"', description: tr("지역화와 주의 첫날.", "Localization and first day of the week.") },
            { name: "defaultMonth", type: "string", description: tr("값이 없을 때 처음 보일 달의 아무 날(기본 오늘).", "Any day in the month to show first when there's no value (default today).") },
            { name: "months", type: "number", default: "1", description: tr("나란히 보여 줄 달 수.", "Months shown side by side.") },
            { name: "prevLabel / nextLabel", type: "string", default: tr('"이전 달" / "다음 달"', '"Previous month" / "Next month"'), description: tr("달 이동 버튼의 이름.", "Accessible names of the month buttons.") },
          ]}
        />
        <PropsTable
          title={tr("함수", "Functions")}
          rows={[
            { name: "parseISODate", type: "(text: string) => string | null", description: tr("엄격한 YYYY-MM-DD를 실제 날로. 아니면 null.", "Strict YYYY-MM-DD to a real day; otherwise null.") },
            { name: "toISODate", type: "(d: Date) => string", description: tr("로컬 Date의 날을 \"YYYY-MM-DD\"로.", "A local Date's day as \"YYYY-MM-DD\".") },
            { name: "todayISO", type: "() => string", description: tr("오늘(로컬 시간)의 \"YYYY-MM-DD\". 브라우저에서만 쓰세요.", "Today (local time) as \"YYYY-MM-DD\". Browser only.") },
            { name: "addDays", type: "(iso: string, n: number) => string", description: tr("n일 뒤(음수면 앞)의 날.", "The day n days later (earlier if negative).") },
            { name: "addMonths", type: "(iso: string, n: number) => string", description: tr("n달 뒤의 같은 날. 없으면 그 달 마지막 날(1월 31일 + 1 → 2월 28·29일).", "The same day n months later, or that month's last day if missing (Jan 31 + 1 → Feb 28/29).") },
          ]}
        />
      </Props>
    </>
  );
}
