import { useState } from "react";
import { Button, Field, NumberInput, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  min: ctl.number("min", 5, { min: -100, max: 100 }),
  max: ctl.number("max", 100, { min: 0, max: 1000 }),
  step: ctl.select("step", ["0.5", "1", "5", "10"], "5"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  suffix: ctl.text("suffix", "개"),
  prefix: ctl.text("prefix", ""),
  required: ctl.bool("required"),
  disabled: ctl.bool("disabled"),
  readOnly: ctl.bool("readOnly"),
};
type V = { [K in keyof typeof controls]: (typeof controls)[K]["default"] };

function Demo(v: V) {
  const [n, setN] = useState<number | null>(20);
  return (
    <div className="grid w-full max-w-xs gap-2">
      <Field label="하루 알림 한도" description={`${v.min}에서 ${v.max}까지, ${v.step}씩 바뀝니다.`} required={v.required} disabled={v.disabled}>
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

const PRICE = 12000;

function SeatsExample() {
  const [seats, setSeats] = useState<number | null>(5);
  const total = (seats ?? 0) * PRICE;
  return (
    <div className="grid w-full max-w-xs gap-3">
      <Field label="좌석 수" description="좌석당 월 ₩12,000">
        <NumberInput value={seats} onValueChange={setSeats} min={1} max={200} suffix="석" />
      </Field>
      <p className="flex items-baseline justify-between border-t pt-3">
        <span className="text-sm text-text-hint">월 결제 금액</span>
        <strong className="tabular-nums text-title">₩{total.toLocaleString("ko-KR")}</strong>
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
        toast(`작업 시간 ${new FormData(e.currentTarget).get("hours")}시간을 기록했습니다`, { tone: "success" });
      }}
    >
      <Field label="작업 시간" required description="0.5시간 단위, 하루 최대 12시간">
        <NumberInput name="hours" min={0.5} max={12} step={0.5} suffix="시간" rangeMessage={(min, max) => `${min}시간에서 ${max}시간 사이로 적으세요.`} />
      </Field>
      <Button type="submit" className="justify-self-start">기록</Button>
    </form>
  );
}

export default function NumberInputPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="스테퍼를 누르고 있으면 빨라지며 반복합니다. ↑/↓(Shift는 10배), Home/End로 최소·최대."
        render={(v) => <Demo {...v} />}
        code={(v) =>
          snippet(["Field", "NumberInput"], `const [count, setCount] = useState<number | null>(20);\n\n${jsx("Field", { label: "하루 알림 한도", required: v.required, disabled: v.disabled }, jsx("NumberInput", {
            value: raw("count"), onValueChange: raw("setCount"), min: v.min, max: v.max, step: unless(Number(v.step), 1),
            size: unless(v.size, "md"), prefix: v.prefix || undefined, suffix: v.suffix || undefined, readOnly: v.readOnly,
          }))}`)
        }
      />

      <Examples>
        <Example
          title="좌석 수와 결제 금액"
          description="제어 컴포넌트로 두면 값이 바뀔 때마다 합계가 따라옵니다. 칸을 비우면 onValueChange가 null을 줍니다."
          code={`const [seats, setSeats] = useState<number | null>(5);

<Field label="좌석 수" description="좌석당 월 ₩12,000">
  <NumberInput value={seats} onValueChange={setSeats} min={1} max={200} suffix="석" />
</Field>
<strong>₩{((seats ?? 0) * 12000).toLocaleString("ko-KR")}</strong>`}
        >
          <SeatsExample />
        </Example>

        <Example
          title="소수 단계와 범위 메시지"
          description="step이 소수면 쉼표도 소수점으로 읽습니다(1,5 → 1.5). 범위를 벗어난 값을 넣고 '기록'을 누르면 rangeMessage가 칸 아래에 보입니다."
          code={`<form onSubmit={save}>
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
</form>`}
        >
          <HoursExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="NumberInput"
          note="Input의 props(type·value·defaultValue·min·max·step 제외)와 네이티브 <input> 속성을 받습니다. 입력 요소의 역할은 spinbutton입니다."
          rows={[
            { name: "value", type: "number | null", description: "제어 값. 빈 칸은 null." },
            { name: "defaultValue", type: "number | null", default: "null", description: "비제어 첫 값. 폼 reset이 이 값으로 돌립니다." },
            { name: "onValueChange", type: "(value: number | null) => void", description: "입력이나 스테퍼로 바뀔 때마다. 숫자가 아니면 null." },
            { name: "min", type: "number", description: "최솟값. 스테퍼가 여기서 멈추고, 벗어나면 제약 오류." },
            { name: "max", type: "number", description: "최댓값." },
            { name: "step", type: "number", default: "1", description: "스테퍼·화살표 한 번의 크기. 소수 자릿수를 지킵니다(2.5 + 1 = 3.5)." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "높이." },
            { name: "prefix / suffix", type: "ReactNode", description: "칸 안 앞뒤 표시." },
            { name: "decrementLabel", type: "string", default: '"줄이기"', description: "빼기 버튼의 이름." },
            { name: "incrementLabel", type: "string", default: '"늘리기"', description: "더하기 버튼의 이름." },
            { name: "rangeMessage", type: "(min?: number, max?: number) => string", default: '"…에서 … 사이로 입력하세요."', description: "범위 밖이거나 숫자가 아닐 때의 제약 메시지." },
          ]}
        />
      </Props>
    </>
  );
}
