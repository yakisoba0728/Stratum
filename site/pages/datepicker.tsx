import { useState } from "react";
import {
  Button, Calendar, DatePicker, DateRangePicker, Field, Input, parseISODate, toISODate, toast,
  type DateRange, type DateRangePreset,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

/** Today moved by days or months, as YYYY-MM-DD (local time, by parts). */
const day = (days = 0, months = 0, date?: number) => {
  const d = new Date();
  d.setHours(12);
  d.setMonth(d.getMonth() + months, date ?? d.getDate() + days);
  return toISODate(d);
};
const weekend = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00`).getDay());
const presets = (): DateRangePreset[] => [
  { label: "오늘", range: { start: day(), end: day() } },
  { label: "최근 7일", range: { start: day(-6), end: day() } },
  { label: "최근 30일", range: { start: day(-29), end: day() } },
  { label: "이번 달", range: { start: day(0, 0, 1), end: day() } },
  { label: "지난달", range: { start: day(0, -1, 1), end: day(0, 0, 0) } },
];

const controls = {
  kind: ctl.select("컴포넌트", [{ value: "date", label: "DatePicker" }, { value: "range", label: "DateRangePicker" }, { value: "calendar", label: "Calendar" }, { value: "calendarRange", label: "Calendar (range)" }], "date"),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "date" || v.kind === "range" }),
  months: ctl.radio("months", [{ value: "1", label: "1" }, { value: "2", label: "2" }], "1", { description: "폰에서는 늘 한 달." }),
  locale: ctl.select("locale", ["ko-KR", "en-US", "ja-JP", "de-DE"], "ko-KR"),
  minToday: ctl.bool("min = 오늘", false, { description: "오늘 이전은 고를 수 없습니다." }),
  noWeekends: ctl.bool("isDateDisabled: 주말", false),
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
        toast(`${stay.start} ~ ${stay.end} 회의실을 예약했습니다`, { tone: "success" });
      }}
    >
      <Field label="회의실 사용 기간" description="오늘부터, 주말은 고를 수 없습니다." required>
        <DateRangePicker value={stay} onValueChange={setStay} min={day()} isDateDisabled={weekend} startName="from" endName="to" required />
      </Field>
      <div><Button type="submit">예약</Button></div>
    </form>
  );
}

function ReportExample() {
  const [range, setRange] = useState<DateRange>({ start: day(-6), end: day() });
  return (
    <Field label="매출 보고서 기간" description={`${range.start || "…"} ~ ${range.end || "…"}`} className="w-full max-w-md">
      <DateRangePicker value={range} onValueChange={setRange} presets={presets()} months={2} max={day()} />
    </Field>
  );
}

function ParseExample() {
  const [text, setText] = useState("2026-02-30");
  const parsed = parseISODate(text);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label="YYYY-MM-DD 입력">
        <Input value={text} onChange={(e) => setText(e.target.value)} className="font-mono" />
      </Field>
      <p className="font-mono text-sm">parseISODate → {parsed === null ? "null (없는 날짜)" : `"${parsed}"`}</p>
      <p className="font-mono text-sm text-text-hint">toISODate(new Date()) → "{toISODate(new Date())}"</p>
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
          if (v.kind === "calendar") return <Calendar key={key} {...common} aria-label="마감일" defaultValue={day(3)} />;
          if (v.kind === "calendarRange") return <Calendar key={key} {...common} mode="range" aria-label="휴가 기간" defaultValue={{ start: day(2), end: day(6) }} />;
          const pick = { ...common, size: v.size, readOnly: v.readOnly, disabled: v.disabled };
          return v.kind === "date" ? (
            <Field label="마감일" className="w-full max-w-sm"><DatePicker key={key} {...pick} defaultValue={day(3)} /></Field>
          ) : (
            <Field label="휴가 기간" className="w-full max-w-md"><DateRangePicker key={key} {...pick} presets={v.presets ? presets() : undefined} defaultValue={{ start: day(2), end: day(6) }} /></Field>
          );
        }}
        code={(v) => {
          const common = {
            months: v.months === "1" ? undefined : Number(v.months),
            locale: unless(v.locale, "ko-KR"),
            min: v.minToday ? raw("toISODate(new Date())") : undefined,
            isDateDisabled: v.noWeekends ? raw("isWeekend") : undefined,
          };
          const pick = { size: unless(v.size, "md"), readOnly: v.readOnly, disabled: v.disabled };
          const names = ["Field"];
          let body: string;
          if (v.kind === "calendar") body = jsx("Calendar", { "aria-label": "마감일", value: raw("due"), onValueChange: raw("setDue"), ...common });
          else if (v.kind === "calendarRange") body = jsx("Calendar", { mode: "range", "aria-label": "휴가 기간", value: raw("range"), onValueChange: raw("setRange"), ...common });
          else if (v.kind === "date") body = jsx("Field", { label: "마감일" }, jsx("DatePicker", { value: raw("due"), onValueChange: raw("setDue"), ...common, ...pick }));
          else body = jsx("Field", { label: "휴가 기간" }, jsx("DateRangePicker", { value: raw("range"), onValueChange: raw("setRange"), ...common, ...pick, presets: v.presets ? raw("presets") : undefined }));
          const comp = { calendar: "Calendar", calendarRange: "Calendar", date: "DatePicker", range: "DateRangePicker" }[v.kind];
          if (v.kind === "date" || v.kind === "range") names.push(comp);
          else names.splice(0, 1, comp);
          if (v.minToday) names.push("toISODate");
          return snippet(names, body);
        }}
      />

      <Examples>
        <Example
          title="회의실 예약 폼"
          description="min과 isDateDisabled로 지난 날과 주말을 막습니다. startName·endName으로 두 값이 폼에 제출되고, 필수·순서는 Field가 오류로 보여 줍니다."
          stage="start"
          code={`const isWeekend = (d: string) => [0, 6].includes(new Date(\`\${d}T12:00\`).getDay());

<Field label="회의실 사용 기간" description="오늘부터, 주말은 고를 수 없습니다." required>
  <DateRangePicker
    value={stay}
    onValueChange={setStay}
    min={toISODate(new Date())}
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
          title="보고서 기간과 미리 정한 범위"
          description="presets는 달력 옆에 한 번에 고르는 목록을 둡니다. months={2}는 넓은 화면에서 두 달을 나란히 보여 줍니다."
          stage="start"
          code={`const presets: DateRangePreset[] = [
  { label: "오늘", range: { start: today, end: today } },
  { label: "최근 7일", range: { start: daysAgo(6), end: today } },
  { label: "이번 달", range: { start: firstOfMonth, end: today } },
];

<Field label="매출 보고서 기간">
  <DateRangePicker value={range} onValueChange={setRange} presets={presets} months={2} max={today} />
</Field>`}
        >
          <ReportExample />
        </Example>

        <Example
          title="parseISODate · toISODate"
          description="문자열 날짜를 다루는 순수 함수입니다. 서버에서도 부를 수 있고, 없는 날짜(2월 30일)는 null입니다."
          stage="start"
          code={`import { parseISODate, toISODate } from "@yakihyuk0728/stratum-ui";

parseISODate("2026-02-30"); // null
parseISODate(" 2026-11-30 "); // "2026-11-30"
toISODate(new Date()); // 오늘, 로컬 시간 기준 "YYYY-MM-DD"`}
        >
          <ParseExample />
        </Example>
      </Examples>

      <Props description={`날짜는 모두 로컬 시간 기준 "YYYY-MM-DD" 문자열입니다. 빈 값은 ""입니다.`}>
        <PropsTable
          title="DatePicker"
          note="네이티브 <input>의 속성(name, placeholder, required, readOnly, disabled …)도 받습니다."
          rows={[
            { name: "value / defaultValue", type: "string", default: '""', description: "고른 날." },
            { name: "onValueChange", type: "(value: string) => void", description: "입력하거나 고른 허용된 날마다, 지우면 \"\"." },
            { name: "min / max", type: "string", description: "고를 수 있는 가장 이른·늦은 날." },
            { name: "isDateDisabled", type: "(date: string) => boolean", description: "고를 수 없는 날(포커스는 됩니다)." },
            { name: "locale", type: "string", default: '"ko-KR"', description: "달·요일 이름, 숫자, 주의 첫날." },
            { name: "weekStartsOn", type: "number", description: "주의 첫날을 덮어씁니다(0 = 일요일)." },
            { name: "months", type: "number", default: "1", description: "패널에 나란히 둘 달 수(폰에서는 1)." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "컨트롤 높이." },
            { name: "invalidMessage", type: "string", default: '"YYYY-MM-DD 형식의 날짜를 입력하세요."', description: "없는 날을 입력했을 때." },
            { name: "unavailableMessage", type: "string", default: '"선택할 수 없는 날짜입니다."', description: "범위 밖·비활성 날을 입력했을 때." },
            { name: "openLabel / dialogLabel", type: "string", default: '"달력 열기" / "날짜 선택"', description: "달력 버튼과 패널의 이름." },
            { name: "prevLabel / nextLabel", type: "string", default: '"이전 달" / "다음 달"', description: "달 이동 버튼의 이름." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: "달력 열림 제어. disabled·readOnly 동안은 닫혀 있습니다." },
          ]}
        />
        <PropsTable
          title="DateRangePicker"
          note="DatePicker와 같은 min·max·isDateDisabled·locale·months·size·열림 props를 받습니다."
          rows={[
            { name: "value / defaultValue", type: "DateRange", default: '{ start: "", end: "" }', description: "{ start, end } 범위." },
            { name: "onValueChange", type: "(value: DateRange) => void", description: "두 끝이 모두 허용되고 순서가 맞을 때." },
            { name: "startName / endName", type: "string", description: "두 입력의 폼 이름." },
            { name: "startLabel / endLabel", type: "string", default: '"시작 날짜" / "끝 날짜"', description: "두 입력의 접근 가능한 이름." },
            { name: "orderMessage", type: "string", default: '"끝 날짜가 시작 날짜보다 빠릅니다."', description: "끝이 시작보다 이를 때의 오류." },
            { name: "presets", type: "DateRangePreset[]", description: "{ label, range } 목록. 범위 밖이면 비활성." },
            { name: "presetsLabel", type: "string", default: '"빠른 선택"', description: "미리 정한 범위 목록의 이름." },
          ]}
        />
        <PropsTable
          title="Calendar"
          note="mode에 따라 value의 타입이 바뀝니다. 이름이 필요하니 aria-label을 주세요."
          rows={[
            { name: "mode", type: '"single" | "range"', default: '"single"', description: "하루 또는 범위." },
            { name: "value / defaultValue", type: "string | DateRange", description: "single이면 문자열, range면 { start, end }." },
            { name: "onValueChange", type: "(value) => void", description: "range는 첫 선택에 { start, end: \"\" }, 두 번째에 전체 범위." },
            { name: "min / max / isDateDisabled", type: "string / (date) => boolean", description: "고를 수 있는 날." },
            { name: "locale / weekStartsOn", type: "string / number", default: '"ko-KR"', description: "지역화와 주의 첫날." },
            { name: "defaultMonth", type: "string", description: "값이 없을 때 처음 보여 줄 달의 아무 날(기본 오늘)." },
            { name: "months", type: "number", default: "1", description: "나란히 보여 줄 달 수." },
            { name: "prevLabel / nextLabel", type: "string", default: '"이전 달" / "다음 달"', description: "달 이동 버튼의 이름." },
          ]}
        />
        <PropsTable
          title="함수"
          rows={[
            { name: "parseISODate", type: "(text: string) => string | null", description: "엄격한 YYYY-MM-DD를 실제 날로. 아니면 null." },
            { name: "toISODate", type: "(d: Date) => string", description: "로컬 Date의 날을 \"YYYY-MM-DD\"로." },
          ]}
        />
      </Props>
    </>
  );
}
