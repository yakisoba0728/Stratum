import { Sparkline, Stat } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const visitors = [820, 932, 901, 1034, 1290, 1330, 1320, 1180, 1404, 1520, 1488, 1610];
const errors = [12, 9, 14, 8, 6, 22, 7, 5, 4, 6, 3, 4];
const shipping = [3.1, 2.9, 3.4, null, 3.0, 2.7, 2.6, 2.8, 2.5];

const controls = {
  variant: ctl.radio("variant", ["line", "area", "bar"], "area"),
  tone: ctl.select("tone", ["current", "accent", "success", "warning", "danger", "neutral"], "current", { description: tr("current는 둘레의 글자색을 따릅니다.", "current follows the surrounding text colour.") }),
  curve: ctl.radio("curve", ["linear", "monotone", "step"], "linear", { when: (v) => v.variant !== "bar" }),
  showLast: ctl.bool("showLast", true, { when: (v) => v.variant !== "bar" }),
  showMinMax: ctl.bool("showMinMax", false),
};

export default function SparklinePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "축 없는 작은 추이. 기본은 부모 너비를 채우고, label을 주면 처음·마지막·최저·최고 값을 읽어 주는 이미지가 됩니다(없으면 장식으로 숨깁니다).",
          "A small trend without axes. It fills its parent by default; with a label it becomes an image that reads out the first, last, lowest and highest values (without one it's hidden as decoration).",
        )}
        render={(v) => (
          <div className="w-60 text-accent">
            <Sparkline data={visitors} variant={v.variant} tone={v.tone} curve={v.curve} showLast={v.showLast} showMinMax={v.showMinMax} height={40} label={tr("주간 방문자", "Weekly visitors")} />
          </div>
        )}
        code={(v) => snippet(["Sparkline"], jsx("Sparkline", {
          data: raw("visitors"),
          variant: unless(v.variant, "line"),
          tone: unless(v.tone, "current"),
          curve: v.variant === "bar" ? undefined : unless(v.curve, "linear"),
          showLast: v.variant === "bar" ? undefined : v.showLast ? undefined : raw("false"),
          showMinMax: v.showMinMax || undefined,
          height: 40,
          label: tr("주간 방문자", "Weekly visitors"),
        }))}
      />

      <Examples>
        <Example
          title={tr("Stat 안에", "Inside a Stat")}
          description={tr("Stat.Chart 안에서는 그 Stat의 톤 색을 그대로 씁니다. Stat의 숫자가 같은 내용을 말하니 label은 빼도 됩니다.", "Inside Stat.Chart it takes the Stat's tone colour. The Stat's figures already say the same, so the label can go.")}
          stage="fill"
          code={`<Stat>
  <Stat.Label>${tr("주간 방문자", "Weekly visitors")}</Stat.Label>
  <Stat.Value>1,610</Stat.Value>
  <Stat.Delta trend="up">8%</Stat.Delta>
  <Stat.Chart><Sparkline data={visitors} variant="area" /></Stat.Chart>
</Stat>`}
        >
          <div className="stat-grid w-full">
            <Stat>
              <Stat.Label>{tr("주간 방문자", "Weekly visitors")}</Stat.Label>
              <Stat.Value>1,610</Stat.Value>
              <Stat.Delta trend="up">8%</Stat.Delta>
              <Stat.Chart><Sparkline data={visitors} variant="area" /></Stat.Chart>
            </Stat>
            <Stat>
              <Stat.Label>{tr("결제 오류", "Payment errors")}</Stat.Label>
              <Stat.Value>{tr("4건", "4")}</Stat.Value>
              <Stat.Delta trend="down" tone="success">33%</Stat.Delta>
              <Stat.Chart><Sparkline data={errors} variant="bar" tone="neutral" /></Stat.Chart>
            </Stat>
            <Stat>
              <Stat.Label>{tr("평균 배송일", "Average delivery")}</Stat.Label>
              <Stat.Value>{tr("2.5일", "2.5 days")}</Stat.Value>
              <Stat.Delta trend="down" tone="success">{tr("0.3일", "0.3 days")}</Stat.Delta>
              <Stat.Chart><Sparkline data={shipping} curve="monotone" showMinMax /></Stat.Chart>
            </Stat>
          </div>
        </Example>

        <Example
          title={tr("목록 안에(고정 크기)", "In a list (fixed size)")}
          description={tr("width를 주면 그 크기로 고정합니다. 비어 있는 값(null)은 선을 끊습니다.", "A width fixes the size. Missing values (null) break the line.")}
          code={`<Sparkline data={cpu} width={96} height={24} tone="warning" unit="percent" label="api-gateway CPU" />`}
        >
          <ul className="grid w-full max-w-sm gap-2 text-sm">
            {[
              { name: "api-gateway", data: [42, 45, 44, 51, 63, 58, 61], tone: "warning" as const },
              { name: "auth", data: [12, 11, 13, null, 12, 11, 12], tone: "success" as const },
              { name: "search", data: [70, 75, 82, 91, 94, 97, 96], tone: "danger" as const },
            ].map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-4">
                <span className="font-mono">{s.name}</span>
                <Sparkline data={s.data} width={96} height={24} tone={s.tone} unit="percent" label={`${s.name} CPU`} />
              </li>
            ))}
          </ul>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Sparkline"
          note={tr("네이티브 속성은 <svg>로 갑니다.", "Native attributes go to the <svg>.")}
          rows={[
            { name: "data", type: "(number | null)[]", required: true, description: tr("값. null은 선을 끊습니다.", "The values; null breaks the line.") },
            { name: "variant", type: '"line" | "area" | "bar"', default: '"line"', description: tr("선, 옅게 칠한 영역, 막대.", "A line, a washed area or bars.") },
            { name: "width", type: "number", description: tr("고정 너비. 없으면 부모를 채웁니다.", "A fixed width; without one it fills its parent.") },
            { name: "height", type: "number", default: "32", description: tr("높이(px).", "Height (px).") },
            { name: "tone", type: '"current" | "accent" | "success" | "warning" | "danger" | "neutral"', default: '"current"', description: tr("색. current는 둘레 글자색.", "Colour; current is the surrounding text colour.") },
            { name: "showLast", type: "boolean", default: "true", description: tr("마지막 점.", "A dot on the last point.") },
            { name: "showMinMax", type: "boolean", default: "false", description: tr("최저·최고 점.", "Dots on the lowest and highest points.") },
            { name: "curve", type: '"linear" | "monotone" | "step"', default: '"linear"', description: tr("점을 잇는 방식.", "How points join.") },
            { name: "zero / domain", type: "boolean / [number, number]", description: tr("값 범위(막대는 0부터).", "The value range (bars start at 0).") },
            { name: "label", type: "string", description: tr("주면 role=\"img\"와 값 요약을, 없으면 aria-hidden.", "With it, role=\"img\" and a summary of the values; without, aria-hidden.") },
            { name: "unit / formatValue / locale", type: "ChartUnit / (v) => string / string", description: tr("요약에 쓰는 값 글자.", "Value text for the summary.") },
          ]}
        />
      </Props>
    </>
  );
}
