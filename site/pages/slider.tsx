import { useState } from "react";
import { Button, Field, Slider, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const FORMATS = {
  none: undefined,
  percent: (n: number) => `${n}%`,
  won: tr((n: number) => `₩${n.toLocaleString("ko-KR")}`, (n: number) => `$${n.toLocaleString("en-US")}`),
} as const;
const FORMAT_CODE = { none: undefined, percent: "(v) => `${v}%`", won: tr('(v) => `₩${v.toLocaleString("ko-KR")}`', '(v) => `$${v.toLocaleString("en-US")}`') } as const;

const controls = {
  mode: ctl.radio(tr("값", "Value"), [{ value: "single", label: tr("하나", "Single") }, { value: "range", label: tr("범위", "Range") }], "single"),
  min: ctl.number("min", 0, { min: -100, max: 100 }),
  max: ctl.number("max", 100, { min: 1, max: 1000 }),
  step: ctl.number("step", 5, { min: 1, max: 50 }),
  format: ctl.select("format", [{ value: "none", label: tr("없음", "None") }, { value: "percent", label: "40%" }, { value: "won", label: tr("₩40", "$40") }], "percent"),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  marks: ctl.bool(tr("marks (step마다 눈금)", "marks (a tick per step)")),
  bubble: ctl.bool("bubble", true),
  disabled: ctl.bool("disabled"),
  rtl: rtlControl,
};
type V = { [K in keyof typeof controls]: (typeof controls)[K]["default"] };

/** A spot p (0–1) along the track, on the step grid. */
const at = (v: V, p: number) => v.min + Math.round(((v.max - v.min) * p) / v.step) * v.step;

function Demo(v: V) {
  const common = {
    min: v.min, max: v.max, step: v.step, format: FORMATS[v.format], orientation: v.orientation, marks: v.marks, bubble: v.bubble,
  };
  return (
    <Field label={v.mode === "range" ? tr("가격 범위", "Price range") : tr("음량", "Volume")} disabled={v.disabled} className={v.orientation === "vertical" ? "" : "w-full max-w-sm"}>
      {v.mode === "range"
        ? <Slider {...common} defaultValue={[at(v, 0.2), at(v, 0.7)]} thumbLabels={tr(["최소 가격", "최대 가격"], ["Min price", "Max price"])} />
        : <Slider {...common} defaultValue={at(v, 0.4)} />}
    </Field>
  );
}

function VolumeExample() {
  const [volume, setVolume] = useState(60);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label={tr("알림음 크기", "Alert volume")}>
        <Slider value={volume} onValueChange={setVolume} onValueCommit={(v) => toast(tr(`알림음을 ${v}%로 저장했습니다`, `Alert volume saved at ${v}%`))} format={(v) => `${v}%`} />
      </Field>
      <p className="font-mono text-xs text-text-hint">value: {volume}</p>
    </div>
  );
}

// Korean: won, 0–100,000 in steps of 1,000. English: dollars, 0–100.
const won = tr((v: number) => `₩${v.toLocaleString("ko-KR")}`, (v: number) => `$${v.toLocaleString("en-US")}`);
const PRICE = tr({ max: 100000, step: 1000, start: [20000, 60000] as [number, number] }, { max: 100, step: 1, start: [20, 60] as [number, number] });

function PriceExample() {
  const [price, setPrice] = useState<[number, number]>(PRICE.start);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label={tr("월 요금", "Monthly price")}>
        <Slider value={price} onValueChange={setPrice} min={0} max={PRICE.max} step={PRICE.step} format={won} thumbLabels={tr(["최소", "최대"], ["Min", "Max"])} />
      </Field>
      <p className="text-sm text-text-hint">{tr(<>{won(price[0])} ~ {won(price[1])} 사이 요금제 3개</>, <>3 plans between {won(price[0])} and {won(price[1])}</>)}</p>
    </div>
  );
}

function QuietHoursExample() {
  return (
    <form
      className="grid w-full max-w-md gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const [from, to] = new FormData(e.currentTarget).getAll("hours");
        toast(tr(`${from}시부터 ${to}시까지 알림을 끕니다`, `Notifications muted from ${from}:00 to ${to}:00`), { tone: "success" });
      }}
    >
      <Field label={tr("방해 금지 시간", "Quiet hours")} description={tr("이 시간에는 푸시 알림을 보내지 않습니다.", "No push notifications during these hours.")}>
        <Slider
          name="hours"
          defaultValue={[22, 24]}
          min={0}
          max={24}
          marks={[0, 6, 12, 18, 24].map((h) => ({ value: h, label: tr(`${h}시`, `${h}:00`) }))}
          thumbLabels={tr(["시작", "끝"], ["Start", "End"])}
          format={(v) => tr(`${v}시`, `${v}:00`)}
        />
      </Field>
      <div className="flex gap-2">
        <Button type="submit">{tr("저장", "Save")}</Button>
        <Button type="reset" variant="secondary">{tr("되돌리기", "Reset")}</Button>
      </div>
    </form>
  );
}

export default function SliderPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("트랙을 눌러 보세요. 가까운 손잡이가 옵니다.", "Click the track. The nearest thumb jumps there.")}
        render={(v) => <Dir rtl={v.rtl}><Demo key={`${v.mode}${v.min}${v.max}${v.step}`} {...v} /></Dir>}
        code={(v) => {
          const range = v.mode === "range";
          return snippet(["Field", "Slider"], dirCode(v.rtl, jsx("Field", { label: range ? tr("가격 범위", "Price range") : tr("음량", "Volume"), disabled: v.disabled }, jsx("Slider", {
            defaultValue: raw(range ? `[${at(v, 0.2)}, ${at(v, 0.7)}]` : String(at(v, 0.4))),
            min: unless(v.min, 0), max: unless(v.max, 100), step: unless(v.step, 1),
            format: FORMAT_CODE[v.format] ? raw(FORMAT_CODE[v.format]!) : undefined,
            orientation: unless(v.orientation, "horizontal"), marks: v.marks, bubble: v.bubble ? undefined : raw("false"),
            thumbLabels: range ? raw(tr('["최소 가격", "최대 가격"]', '["Min price", "Max price"]')) : undefined,
          }))));
        }}
      />

      <Examples>
        <Example
          title={tr("음량: 바뀌는 값과 확정된 값", "Volume: live and committed values")}
          description={tr("저장은 손을 뗄 때 오는 onValueCommit에서.", "Save in onValueCommit, which fires on release.")}
          code={tr(`const [volume, setVolume] = useState(60);

<Field label="알림음 크기">
  <Slider
    value={volume}
    onValueChange={setVolume}
    onValueCommit={(v) => saveVolume(v)}
    format={(v) => \`\${v}%\`}
  />
</Field>`, `const [volume, setVolume] = useState(60);

<Field label="Alert volume">
  <Slider
    value={volume}
    onValueChange={setVolume}
    onValueCommit={(v) => saveVolume(v)}
    format={(v) => \`\${v}%\`}
  />
</Field>`)}
        >
          <VolumeExample />
        </Example>

        <Example
          title={tr("가격 범위", "Price range")}
          description={tr("[낮은, 높은]을 주면 손잡이가 둘이 됩니다.", "Pass [low, high] for two thumbs.")}
          code={tr(`const [price, setPrice] = useState<[number, number]>([20000, 60000]);
const won = (v: number) => \`₩\${v.toLocaleString("ko-KR")}\`;

<Field label="월 요금">
  <Slider value={price} onValueChange={setPrice} min={0} max={100000} step={1000} format={won} thumbLabels={["최소", "최대"]} />
</Field>`, `const [price, setPrice] = useState<[number, number]>([20, 60]);
const usd = (v: number) => \`$\${v.toLocaleString("en-US")}\`;

<Field label="Monthly price">
  <Slider value={price} onValueChange={setPrice} min={0} max={100} format={usd} thumbLabels={["Min", "Max"]} />
</Field>`)}
        >
          <PriceExample />
        </Example>

        <Example
          title={tr("폼 안의 범위와 레이블 눈금", "A range in a form, with labeled marks")}
          description={tr("범위는 같은 name으로 두 값을 보냅니다(FormData.getAll).", "A range submits two values under one name (FormData.getAll).")}
          code={tr(`<form onSubmit={(e) => { e.preventDefault(); const [from, to] = new FormData(e.currentTarget).getAll("hours"); }}>
  <Field label="방해 금지 시간" description="이 시간에는 푸시 알림을 보내지 않습니다.">
    <Slider
      name="hours"
      defaultValue={[22, 24]}
      min={0}
      max={24}
      marks={[0, 6, 12, 18, 24].map((h) => ({ value: h, label: \`\${h}시\` }))}
      thumbLabels={["시작", "끝"]}
      format={(v) => \`\${v}시\`}
    />
  </Field>
  <Button type="submit">저장</Button>
  <Button type="reset" variant="secondary">되돌리기</Button>
</form>`, `<form onSubmit={(e) => { e.preventDefault(); const [from, to] = new FormData(e.currentTarget).getAll("hours"); }}>
  <Field label="Quiet hours" description="No push notifications during these hours.">
    <Slider
      name="hours"
      defaultValue={[22, 24]}
      min={0}
      max={24}
      marks={[0, 6, 12, 18, 24].map((h) => ({ value: h, label: \`\${h}:00\` }))}
      thumbLabels={["Start", "End"]}
      format={(v) => \`\${v}:00\`}
    />
  </Field>
  <Button type="submit">Save</Button>
  <Button type="reset" variant="secondary">Reset</Button>
</form>`)}
        >
          <QuietHoursExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Slider"
          note={tr("Slider<T extends number | [number, number]>. <div> 속성을 받고, Field 안에서는 레이블이 이름이 됩니다.", "Slider<T extends number | [number, number]>. Accepts <div> props; inside a Field, the label becomes its name.")}
          rows={[
            { name: "value", type: "T", description: tr("숫자 하나, 또는 범위 [낮은, 높은](제어).", "A number, or a range [low, high] (controlled).") },
            { name: "defaultValue", type: "T", default: "min", description: tr("비제어 첫 값. 폼 reset이 이 값으로 돌립니다.", "Uncontrolled initial value. A form reset restores it.") },
            { name: "onValueChange", type: "(value: T) => void", description: tr("움직이는 동안 계속.", "Called continuously while moving.") },
            { name: "onValueCommit", type: "(value: T) => void", description: tr("포인터를 놓을 때. 키보드는 단계마다.", "Called on pointer release, or on each keyboard step.") },
            { name: "min", type: "number", default: "0", description: tr("최솟값.", "Minimum value.") },
            { name: "max", type: "number", default: "100", description: tr("최댓값.", "Maximum value.") },
            { name: "step", type: "number", default: "1", description: tr("단계.", "Step.") },
            { name: "pageStep", type: "number", default: tr("범위의 1/10", "1/10 of the range"), description: tr("PageUp/PageDown과 Shift+화살표의 단계.", "The step for PageUp/PageDown and Shift+arrows.") },
            { name: "name", type: "string", description: tr("폼에 보낼 이름(범위는 같은 이름으로 두 값).", "The form field name (a range submits two values under it).") },
            { name: "disabled", type: "boolean", description: tr("사용할 수 없음.", "Disabled.") },
            { name: "format", type: "(value: number) => string", description: tr("말풍선과 aria-valuetext의 글(\"40%\", \"₩12,000\").", "The text for the bubble and aria-valuetext (\"40%\", \"$12\").") },
            { name: "bubble", type: "boolean", default: "true", description: tr("값 말풍선. 끌거나 포커스할 때 보입니다.", "The value bubble. Shown while dragging or focused.") },
            { name: "marks", type: "boolean | (number | SliderMark)[]", description: tr("트랙 아래 눈금. true면 단계마다, 목록({ value, label? })이면 그 값에.", "Ticks under the track. true: one per step; a list ({ value, label? }): at those values.") },
            { name: "thumbLabels", type: "[string, string]", default: tr('["최솟값", "최댓값"]', '["Minimum", "Maximum"]'), description: tr("범위 두 손잡이의 이름(슬라이더 이름 뒤에 붙음).", "Names for a range's two thumbs (appended to the slider's name).") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("세로는 아래가 min. 높이를 주세요(기본 160px).", "Vertical puts min at the bottom. Give it a height (160px by default).") },
          ]}
        />
      </Props>
    </>
  );
}
