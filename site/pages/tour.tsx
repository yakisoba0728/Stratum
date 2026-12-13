import { useRef, useState } from "react";
import { Button, Tour, type TourStep } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  modal: ctl.bool("modal", true, { description: tr("페이지를 막고 포커스를 말풍선 안에 둡니다. 끄면 페이지를 그대로 쓸 수 있습니다.", "Blocks the page and keeps focus in the bubble. Off: the page stays usable.") }),
  padding: ctl.number("padding", 8, { min: 0, max: 24, step: 2, description: tr("구멍이 대상보다 넓은 만큼(px).", "How much wider than the target the cut-out is (px).") }),
  hideSkip: ctl.bool("hideSkip", false),
  rtl: rtlControl,
};

function Demo({ modal, padding, hideSkip }: { modal: boolean; padding: number; hideSkip: boolean }) {
  const search = useRef<HTMLInputElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const steps: TourStep[] = [
    { target: search, title: tr("주문 검색", "Search orders"), description: tr("주문 번호나 고객 이름으로 찾습니다.", "Find an order by its number or the customer's name.") },
    { target: filters, title: tr("필터", "Filters"), description: tr("상태와 기간으로 좁힙니다.", "Narrow by status and date."), side: "end" },
    { target: exportRef, title: tr("내보내기", "Export"), description: tr("지금 목록을 CSV로 받습니다.", "Download this list as CSV."), side: "top" },
    { title: tr("준비 끝", "All set"), description: tr("도움말 메뉴에서 언제든 다시 볼 수 있습니다.", "Find this tour again in the Help menu.") },
  ];
  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 520 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input ref={search} className="field-control" aria-label={tr("주문 검색", "Search orders")} placeholder={tr("주문 검색", "Search orders")} style={{ flex: "1 1 200px" }} />
        <div ref={filters} style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant="secondary">{tr("상태", "Status")}</Button>
          <Button size="sm" variant="secondary">{tr("기간", "Date")}</Button>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Button size="sm" onClick={() => setOpen(true)}>{tr("둘러보기 시작", "Start the tour")}</Button>
        <Button ref={exportRef} size="sm" variant="secondary">{tr("CSV 내보내기", "Export CSV")}</Button>
      </div>
      <Tour steps={steps} open={open} onOpenChange={setOpen} modal={modal} padding={padding} hideSkip={hideSkip} />
    </div>
  );
}

export default function TourPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("시작을 누르고 다음·이전(또는 ←/→)으로 넘겨 보세요. Esc나 건너뛰기로 닫습니다.", "Press start and step with Next and Back (or ←/→). Escape or Skip closes it.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Demo modal={v.modal} padding={v.padding} hideSkip={v.hideSkip} />
          </Dir>
        )}
        code={(v) =>
          snippet(["Tour"], dirCode(v.rtl, jsx("Tour", {
            steps: raw(`[
    { target: searchRef, title: "${tr("주문 검색", "Search orders")}", description: "…" },
    { target: "#filters", title: "${tr("필터", "Filters")}", side: "end" },
    { title: "${tr("준비 끝", "All set")}" },
  ]`),
            open: raw("open"),
            onOpenChange: raw("setOpen"),
            modal: v.modal ? undefined : raw("false"),
            padding: v.padding === 8 ? undefined : raw(String(v.padding)),
            hideSkip: v.hideSkip || undefined,
          })))
        }
      />

      <Examples>
        <Example
          title={tr("단계를 밖에서 쥐기", "Controlling the step")}
          description={tr("step·onStepChange로 지금 단계를 쥡니다(예: 대상 화면을 먼저 연 뒤 넘기기). 대상이 없는 단계는 가운데 대화상자가 됩니다.", "Hold the step with step and onStepChange (say, to open the target's screen before moving on). A step without a target is a dialog in the middle.")}
          code={`const [step, setStep] = useState(0);

<Tour
  steps={steps}
  open={open}
  onOpenChange={setOpen}
  step={step}
  onStepChange={(next) => {
    if (next === 2) openExportPanel();
    setStep(next);
  }}
  onFinish={() => markTourSeen()}
/>`}
        >
          <Controlled />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tour"
          note={tr("네이티브 속성은 <dialog>로 갑니다. 열려 있을 때만 그려지고(서버에서는 아무것도 없음), document.body 아래에 붙습니다.", "Native attributes go to the <dialog>. It renders only while open (nothing on the server), under document.body.")}
          rows={[
            { name: "steps", type: "TourStep[]", required: true, description: tr("{ target?, title, description?, content?, side?, align? }. target은 요소·ref·선택자·함수.", "{ target?, title, description?, content?, side?, align? }. target: an element, a ref, a selector or a function.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: tr("보임. 완료·건너뛰기·Esc·닫기에 onOpenChange(false).", "Shown. Done, Skip, Escape and close call onOpenChange(false).") },
            { name: "step / defaultStep / onStepChange", type: "number", default: "0", description: tr("지금 단계(0부터). 비제어면 열 때마다 처음부터.", "The current step (from 0). Uncontrolled, each open starts over.") },
            { name: "onFinish", type: "() => void", description: tr("마지막 단계의 완료.", "The last step's Done.") },
            { name: "modal", type: "boolean", default: "true", description: tr("페이지를 막고 포커스를 가둡니다. false면 페이지를 쓸 수 있고, 덮개는 누르기를 통과시킵니다.", "Blocks the page and keeps focus. false: the page stays usable and the dimming lets clicks through.") },
            { name: "padding", type: "number", default: "8", description: tr("구멍이 대상보다 넓은 만큼(px).", "How much wider than the target the cut-out is (px).") },
            { name: "hideSkip", type: "boolean", default: "false", description: tr("건너뛰기 버튼을 숨깁니다.", "Hides the Skip button.") },
          ]}
        />
        <PropsTable
          title={tr("동작", "Behaviour")}
          rows={[
            { name: tr("화면 밖 대상", "Off-screen target"), type: "scrollIntoView", description: tr("가운데로 스크롤해서 보여 줍니다(동작 줄이기에서는 바로). 스크롤·크기 변화도 따라갑니다.", "Scrolled to the middle (at once with reduced motion); scrolling and resizing are followed.") },
            { name: tr("단계 사이", "Between steps"), type: tr("미끄러짐", "Glide"), description: tr("구멍이 다음 대상으로 미끄러지고, 동작 줄이기에서는 페이드만 합니다.", "The cut-out glides to the next target; with reduced motion it only fades.") },
            { name: "← → · Esc", type: tr("키보드", "Keyboard"), description: tr("이전·다음(RTL 반대), 닫기.", "Back and next (mirrored right to left), close.") },
          ]}
        />
      </Props>
    </>
  );
}

function Controlled() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
      <Button size="sm" variant="secondary" onClick={() => { setStep(0); setOpen(true); }}>{tr("새 기능 둘러보기", "What's new")}</Button>
      <span style={{ color: "var(--color-text-hint)", fontSize: "var(--text-sm)" }}>{seen ? tr("봤음", "Seen") : tr("아직 안 봄", "Not seen yet")}</span>
      <Tour
        steps={[
          { title: tr("새 보고서", "New reports"), description: tr("매주 월요일 아침에 지난주 요약이 옵니다.", "A summary of last week arrives every Monday morning.") },
          { title: tr("더 빠른 검색", "Faster search"), description: tr("초성으로도 찾습니다.", "Hangul initials work too.") },
        ]}
        open={open}
        onOpenChange={setOpen}
        step={step}
        onStepChange={setStep}
        onFinish={() => setSeen(true)}
      />
    </div>
  );
}
