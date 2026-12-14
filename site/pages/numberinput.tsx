import { useState } from "react";
import { Button, Field, NumberInput, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  min: ctl.number("min", 5, { min: -100, max: 100 }),
  max: ctl.number("max", 100, { min: 0, max: 1000 }),
  step: ctl.select("step", ["0.5", "1", "5", "10"], "5"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  suffix: ctl.text("suffix", tr("개", "per day")),
  prefix: ctl.text("prefix", ""),
  required: ctl.bool("required"),
  disabled: ctl.bool("disabled"),
  readOnly: ctl.bool("readOnly"),
};
type V = { [K in keyof typeof controls]: (typeof controls)[K]["default"] };

const DAILY = tr("하루 알림 한도", "Daily notification limit");

function Demo(v: V) {
  const [n, setN] = useState<number | null>(20);
  return (
    <div className="grid w-full max-w-xs gap-2">
      <Field label={DAILY} description={tr(`${v.min}에서 ${v.max}까지, ${v.step}씩 바뀝니다.`, `${v.min} to ${v.max}, in steps of ${v.step}.`)} required={v.required} disabled={v.disabled}>
        <NumberInput
          value={n}
          onValueChange={setN}
          min={v.min}
          max={v.max}
          step={Number(v.step)}
          size={v.size}
          prefix={v.prefix || undefined}
          suffix={v.suffix || undefined}
          readOnly={v.readOnly}
        />
      </Field>
      <p className="font-mono text-xs text-text-hint" aria-live="polite">value: {n === null ? "null" : n}</p>
    </div>
  );
}

const PRICE = tr(12000, 12);
const SEATS = tr("좌석 수", "Seats");
const PER_SEAT = tr("좌석당 월 ₩12,000", "$12 per seat per month");
const SEAT_SUFFIX = tr("석", "seats");
const money = (n: number) => tr(`₩${n.toLocaleString("ko-KR")}`, `$${n.toLocaleString("en-US")}`);

function SeatsExample() {
  const [seats, setSeats] = useState<number | null>(5);
  const total = (seats ?? 0) * PRICE;
  return (
    <div className="grid w-full max-w-xs gap-3">
      <Field label={SEATS} description={PER_SEAT}>
        <NumberInput value={seats} onValueChange={setSeats} min={1} max={200} suffix={SEAT_SUFFIX} />
      </Field>
      <p className="flex items-baseline justify-between border-t pt-3">
        <span className="text-sm text-text-hint">{tr("월 결제 금액", "Monthly total")}</span>
        <strong className="tabular-nums text-title">{money(total)}</strong>
      </p>
    </div>
  );
}

function HoursExample() {
  return (
    <form
      className="grid w-full max-w-xs gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const hours = new FormData(e.currentTarget).get("hours");
        toast(tr(`작업 시간 ${hours}시간을 기록했습니다`, `Logged ${hours} ${hours === "1" ? "hour" : "hours"}`), { tone: "success" });
      }}
    >
      <Field label={tr("작업 시간", "Hours worked")} required description={tr("0.5시간 단위, 하루 최대 12시간", "In half hours, up to 12 a day")}>
        <NumberInput name="hours" min={0.5} max={12} step={0.5} suffix={tr("시간", "hours")} rangeMessage={(min, max) => tr(`${min}시간에서 ${max}시간 사이로 적으세요.`, `Enter between ${min} and ${max} hours.`)} />
      </Field>
      <Button type="submit" className="justify-self-start">{tr("기록", "Log")}</Button>
    </form>
  );
}

export default function NumberInputPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("스테퍼를 꾹 눌러 보세요. Shift+↑/↓는 10배씩.", "Press and hold a stepper. Shift+↑/↓ steps 10× as far.")}
        render={(v) => <Demo {...v} />}
        code={(v) =>
          snippet(["Field", "NumberInput"], `const [count, setCount] = useState<number | null>(20);\n\n${jsx("Field", { label: DAILY, required: v.required, disabled: v.disabled }, jsx("NumberInput", {
            value: raw("count"), onValueChange: raw("setCount"), min: v.min, max: v.max, step: unless(Number(v.step), 1),
            size: unless(v.size, "md"), prefix: v.prefix || undefined, suffix: v.suffix || undefined, readOnly: v.readOnly,
          }))}`)
        }
      />

      <Examples>
        <Example
          title={tr("좌석 수와 결제 금액", "Seats and the monthly total")}
          description={tr("칸을 비우면 onValueChange가 null을 줍니다.", "Clearing the field calls onValueChange with null.")}
          code={tr(`const [seats, setSeats] = useState<number | null>(5);

<Field label="좌석 수" description="좌석당 월 ₩12,000">
  <NumberInput value={seats} onValueChange={setSeats} min={1} max={200} suffix="석" />
</Field>
<strong>₩{((seats ?? 0) * 12000).toLocaleString("ko-KR")}</strong>`, `const [seats, setSeats] = useState<number | null>(5);

<Field label="Seats" description="$12 per seat per month">
  <NumberInput value={seats} onValueChange={setSeats} min={1} max={200} suffix="seats" />
</Field>
<strong>\${((seats ?? 0) * 12).toLocaleString("en-US")}</strong>`)}
        >
          <SeatsExample />
        </Example>

        <Example
          title={tr("소수 단계와 범위 메시지", "Decimal steps and a range message")}
          description={tr("소수 단계에서는 쉼표도 소수점으로 읽습니다(1,5 → 1.5). 범위 밖 값을 넣고 기록을 눌러 보세요.", "With a decimal step, a comma reads as a decimal point too (1,5 → 1.5). Enter a value out of range and press Log.")}
          code={tr(`<form onSubmit={save}>
  <Field label="작업 시간" required description="0.5시간 단위, 하루 최대 12시간">
    <NumberInput
      name="hours"
      min={0.5}
      max={12}
      step={0.5}
      suffix="시간"
      rangeMessage={(min, max) => \`\${min}시간에서 \${max}시간 사이로 적으세요.\`}
    />
  </Field>
  <Button type="submit">기록</Button>
</form>`, `<form onSubmit={save}>
  <Field label="Hours worked" required description="In half hours, up to 12 a day">
    <NumberInput
      name="hours"
      min={0.5}
      max={12}
      step={0.5}
      suffix="hours"
      rangeMessage={(min, max) => \`Enter between \${min} and \${max} hours.\`}
    />
  </Field>
  <Button type="submit">Log</Button>
</form>`)}
        >
          <HoursExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="NumberInput"
          note={tr("Input의 props와 네이티브 <input> 속성을 받습니다. 역할은 spinbutton입니다. 입력은 LocaleProvider의 locale(없으면 ko-KR)대로 자릿수 구분 기호를 받고(ko·en 1,234.5, de 1.234,5) 칸을 떠나면 1234.5로 바뀝니다. 폼에는 늘 이 숫자가 갑니다.", "Takes Input's props and native <input> attributes. Its role is spinbutton. Typing takes digit grouping in the LocaleProvider's locale (ko-KR without one): 1,234.5 in ko and en, 1.234,5 in de. Leaving the field turns it into 1234.5, and the form always gets that number.")}
          rows={[
            { name: "value", type: "number | null", description: tr("제어 값. 빈 칸은 null.", "The controlled value. null when empty.") },
            { name: "defaultValue", type: "number | null", default: "null", description: tr("비제어 첫 값. 폼 reset이 이 값으로 돌립니다.", "The uncontrolled initial value. A form reset restores it.") },
            { name: "onValueChange", type: "(value: number | null) => void", description: tr("입력이나 스테퍼로 바뀔 때마다. 숫자가 아니면 null.", "Called on every change from typing or the steppers. null when it's not a number.") },
            { name: "min", type: "number", description: tr("최솟값. 스테퍼가 여기서 멈추고, 벗어나면 제약 오류.", "The minimum. Steppers stop here; going past is a constraint error.") },
            { name: "max", type: "number", description: tr("최댓값.", "The maximum.") },
            { name: "step", type: "number", default: "1", description: tr("한 번에 바뀌는 크기. 소수 자릿수를 지킵니다.", "How far one step goes. Keeps its decimal places.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("높이.", "The height.") },
            { name: "prefix / suffix", type: "ReactNode", description: tr("칸 안 앞뒤 표시.", "Shown inside, before or after the number.") },
            { name: "decrementLabel", type: "string", default: tr('"줄이기"', '"Decrease"'), description: tr("빼기 버튼의 이름.", "The minus button's name.") },
            { name: "incrementLabel", type: "string", default: tr('"늘리기"', '"Increase"'), description: tr("더하기 버튼의 이름.", "The plus button's name.") },
            { name: "rangeMessage", type: "(min?: number, max?: number) => string", default: tr('"…에서 … 사이로 입력하세요."', '"Enter a number from … to …."'), description: tr("범위 밖이거나 숫자가 아닐 때의 제약 메시지.", "The constraint message when out of range or not a number.") },
          ]}
        />
      </Props>
    </>
  );
}
