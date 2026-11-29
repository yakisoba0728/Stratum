import { useState, type CSSProperties } from "react";
import { Button, Meter, meterTone } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const PRESETS = {
  none: { label: "없음 (강조색)", low: undefined, high: undefined, optimum: undefined },
  lowGood: { label: "낮을수록 좋음 (사용량)", low: 60, high: 85, optimum: 0 },
  highGood: { label: "높을수록 좋음 (배터리)", low: 20, high: 50, optimum: 100 },
  middle: { label: "가운데가 좋음", low: 30, high: 70, optimum: 50 },
} as const;
type Preset = keyof typeof PRESETS;

const controls = {
  variant: ctl.radio("variant", ["linear", "circle"], "linear"),
  value: ctl.number("value", 72, { min: 0, max: 100, step: 1 }),
  thresholds: ctl.select("low · high · optimum", (Object.keys(PRESETS) as Preset[]).map((k) => ({ value: k, label: PRESETS[k].label })), "lowGood"),
  label: ctl.text("label", "저장 공간"),
  valueText: ctl.bool("valueText", false, { description: "\"36 GB / 50 GB\"처럼 값을 글로 씁니다(기본은 퍼센트)." }),
  showValue: ctl.bool("showValue", true),
  rtl: rtlControl,
};

const gb = (v: number) => `${Math.round(v / 2)} GB / 50 GB`;

function StorageExample() {
  const [used, setUsed] = useState(18);
  return (
    <div className="grid w-full max-w-md gap-4">
      <Meter label="저장 공간" value={used} max={50} low={30} high={45} optimum={0} valueText={(v) => `${v} GB / 50 GB`} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={used === 0} onClick={() => setUsed((u) => Math.max(0, u - 10))}>10 GB 비우기</Button>
        <Button size="sm" variant="secondary" disabled={used === 50} onClick={() => setUsed((u) => Math.min(50, u + 10))}>10 GB 올리기</Button>
      </div>
    </div>
  );
}

const STRENGTH = ["매우 약함", "약함", "보통", "강함", "매우 강함"];

export default function MeterPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="진행 중인 작업이 아니라 정해진 범위 안의 양이라 role=&quot;meter&quot;입니다. 톤은 HTML <meter>의 규칙대로: optimum이 있는 구역이면 success, 한 구역 떨어지면 warning, 두 구역이면 danger."
        render={(v) => {
          const p = PRESETS[v.thresholds as Preset];
          return (
            <Dir rtl={v.rtl}>
              <div className={v.variant === "linear" ? "w-full max-w-sm" : undefined}>
                <Meter
                  variant={v.variant}
                  value={v.value}
                  low={p.low}
                  high={p.high}
                  optimum={p.optimum}
                  label={v.label || undefined}
                  aria-label={v.label ? undefined : "저장 공간"}
                  valueText={v.valueText ? gb : undefined}
                  showValue={v.showValue}
                />
              </div>
            </Dir>
          );
        }}
        code={(v) => {
          const p = PRESETS[v.thresholds as Preset];
          return snippet(["Meter"], dirCode(v.rtl, jsx("Meter", {
            variant: unless(v.variant, "linear"), label: v.label || undefined, "aria-label": v.label ? undefined : "저장 공간", value: v.value,
            low: p.low, high: p.high, optimum: p.optimum,
            valueText: v.valueText ? raw("(v) => `${Math.round(v / 2)} GB / 50 GB`") : undefined,
            showValue: v.showValue ? undefined : raw("false"),
          })));
        }}
      />

      <Examples>
        <Example
          title="저장 공간"
          description="valueText는 보이는 값이자 aria-valuetext입니다. 색만으로 상태를 말하지 않도록 글자가 함께 바뀝니다."
          code={`<Meter
  label="저장 공간"
  value={used}
  max={50}
  low={30}
  high={45}
  optimum={0}
  valueText={(v) => \`\${v} GB / 50 GB\`}
/>`}
        >
          <StorageExample />
        </Example>

        <Example
          title="비밀번호 강도"
          description="높을수록 좋은 값: optimum을 최댓값에 둡니다. 낮은 구역은 danger, 가운데는 warning, 높은 구역은 success."
          code={`<Meter
  label="비밀번호 강도"
  value={2}
  max={4}
  low={2}
  high={3}
  optimum={4}
  valueText={(v) => ["매우 약함", "약함", "보통", "강함", "매우 강함"][v]}
/>`}
        >
          <div className="grid w-full max-w-sm gap-4">
            {[1, 2, 4].map((n) => (
              <Meter key={n} label="비밀번호 강도" value={n} max={4} low={2} high={3} optimum={4} valueText={(v) => STRENGTH[v] ?? ""} />
            ))}
          </div>
        </Example>

        <Example
          title="원형"
          description="variant=&quot;circle&quot;은 Progress 원형과 같은 고리에 값을 가운데 둡니다. 크기는 --meter-size(기본 56px)."
          code={`<Meter variant="circle" label="배터리" value={64} low={20} high={50} optimum={100} />
<Meter variant="circle" label="알림 발송" value={8200} max={10000} low={7000} high={9500} optimum={0} />
<Meter variant="circle" aria-label="CPU" value={23} showValue={false} style={{ "--meter-size": "40px" }} />`}
        >
          <div className="flex flex-wrap items-start justify-center gap-8">
            <Meter variant="circle" label="배터리" value={64} low={20} high={50} optimum={100} />
            <Meter variant="circle" label="알림 발송" value={8200} max={10000} low={7000} high={9500} optimum={0} />
            <Meter variant="circle" aria-label="CPU" value={23} showValue={false} style={{ "--meter-size": "40px" } as CSSProperties} />
          </div>
        </Example>

        <Example
          title="meterTone: 같은 규칙을 다른 곳에"
          description="React가 없는 곳(서버 컴포넌트, 표의 배지 색)에서도 같은 톤을 고릅니다."
          code={`import { meterTone } from "@yakihyuk0728/stratum-ui";

meterTone(92, { low: 60, high: 85, optimum: 0 }); // "danger"
meterTone(70, { low: 60, high: 85, optimum: 0 }); // "warning"
meterTone(30, { low: 60, high: 85, optimum: 0 }); // "success"
meterTone(30);                                     // "neutral" (low·high 없음)`}
        >
          <ul className="grid gap-1 font-mono text-sm">
            {[92, 70, 30].map((n) => <li key={n}>meterTone({n}) → "{meterTone(n, { low: 60, high: 85, optimum: 0 })}"</li>)}
          </ul>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Meter"
          note="네이티브 속성은 바깥 <div>로 가고, aria-label·aria-labelledby·aria-describedby는 role=&quot;meter&quot; 요소로 갑니다. label이 없으면 aria-label이나 aria-labelledby로 이름을 주세요."
          rows={[
            { name: "value", type: "number", required: true, description: "값. min–max로 잘립니다." },
            { name: "min", type: "number", default: "0", description: "최솟값." },
            { name: "max", type: "number", default: "100", description: "최댓값(min보다 커야 합니다)." },
            { name: "low", type: "number", description: "낮은 구역의 위쪽 끝(<meter low>)." },
            { name: "high", type: "number", description: "높은 구역의 아래쪽 끝(<meter high>)." },
            { name: "optimum", type: "number", default: "(min + max) / 2", description: "가장 좋은 값. 그 구역이면 success, 한 구역 떨어지면 warning, 두 구역이면 danger. low·high가 없으면 강조색." },
            { name: "label", type: "ReactNode", description: "보이는 이름(막대 위, 원형은 아래)." },
            { name: "valueText", type: "string | ((value, ratio) => string)", default: "퍼센트(\"37%\")", description: "값을 글로: 보이는 값이자 aria-valuetext." },
            { name: "showValue", type: "boolean", default: "label이 있거나 원형이면 true", description: "값 글자를 보입니다." },
            { name: "variant", type: '"linear" | "circle"', default: '"linear"', description: "막대 또는 가운데 값이 있는 고리." },
            { name: "locale", type: "string", default: '"ko-KR"', description: "기본 퍼센트의 로캘." },
          ]}
        />
        <PropsTable
          title="meterTone(value, range?)"
          note="React 없는 순수 함수라 서버에서도 부릅니다."
          rows={[
            { name: "value", type: "number", required: true, description: "판정할 값." },
            { name: "range", type: "{ min?, max?, low?, high?, optimum? }", description: "Meter와 같은 기준(MeterRange)." },
            { name: "(반환)", type: '"success" | "warning" | "danger" | "neutral"', description: "low·high가 없으면 \"neutral\"." },
          ]}
        />
      </Props>
    </>
  );
}
