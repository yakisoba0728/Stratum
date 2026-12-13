import { Badge, StatusDot } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const STATUSES = ["operational", "degraded", "partial-outage", "outage", "maintenance", "unknown"] as const;

const controls = {
  status: ctl.select("status", STATUSES, "degraded"),
  mark: ctl.radio("mark", ["dot", "shape", "icon"], "dot", { description: tr("shape·icon은 상태마다 모양이 달라 색에만 기대지 않습니다.", "shape and icon give every status its own form, so colour isn't the only cue.") }),
  size: ctl.radio("size", ["sm", "md", "lg"], "md"),
  pulse: ctl.bool("pulse", false, { description: tr("실시간: 천천히 퍼지는 고리. 동작 줄이기에서는 멈춥니다.", "Live: a slowly spreading ring. Stops under reduced motion.") }),
  text: ctl.text(tr("보이는 글", "visible text"), tr("결제 API", "Payments API")),
  rtl: rtlControl,
};

export default function StatusDotPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("보이는 글이 없으면 상태 낱말(\"성능 저하\")을 화면 읽기 프로그램에만 읽힙니다. 글이 서비스 이름이면 label로 상태를 덧붙이세요.", "Without visible text, the status word (\"Degraded\") is read to screen readers only. When the text is a service name, add the status with label.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <StatusDot status={v.status} mark={v.mark} size={v.size} pulse={v.pulse}>{v.text || undefined}</StatusDot>
          </Dir>
        )}
        code={(v) => snippet(["StatusDot"], dirCode(v.rtl, jsx("StatusDot", { status: v.status, mark: unless(v.mark, "dot"), size: unless(v.size, "md"), pulse: v.pulse }, v.text || undefined)))}
      />

      <Examples>
        <Example
          title={tr("상태와 기본 낱말", "Statuses and their words")}
          description={tr("partial-outage와 outage는 같은 빨강, maintenance는 강조색, unknown은 속이 빈 고리입니다.", "partial-outage and outage share the red, maintenance is the accent, unknown is a hollow ring.")}
          code={STATUSES.map((s) => `<StatusDot status="${s}" />`).join("\n")}
        >
          <div className="grid gap-2 text-sm">
            {STATUSES.map((s) => (
              <div key={s} className="flex items-center gap-3">
                <StatusDot status={s} label="" />
                <code className="font-mono text-xs">{s}</code>
              </div>
            ))}
          </div>
        </Example>

        <Example
          title={tr("모양으로도 구분", "Told apart by shape too")}
          description={tr("mark=\"shape\"는 원·삼각형·사각형·마름모·고리, mark=\"icon\"은 Alert의 아이콘입니다. 강제 색상 모드에서는 점도 모양으로 그립니다.", "mark=\"shape\" draws a circle, triangle, square, diamond or ring; mark=\"icon\" uses Alert's icons. In forced-colours mode dots are drawn as shapes too.")}
          code={`<StatusDot status="degraded" mark="shape" size="lg" />
<StatusDot status="outage" mark="icon">${tr("로그인", "Sign-in")}</StatusDot>`}
        >
          <div className="grid gap-3">
            <div className="flex items-center gap-4">{STATUSES.map((s) => <StatusDot key={s} status={s} mark="shape" size="lg" />)}</div>
            <div className="flex flex-wrap items-center gap-4 text-sm">{STATUSES.map((s) => <StatusDot key={s} status={s} mark="icon" />)}</div>
          </div>
        </Example>

        <Example
          title={tr("Badge의 점과 같은 크기", "The same dot as Badge's")}
          description={tr("size=\"sm\"은 Badge dot과 같은 6px 원입니다.", "size=\"sm\" is the same 6px disc as Badge's dot.")}
          code={`<StatusDot status="operational" size="sm">${tr("정상", "Operational")}</StatusDot>
<Badge tone="success" dot>${tr("정상", "Operational")}</Badge>`}
        >
          <div className="flex items-center gap-4 text-sm">
            <StatusDot status="operational" size="sm">{tr("정상", "Operational")}</StatusDot>
            <Badge tone="success" dot>{tr("정상", "Operational")}</Badge>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="StatusDot"
          note={tr("네이티브 속성은 바깥 <span>으로 갑니다. 상태 이름·톤 함수(statusTone, statusRank, worstStatus, statusOrder, statusTones, isStatusName)도 함께 내보냅니다.", "Native attributes go to the outer <span>. The status helpers (statusTone, statusRank, worstStatus, statusOrder, statusTones, isStatusName) are exported too.")}
          rows={[
            { name: "status", type: '"operational" | "degraded" | "partial-outage" | "outage" | "maintenance" | "unknown"', description: tr("기본 대응: operational→success, degraded→warning, partial-outage·outage→danger, maintenance→info, unknown→unknown.", "Default mapping: operational→success, degraded→warning, partial-outage and outage→danger, maintenance→info, unknown→unknown.") },
            { name: "tone", type: '"success" | "warning" | "danger" | "info" | "neutral" | "unknown"', default: tr("status에서, 없으면 neutral", "from status, else neutral"), description: tr("색 계열을 직접(status보다 우선).", "The colour family directly (over status).") },
            { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "6 · 8 · 10px." },
            { name: "mark", type: '"dot" | "shape" | "icon"', default: '"dot"', description: tr("점, 상태마다 다른 모양, 또는 아이콘.", "A dot, a shape per status, or an icon.") },
            { name: "pulse", type: "boolean", default: "false", description: tr("실시간 표시. 동작 줄이기·강제 색상에서는 없음.", "A live ring. None under reduced motion or forced colours.") },
            { name: "children", type: "ReactNode", description: tr("옆에 보이는 글.", "Visible text beside the mark.") },
            { name: "label", type: "string", default: tr("글이 없으면 상태 낱말", "the status word when there's no text"), description: tr("화면 읽기 프로그램에만 읽는 낱말. \"\"이면 없음.", "Words read to screen readers only. \"\" reads none.") },
          ]}
        />
      </Props>
    </>
  );
}
