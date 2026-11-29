import { useState } from "react";
import { Button, Field, Slider, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const FORMATS = {
  none: undefined,
  percent: (n: number) => `${n}%`,
  won: (n: number) => `₩${n.toLocaleString("ko-KR")}`,
} as const;
const FORMAT_CODE = { none: undefined, percent: "(v) => `${v}%`", won: '(v) => `₩${v.toLocaleString("ko-KR")}`' } as const;

const controls = {
  mode: ctl.radio("값", [{ value: "single", label: "하나" }, { value: "range", label: "범위" }], "single"),
  min: ctl.number("min", 0, { min: -100, max: 100 }),
  max: ctl.number("max", 100, { min: 1, max: 1000 }),
  step: ctl.number("step", 5, { min: 1, max: 50 }),
  format: ctl.select("format", [{ value: "none", label: "없음" }, { value: "percent", label: "40%" }, { value: "won", label: "₩40" }], "percent"),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  marks: ctl.bool("marks (step마다 눈금)"),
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
    <Field label={v.mode === "range" ? "가격 범위" : "음량"} disabled={v.disabled} className={v.orientation === "vertical" ? "" : "w-full max-w-sm"}>
      {v.mode === "range"
        ? <Slider {...common} defaultValue={[at(v, 0.2), at(v, 0.7)]} thumbLabels={["최소 가격", "최대 가격"]} />
        : <Slider {...common} defaultValue={at(v, 0.4)} />}
    </Field>
  );
}

function VolumeExample() {
  const [volume, setVolume] = useState(60);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label="알림음 크기">
        <Slider value={volume} onValueChange={setVolume} onValueCommit={(v) => toast(`알림음을 ${v}%로 저장했습니다`)} format={(v) => `${v}%`} />
      </Field>
      <p className="font-mono text-xs text-text-hint">value: {volume}</p>
    </div>
  );
}

const won = (v: number) => `₩${v.toLocaleString("ko-KR")}`;

function PriceExample() {
  const [price, setPrice] = useState<[number, number]>([20000, 60000]);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label="월 요금">
        <Slider value={price} onValueChange={setPrice} min={0} max={100000} step={1000} format={won} thumbLabels={["최소", "최대"]} />
      </Field>
      <p className="text-sm text-text-hint">{won(price[0])} ~ {won(price[1])} 사이 요금제 3개</p>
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
        toast(`${from}시부터 ${to}시까지 알림을 끕니다`, { tone: "success" });
      }}
    >
      <Field label="방해 금지 시간" description="이 시간에는 푸시 알림을 보내지 않습니다.">
        <Slider
          name="hours"
          defaultValue={[22, 24]}
          min={0}
          max={24}
          marks={[0, 6, 12, 18, 24].map((h) => ({ value: h, label: `${h}시` }))}
          thumbLabels={["시작", "끝"]}
          format={(v) => `${v}시`}
        />
      </Field>
      <div className="flex gap-2">
        <Button type="submit">저장</Button>
        <Button type="reset" variant="secondary">되돌리기</Button>
      </div>
    </form>
  );
}

export default function SliderPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="네이티브 range 입력 위에 그려, 키보드·스크린리더·폼 제출이 그대로입니다. 트랙을 누르면 가까운 손잡이가 미끄러져 옵니다. RTL에서는 오른쪽이 최솟값이고 ←/→도 뒤집힙니다."
        render={(v) => <Dir rtl={v.rtl}><Demo key={`${v.mode}${v.min}${v.max}${v.step}`} {...v} /></Dir>}
        code={(v) => {
          const range = v.mode === "range";
          return snippet(["Field", "Slider"], dirCode(v.rtl, jsx("Field", { label: range ? "가격 범위" : "음량", disabled: v.disabled }, jsx("Slider", {
            defaultValue: raw(range ? `[${at(v, 0.2)}, ${at(v, 0.7)}]` : String(at(v, 0.4))),
            min: unless(v.min, 0), max: unless(v.max, 100), step: unless(v.step, 1),
            format: FORMAT_CODE[v.format] ? raw(FORMAT_CODE[v.format]!) : undefined,
            orientation: unless(v.orientation, "horizontal"), marks: v.marks, bubble: v.bubble ? undefined : raw("false"),
            thumbLabels: range ? raw('["최소 가격", "최대 가격"]') : undefined,
          }))));
        }}
      />

      <Examples>
        <Example
          title="음량: 바뀌는 값과 확정된 값"
          description="onValueChange는 끄는 동안 계속, onValueCommit은 손을 뗄 때(키보드는 한 단계마다) 한 번 옵니다. 저장은 commit에서 합니다."
          code={`const [volume, setVolume] = useState(60);

<Field label="알림음 크기">
  <Slider
    value={volume}
    onValueChange={setVolume}
    onValueCommit={(v) => saveVolume(v)}
    format={(v) => \`\${v}%\`}
  />
</Field>`}
        >
          <VolumeExample />
        </Example>

        <Example
          title="가격 범위"
          description="값으로 [낮은, 높은]을 주면 손잡이가 둘인 범위 슬라이더가 됩니다. 두 손잡이는 서로를 넘지 않습니다."
          code={`const [price, setPrice] = useState<[number, number]>([20000, 60000]);
const won = (v: number) => \`₩\${v.toLocaleString("ko-KR")}\`;

<Field label="월 요금">
  <Slider value={price} onValueChange={setPrice} min={0} max={100000} step={1000} format={won} thumbLabels={["최소", "최대"]} />
</Field>`}
        >
          <PriceExample />
        </Example>

        <Example
          title="폼 안의 범위와 레이블 눈금"
          description="name을 주면 범위는 같은 이름으로 두 값을 보냅니다(FormData.getAll). 폼 reset은 처음 값으로 돌립니다."
          code={`<form onSubmit={(e) => { e.preventDefault(); const [from, to] = new FormData(e.currentTarget).getAll("hours"); }}>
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
</form>`}
        >
          <QuietHoursExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Slider"
          note="Slider<T extends number | [number, number]>. <div>의 속성을 받습니다. Field 안에 두면 레이블이 슬라이더 이름이 됩니다(밖에서는 aria-label)."
          rows={[
            { name: "value", type: "T", description: "숫자 하나, 또는 범위 [낮은, 높은](제어)." },
            { name: "defaultValue", type: "T", default: "min", description: "비제어 첫 값. 폼 reset이 이 값으로 돌립니다." },
            { name: "onValueChange", type: "(value: T) => void", description: "움직이는 동안 계속." },
            { name: "onValueCommit", type: "(value: T) => void", description: "포인터를 놓을 때(움직였다면), 키보드·보조 기술은 단계마다." },
            { name: "min", type: "number", default: "0", description: "최솟값." },
            { name: "max", type: "number", default: "100", description: "최댓값." },
            { name: "step", type: "number", default: "1", description: "단계." },
            { name: "pageStep", type: "number", default: "범위의 1/10", description: "PageUp/PageDown과 Shift+화살표의 단계." },
            { name: "name", type: "string", description: "폼에 보낼 이름(범위는 같은 이름으로 두 값)." },
            { name: "disabled", type: "boolean", description: "사용할 수 없음." },
            { name: "format", type: "(value: number) => string", description: "말풍선과 aria-valuetext의 글(\"40%\", \"₩12,000\")." },
            { name: "bubble", type: "boolean", default: "true", description: "포인터를 올리거나 끌거나 키보드 포커스 중에 값 말풍선." },
            { name: "marks", type: "boolean | (number | SliderMark)[]", description: "트랙 아래 눈금. true면 단계마다, 목록이면 그 값에({ value, label? })." },
            { name: "thumbLabels", type: "[string, string]", default: '["최솟값", "최댓값"]', description: "범위 두 손잡이의 이름(슬라이더 이름 뒤에 붙음)." },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "세로는 아래가 min. 높이를 주세요(기본 160px)." },
          ]}
        />
      </Props>
    </>
  );
}
