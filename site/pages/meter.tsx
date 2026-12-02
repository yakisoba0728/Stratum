import { useState, type CSSProperties } from "react";
import { Button, Meter, meterTone } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const PRESETS = {
  none: { label: tr("없음 (강조색)", "None (accent)"), low: undefined, high: undefined, optimum: undefined },
  lowGood: { label: tr("낮을수록 좋음 (사용량)", "Lower is better (usage)"), low: 60, high: 85, optimum: 0 },
  highGood: { label: tr("높을수록 좋음 (배터리)", "Higher is better (battery)"), low: 20, high: 50, optimum: 100 },
  middle: { label: tr("가운데가 좋음", "Middle is best"), low: 30, high: 70, optimum: 50 },
} as const;
type Preset = keyof typeof PRESETS;

const STORAGE = tr("저장 공간", "Storage");

const controls = {
  variant: ctl.radio("variant", ["linear", "circle"], "linear"),
  value: ctl.number("value", 72, { min: 0, max: 100, step: 1 }),
  thresholds: ctl.select("low · high · optimum", (Object.keys(PRESETS) as Preset[]).map((k) => ({ value: k, label: PRESETS[k].label })), "lowGood"),
  label: ctl.text("label", STORAGE),
  valueText: ctl.bool("valueText", false, { description: tr("\"36 GB / 50 GB\"처럼 값을 글로 씁니다(기본은 퍼센트).", "Writes the value as text, like \"36 GB / 50 GB\" (a percentage by default).") }),
  showValue: ctl.bool("showValue", true),
  rtl: rtlControl,
};

const gb = (v: number) => `${Math.round(v / 2)} GB / 50 GB`;

function StorageExample() {
  const [used, setUsed] = useState(18);
  return (
    <div className="grid w-full max-w-md gap-4">
      <Meter label={STORAGE} value={used} max={50} low={30} high={45} optimum={0} valueText={(v) => `${v} GB / 50 GB`} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={used === 0} onClick={() => setUsed((u) => Math.max(0, u - 10))}>{tr("10 GB 비우기", "Free 10 GB")}</Button>
        <Button size="sm" variant="secondary" disabled={used === 50} onClick={() => setUsed((u) => Math.min(50, u + 10))}>{tr("10 GB 올리기", "Upload 10 GB")}</Button>
      </div>
    </div>
  );
}

const STRENGTH = tr(["매우 약함", "약함", "보통", "강함", "매우 강함"], ["Very weak", "Weak", "Fair", "Strong", "Very strong"]);
const PASSWORD = tr("비밀번호 강도", "Password strength");
const BATTERY = tr("배터리", "Battery");
const SENDS = tr("알림 발송", "Notifications sent");

export default function MeterPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("진행률이 아닌 범위 안의 양에 씁니다. 톤은 HTML <meter> 규칙을 따릅니다.", "For an amount within a range, not progress. Tones follow the HTML <meter> rules.")}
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
                  aria-label={v.label ? undefined : STORAGE}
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
            variant: unless(v.variant, "linear"), label: v.label || undefined, "aria-label": v.label ? undefined : STORAGE, value: v.value,
            low: p.low, high: p.high, optimum: p.optimum,
            valueText: v.valueText ? raw("(v) => `${Math.round(v / 2)} GB / 50 GB`") : undefined,
            showValue: v.showValue ? undefined : raw("false"),
          })));
        }}
      />

      <Examples>
        <Example
          title={STORAGE}
          description={tr("valueText는 보이는 값이자 aria-valuetext입니다.", "valueText is both the visible value and aria-valuetext.")}
          code={`<Meter
  label="${STORAGE}"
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
          title={PASSWORD}
          description={tr("높을수록 좋은 값이면 optimum을 최댓값에 둡니다.", "When higher is better, set optimum to the max.")}
          code={`<Meter
  label="${PASSWORD}"
  value={2}
  max={4}
  low={2}
  high={3}
  optimum={4}
  valueText={(v) => [${STRENGTH.map((s) => `"${s}"`).join(", ")}][v]}
/>`}
        >
          <div className="grid w-full max-w-sm gap-4">
            {[1, 2, 4].map((n) => (
              <Meter key={n} label={PASSWORD} value={n} max={4} low={2} high={3} optimum={4} valueText={(v) => STRENGTH[v] ?? ""} />
            ))}
          </div>
        </Example>

        <Example
          title={tr("원형", "Circle")}
          description={tr("크기는 --meter-size로 바꿉니다(기본 56px).", "Change the size with --meter-size (56px by default).")}
          code={`<Meter variant="circle" label="${BATTERY}" value={64} low={20} high={50} optimum={100} />
<Meter variant="circle" label="${SENDS}" value={8200} max={10000} low={7000} high={9500} optimum={0} />
<Meter variant="circle" aria-label="CPU" value={23} showValue={false} style={{ "--meter-size": "40px" }} />`}
        >
          <div className="flex flex-wrap items-start justify-center gap-8">
            <Meter variant="circle" label={BATTERY} value={64} low={20} high={50} optimum={100} />
            <Meter variant="circle" label={SENDS} value={8200} max={10000} low={7000} high={9500} optimum={0} />
            <Meter variant="circle" aria-label="CPU" value={23} showValue={false} style={{ "--meter-size": "40px" } as CSSProperties} />
          </div>
        </Example>

        <Example
          title={tr("meterTone: 같은 규칙을 다른 곳에", "meterTone: the same rules elsewhere")}
          description={tr("React 밖에서도 같은 톤을 고릅니다. 표의 배지 색 등에.", "Picks the same tone outside React, for badge colors in a table and the like.")}
          code={`import { meterTone } from "@yakihyuk0728/stratum-ui";

meterTone(92, { low: 60, high: 85, optimum: 0 }); // "danger"
meterTone(70, { low: 60, high: 85, optimum: 0 }); // "warning"
meterTone(30, { low: 60, high: 85, optimum: 0 }); // "success"
meterTone(30);                                     // "neutral" ${tr("(low·high 없음)", "(no low or high)")}`}
        >
          <ul className="grid gap-1 font-mono text-sm">
            {[92, 70, 30].map((n) => <li key={n}>meterTone({n}) → "{meterTone(n, { low: 60, high: 85, optimum: 0 })}"</li>)}
          </ul>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Meter"
          note={tr("네이티브 속성은 바깥 <div>로, aria-label 계열은 role=\"meter\" 요소로 갑니다. label이 없으면 aria-label을 주세요.", "Native attributes go to the outer <div>; aria-label and friends go to the role=\"meter\" element. Without a label, give it an aria-label.")}
          rows={[
            { name: "value", type: "number", required: true, description: tr("값. min–max로 잘립니다.", "The value, clamped to min–max.") },
            { name: "min", type: "number", default: "0", description: tr("최솟값.", "The minimum.") },
            { name: "max", type: "number", default: "100", description: tr("최댓값(min보다 커야 합니다).", "The maximum (must be above min).") },
            { name: "low", type: "number", description: tr("낮은 구역의 위쪽 끝(<meter low>).", "The top of the low range (<meter low>).") },
            { name: "high", type: "number", description: tr("높은 구역의 아래쪽 끝(<meter high>).", "The bottom of the high range (<meter high>).") },
            { name: "optimum", type: "number", default: "(min + max) / 2", description: tr("가장 좋은 값. 그 구역에서 멀어질수록 warning, danger. low·high가 없으면 강조색.", "The best value. Further from its range means warning, then danger. Accent color without low and high.") },
            { name: "label", type: "ReactNode", description: tr("보이는 이름(막대 위, 원형은 아래).", "The visible name (above the bar, below the circle).") },
            { name: "valueText", type: "string | ((value, ratio) => string)", default: tr("퍼센트(\"37%\")", "percentage (\"37%\")"), description: tr("보이는 값이자 aria-valuetext.", "The visible value and aria-valuetext.") },
            { name: "showValue", type: "boolean", default: tr("label이 있거나 원형이면 true", "true with a label or as a circle"), description: tr("값 글자를 보입니다.", "Shows the value text.") },
            { name: "variant", type: '"linear" | "circle"', default: '"linear"', description: tr("막대 또는 가운데 값이 있는 고리.", "A bar, or a ring with the value in the middle.") },
            { name: "locale", type: "string", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("기본 퍼센트의 로캘.", "The locale of the default percentage.") },
          ]}
        />
        <PropsTable
          title="meterTone(value, range?)"
          note={tr("순수 함수라 서버에서도 부를 수 있습니다.", "A pure function, safe to call on the server.")}
          rows={[
            { name: "value", type: "number", required: true, description: tr("판정할 값.", "The value to judge.") },
            { name: "range", type: "{ min?, max?, low?, high?, optimum? }", description: tr("Meter와 같은 기준(MeterRange).", "The same thresholds as Meter (MeterRange).") },
            { name: tr("(반환)", "(returns)"), type: '"success" | "warning" | "danger" | "neutral"', description: tr("low·high가 없으면 \"neutral\".", "\"neutral\" without low and high.") },
          ]}
        />
      </Props>
    </>
  );
}
