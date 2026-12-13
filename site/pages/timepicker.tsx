import { useState } from "react";
import { Button, DateTimePicker, Field, formatTime, Input, parseTime, TimePicker, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const START = tr("회의 시작", "Meeting starts");
const LAUNCH = tr("출시 일시", "Launch");
const PICKUP = tr("픽업 시간", "Pickup time");
const PICKUP_HINT = tr("10시부터 20시까지, 15분 간격", "10:00 to 20:00, every 15 minutes");
const lunch = (t: string) => t >= "12:00" && t < "13:00";

const controls = {
  kind: ctl.select(tr("컴포넌트", "Component"), [{ value: "time", label: "TimePicker" }, { value: "datetime", label: "DateTimePicker" }], "time"),
  hourCycle: ctl.radio("hourCycle", [{ value: "locale", label: tr("locale 따름", "From locale") }, { value: "12", label: "12" }, { value: "24", label: "24" }], "locale"),
  step: ctl.select("step", [{ value: "15", label: tr("15분", "15 min") }, { value: "30", label: tr("30분", "30 min") }, { value: "60", label: tr("1시간", "1 hour") }], "30"),
  locale: ctl.select("locale", ["ko-KR", "en-US", "en-GB", "ja-JP", "de-DE"], tr("ko-KR", "en-US")),
  seconds: ctl.bool("seconds", false),
  bounds: ctl.bool(tr("min 09:00 · max 18:00", "min 09:00 · max 18:00"), false),
  noLunch: ctl.bool(tr("isTimeDisabled: 점심", "isTimeDisabled: lunch"), false, { when: (v) => v.kind === "time" }),
  size: ctl.radio("size", ["md", "sm"], "md"),
  disabled: ctl.bool("disabled", false),
};

function PickupExample() {
  const [pickup, setPickup] = useState("");
  return (
    <form
      className="grid w-full max-w-sm gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        toast(tr(`${formatTime(pickup)}에 픽업을 예약했습니다`, `Pickup booked for ${formatTime(pickup, { locale: "en-US" })}`), { tone: "success" });
      }}
    >
      <Field label={PICKUP} description={PICKUP_HINT} required>
        <TimePicker name="pickup" value={pickup} onValueChange={setPickup} min="10:00" max="20:00" step={15} required />
      </Field>
      <div><Button type="submit">{tr("예약", "Book")}</Button></div>
    </form>
  );
}

function LaunchExample() {
  const [launch, setLaunch] = useState("");
  return (
    <Field label={LAUNCH} description={launch ? `value: "${launch}"` : tr("날짜를 고르면 시간이 09:00으로 채워집니다", "Picking a day fills the time with 09:00")} className="w-full max-w-md">
      <DateTimePicker name="launch" value={launch} onValueChange={setLaunch} defaultTime="09:00" step={15} />
    </Field>
  );
}

function ParseExample() {
  const [text, setText] = useState(tr("오후 9:30", "9:30 pm"));
  const parsed = parseTime(text, { locale: tr("ko-KR", "en-US") });
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label={tr("시간 입력", "Type a time")}>
        <Input value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <p className="font-mono text-sm">parseTime → {parsed === null ? tr("null (시간 아님)", "null (not a time)") : `"${parsed}"`}</p>
      {parsed && <p className="font-mono text-sm text-text-hint">formatTime(…, {"{"} locale: "en-GB" {"}"}) → "{formatTime(parsed, { locale: "en-GB" })}"</p>}
    </div>
  );
}

export default function TimePickerPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("시간은 930, 9:30, 21:30, 오후 9:30, 9:30 pm처럼 직접 쓰거나 목록에서 고릅니다.", "Type a time like 930, 9:30, 21:30 or 9:30 pm, or pick one from the list.")}
        render={(v) => {
          const common = {
            locale: v.locale,
            hourCycle: v.hourCycle === "locale" ? undefined : (Number(v.hourCycle) as 12 | 24),
            step: Number(v.step),
            seconds: v.seconds,
            size: v.size,
            disabled: v.disabled,
          };
          const key = `${v.kind}-${v.locale}-${v.hourCycle}-${v.seconds}`;
          return v.kind === "time" ? (
            <Field label={START} className="w-full max-w-xs">
              <TimePicker key={key} {...common} min={v.bounds ? "09:00" : undefined} max={v.bounds ? "18:00" : undefined} isTimeDisabled={v.noLunch ? lunch : undefined} defaultValue="10:30" />
            </Field>
          ) : (
            <Field label={LAUNCH} className="w-full max-w-md">
              <DateTimePicker key={key} {...common} min={v.bounds ? "2026-12-01T09:00" : undefined} max={v.bounds ? "2026-12-31T18:00" : undefined} defaultValue="2026-12-24T10:30" />
            </Field>
          );
        }}
        code={(v) => {
          const common = {
            locale: unless(v.locale, "ko-KR"),
            hourCycle: v.hourCycle === "locale" ? undefined : raw(v.hourCycle),
            step: v.step === "30" ? undefined : raw(v.step),
            seconds: v.seconds,
            size: unless(v.size, "md"),
            disabled: v.disabled,
          };
          if (v.kind === "time") {
            return snippet(["Field", "TimePicker"], jsx("Field", { label: START }, jsx("TimePicker", {
              value: raw("time"), onValueChange: raw("setTime"), ...common,
              min: v.bounds ? "09:00" : undefined, max: v.bounds ? "18:00" : undefined, isTimeDisabled: v.noLunch ? raw("isLunch") : undefined,
            })));
          }
          return snippet(["Field", "DateTimePicker"], jsx("Field", { label: LAUNCH }, jsx("DateTimePicker", {
            value: raw("launch"), onValueChange: raw("setLaunch"), ...common,
            min: v.bounds ? "2026-12-01T09:00" : undefined, max: v.bounds ? "2026-12-31T18:00" : undefined,
          })));
        }}
      />

      <Examples>
        <Example
          title={tr("픽업 예약 폼", "Pickup booking form")}
          description={tr("값은 늘 24시간제 \"HH:mm\"이고 name으로 제출됩니다. 범위 밖 시간은 Field가 오류로 보여 줍니다.", "The value is always 24-hour \"HH:mm\" and is submitted under name. A time outside the bounds shows as an error in the Field.")}
          stage="start"
          code={`<Field label="${PICKUP}" description="${PICKUP_HINT}" required>
  <TimePicker name="pickup" value={pickup} onValueChange={setPickup} min="10:00" max="20:00" step={15} required />
</Field>`}
        >
          <PickupExample />
        </Example>

        <Example
          title={tr("날짜와 시간", "Date and time")}
          description={tr("값은 \"YYYY-MM-DDTHH:mm\". 한쪽만 채우면 값은 \"\"이고 그룹이 나머지를 채우라고 알립니다.", "The value is \"YYYY-MM-DDTHH:mm\". With only one half filled the value is \"\" and the group asks for the other.")}
          stage="start"
          code={`<Field label="${LAUNCH}">
  <DateTimePicker name="launch" value={launch} onValueChange={setLaunch} defaultTime="09:00" step={15} />
</Field>`}
        >
          <LaunchExample />
        </Example>

        <Example
          title={tr("시간 함수", "Time functions")}
          description={tr("서버에서도 부를 수 있습니다.", "Safe to call on a server.")}
          stage="start"
          code={`import { formatTime, parseTime, timeSlots } from "@yakihyuk0728/stratum-ui";

parseTime("930"); // "09:30"
parseTime("9:30 pm"); // "21:30"
parseTime("오후 3시 5분"); // "15:05"
parseTime("25:00"); // null
formatTime("21:30", { locale: "en-US" }); // "9:30 PM"
formatTime("21:30", { locale: "de-DE" }); // "21:30"
timeSlots(30, "09:00", "10:30"); // ["09:00", "09:30", "10:00", "10:30"]`}
        >
          <ParseExample />
        </Example>
      </Examples>

      <Props description={tr("시간은 24시간제 \"HH:mm\"(seconds면 \"HH:mm:ss\") 문자열, 빈 값은 \"\".", "Times are 24-hour \"HH:mm\" strings (\"HH:mm:ss\" with seconds); empty is \"\".")}>
        <PropsTable
          title="TimePicker"
          note={tr("네이티브 <input> 속성(required, placeholder 등)도 받습니다. name은 숨은 input이 값으로 제출합니다.", "Also takes native <input> attributes (required, placeholder, and so on). name is submitted by a hidden input carrying the value.")}
          rows={[
            { name: "value / defaultValue", type: "string", default: '""', description: tr("고른 시간.", "The chosen time.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("허용된 시간을 입력하거나 고를 때마다. 지우면 \"\".", "Called whenever an allowed time is typed or picked. \"\" when cleared.") },
            { name: "min / max", type: "string", description: tr("고를 수 있는 가장 이른·늦은 시간(\"HH:mm\").", "Earliest and latest selectable times (\"HH:mm\").") },
            { name: "isTimeDisabled", type: "(time: string) => boolean", description: tr("고를 수 없는 시간(목록에서 비활성).", "Times that can't be picked (disabled in the list).") },
            { name: "step", type: "number", default: "30", description: tr("목록의 간격(분). 직접 쓴 시간은 간격에 맞지 않아도 됩니다.", "Minutes between listed times. Typed times needn't fall on it.") },
            { name: "seconds", type: "boolean", default: "false", description: tr("값과 표기에 초를 넣습니다.", "Adds seconds to the value and the text.") },
            { name: "hourCycle", type: "12 | 24", default: tr("locale의 것", "the locale's"), description: tr("12시간제(오전·오후) 또는 24시간제.", "A 12-hour (AM/PM) or 24-hour clock.") },
            { name: "locale", type: "string", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("시간 표기와 오전·오후 낱말.", "How times are written, and the AM/PM words.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("컨트롤 높이.", "Control height.") },
            { name: "invalidMessage", type: "string", default: tr('"9:30, 오후 2:15처럼 시간을 입력하세요."', '"Enter a time, like 9:30 or 2:15 PM."'), description: tr("시간이 아닌 글자일 때.", "When the text isn't a time.") },
            { name: "unavailableMessage", type: "string", default: tr('"선택할 수 없는 시간입니다."', '"This time isn\'t available."'), description: tr("범위 밖·비활성 시간일 때.", "When the time is out of range or disabled.") },
            { name: "openLabel / dialogLabel", type: "string", default: tr('"시간 목록 열기" / "시간 선택"', '"Show times" / "Choose a time"'), description: tr("목록 버튼과 목록의 이름.", "Accessible names of the list button and the list.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: tr("목록 열림 제어. disabled·readOnly면 닫혀 있습니다.", "Controls whether the list is open. Stays closed when disabled or readOnly.") },
          ]}
        />
        <PropsTable
          title="DateTimePicker"
          note={tr("네이티브 속성은 바깥 그룹 <div>로 갑니다. 두 입력은 Field의 이름 뒤에 \"날짜\"·\"시간\"을 붙여 읽힙니다.", "Native attributes go to the outer group <div>. The two inputs are read as the Field's label plus \"Date\" and \"Time\".")}
          rows={[
            { name: "value / defaultValue", type: "string", default: '""', description: tr("\"YYYY-MM-DDTHH:mm\"(seconds면 초까지). 둘 다 채워야 값이 됩니다.", "\"YYYY-MM-DDTHH:mm\" (with seconds when set). Both halves must be filled.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("허용된 일시가 될 때마다, 한쪽을 지우면 \"\".", "Called with each allowed moment, \"\" when a half is cleared.") },
            { name: "min / max", type: "string", description: tr("\"YYYY-MM-DDTHH:mm\". 그 날에는 시간도 막습니다.", "\"YYYY-MM-DDTHH:mm\". On those days the times are bounded too.") },
            { name: "isDateDisabled / isTimeDisabled", type: "(date) => boolean / (time, date) => boolean", description: tr("고를 수 없는 날·시간.", "Days and times that can't be chosen.") },
            { name: "defaultTime", type: "string", description: tr("시간이 비었을 때 날짜를 고르면 채울 시간.", "The time filled in when a day is picked while the time is empty.") },
            { name: "step / seconds / hourCycle", type: tr("TimePicker와 같음", "as TimePicker"), description: tr("시간 쪽 설정.", "The time half's settings.") },
            { name: "locale / weekStartsOn / months", type: tr("DatePicker와 같음", "as DatePicker"), description: tr("날짜 쪽 설정.", "The date half's settings.") },
            { name: "name / form / required / disabled / readOnly / size", type: "", description: tr("숨은 input으로 값 제출, 두 입력에 함께 적용.", "Submits the value through a hidden input; applied to both inputs.") },
            { name: "dateLabel / timeLabel", type: "string", default: tr('"날짜" / "시간"', '"Date" / "Time"'), description: tr("두 입력의 이름.", "Accessible names of the two inputs.") },
            { name: "missingDateMessage / missingTimeMessage", type: "string", default: tr('"날짜도 입력하세요." / "시간도 입력하세요."', '"Enter a date too." / "Enter a time too."'), description: tr("한쪽만 채웠을 때의 오류.", "The error while only one half is filled.") },
            { name: "dateProps / timeProps", type: "Partial<DatePickerProps> / Partial<TimePickerProps>", description: tr("두 피커에 따로 줄 나머지 props.", "Anything else for either picker.") },
          ]}
        />
        <PropsTable
          title={tr("함수", "Functions")}
          rows={[
            { name: "parseTime", type: "(text, { seconds?, locale? }) => string | \"\" | null", description: tr("사람이 쓴 시간을 \"HH:mm\"로. 비면 \"\", 아니면 null.", "A time as people type it, as \"HH:mm\". \"\" for blank, null otherwise.") },
            { name: "formatTime", type: "(time, { locale?, hourCycle?, seconds? }) => string", description: tr("locale 표기로(\"오후 9:30\", \"9:30 PM\").", "In the locale's writing (\"오후 9:30\", \"9:30 PM\").") },
            { name: "parseISOTime", type: "(text, seconds?) => string | null", description: tr("엄격한 \"HH:mm(:ss)\"만.", "Only a strict \"HH:mm(:ss)\".") },
            { name: "timeSlots", type: "(step, min?, max?, seconds?) => string[]", description: tr("자정부터 step분 간격의 시간 목록.", "Times every step minutes from midnight.") },
          ]}
        />
      </Props>
    </>
  );
}
