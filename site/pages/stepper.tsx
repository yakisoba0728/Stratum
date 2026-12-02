import { useState } from "react";
import { Button, Stepper, type StepperStep } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const signup: StepperStep[] = tr([
  { title: "계정 만들기", description: "이메일과 비밀번호" },
  { title: "팀 초대", description: "나중에 해도 됩니다" },
  { title: "결제 정보", description: "카드 또는 계좌" },
  { title: "확인" },
], [
  { title: "Create account", description: "Email and password" },
  { title: "Invite team", description: "You can do this later" },
  { title: "Payment", description: "Card or bank account" },
  { title: "Confirm" },
]);

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  value: ctl.number("value", 1, { min: 0, max: 4, description: tr("0부터 셉니다. 4면 모두 완료.", "Counts from 0. 4 means all done.") }),
  clickable: ctl.bool("onValueChange", true, { description: tr("지나온 단계를 눌러 돌아갑니다.", "Click a past step to go back.") }),
  linear: ctl.bool("linear", true, { description: tr("끄면 비활성이 아닌 모든 단계를 누를 수 있습니다.", "Off: every step that isn't disabled can be clicked."), when: (v) => !!v.clickable }),
  error: ctl.bool(tr("세 번째 단계 오류", "Error on step 3"), false, { description: "steps[2].status = \"error\"" }),
  descriptions: ctl.bool(tr("설명", "Descriptions"), true),
  rtl: rtlControl,
};

/** The playground keeps its own value so pressing a step moves it; the number control resets it. */
function PlayStepper({ v }: { v: Values<typeof controls> }) {
  const [value, setValue] = useState(v.value);
  const steps = signup.map((s, i) => ({ ...s, description: v.descriptions ? s.description : undefined, status: v.error && i === 2 ? ("error" as const) : undefined }));
  return (
    <Dir rtl={v.rtl}>
      <div className="grid w-full min-w-0 gap-4">
        <Stepper
          label={tr("가입 단계", "Sign-up steps")}
          steps={steps}
          orientation={v.orientation}
          value={value}
          onValueChange={v.clickable ? setValue : undefined}
          linear={v.linear}
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={value === 0} onClick={() => setValue((s) => Math.max(0, s - 1))}>{tr("이전", "Back")}</Button>
          <Button size="sm" disabled={value >= steps.length} onClick={() => setValue((s) => Math.min(steps.length, s + 1))}>
            {value >= steps.length - 1 ? tr("완료", "Finish") : tr("다음", "Next")}
          </Button>
        </div>
      </div>
    </Dir>
  );
}

function CheckoutExample() {
  const steps: StepperStep[] = tr([{ title: "장바구니" }, { title: "배송지" }, { title: "결제" }, { title: "주문 완료" }], [{ title: "Cart" }, { title: "Shipping" }, { title: "Payment" }, { title: "Order placed" }]);
  const [step, setStep] = useState(1);
  return (
    <div className="grid w-full min-w-0 gap-4">
      <Stepper label={tr("주문 단계", "Order steps")} steps={steps} value={step} onValueChange={setStep} />
      <div className="grid gap-1 rounded-lg bg-surface p-4 ring">
        <p className="font-semibold">{steps[Math.min(step, steps.length - 1)]!.title as string}</p>
        <p className="text-sm text-text-hint">{step >= steps.length ? tr("모든 단계를 마쳤습니다.", "All steps done.") : tr("지나온 단계를 눌러 돌아갈 수 있습니다. 앞으로는 다다른 곳까지만 갑니다.", "Click a past step to go back. Forward, you can go only as far as you've reached.")}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>{tr("이전", "Back")}</Button>
        <Button disabled={step >= steps.length} onClick={() => setStep((s) => s + 1)}>{step === steps.length - 1 ? tr("주문하기", "Place order") : tr("다음", "Next")}</Button>
      </div>
    </div>
  );
}

function DeliveryExample() {
  const [failed, setFailed] = useState(true);
  const steps: StepperStep[] = [
    { title: tr("주문 접수", "Order received"), description: tr("11월 28일 14:02", "Nov 28, 2:02 PM") },
    { title: tr("결제 확인", "Payment confirmed"), description: tr("11월 28일 14:03", "Nov 28, 2:03 PM") },
    { title: tr("배송 중", "Out for delivery"), description: failed ? tr("주소를 찾지 못했습니다. 주소를 확인해 주세요.", "Address not found. Please check the address.") : tr("서울 송파 터미널", "Brooklyn distribution center"), status: failed ? "error" : undefined },
    { title: tr("도착", "Delivered") },
  ];
  return (
    <div className="grid w-full max-w-md gap-4">
      <Stepper label={tr("배송 단계", "Delivery steps")} orientation="vertical" steps={steps} value={2} />
      <div>
        <Button size="sm" variant="secondary" onClick={() => setFailed((f) => !f)}>{failed ? tr("오류 지우기", "Clear error") : tr("배송 오류 표시", "Show delivery error")}</Button>
      </div>
    </div>
  );
}

export default function StepperPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("600px보다 좁으면 요약 한 줄과 막대로 접힙니다.", "Below 600px it collapses to a one-line summary and a bar.")}
        render={(v) => <PlayStepper key={`${v.value}`} v={v} />}
        code={(v) =>
          snippet(["Stepper"], `const steps = [
${signup.map((s, i) => `  { title: "${s.title as string}"${v.descriptions && s.description ? `, description: "${s.description as string}"` : ""}${v.error && i === 2 ? `, status: "error"` : ""} },`).join("\n")}
];
const [step, setStep] = useState(${v.value});

${dirCode(v.rtl, jsx("Stepper", {
            label: tr("가입 단계", "Sign-up steps"), steps: raw("steps"), value: raw("step"), onValueChange: v.clickable ? raw("setStep") : undefined,
            orientation: unless(v.orientation, "horizontal"), linear: v.clickable && !v.linear ? raw("false") : undefined,
          }))}`)
        }
      />

      <Examples>
        <Example
          title={tr("주문 흐름", "Checkout flow")}
          description={tr("돌아간 뒤에도 다다랐던 단계까지는 다시 누를 수 있습니다.", "After going back, you can still click up to the furthest step reached.")}
          stage="start"
          code={tr(`const steps = [{ title: "장바구니" }, { title: "배송지" }, { title: "결제" }, { title: "주문 완료" }];
const [step, setStep] = useState(1);

<Stepper label="주문 단계" steps={steps} value={step} onValueChange={setStep} />
<div className="flex flex-wrap justify-end gap-2">
  <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>이전</Button>
  <Button disabled={step >= steps.length} onClick={() => setStep((s) => s + 1)}>
    {step === steps.length - 1 ? "주문하기" : "다음"}
  </Button>
</div>`, `const steps = [{ title: "Cart" }, { title: "Shipping" }, { title: "Payment" }, { title: "Order placed" }];
const [step, setStep] = useState(1);

<Stepper label="Order steps" steps={steps} value={step} onValueChange={setStep} />
<div className="flex flex-wrap justify-end gap-2">
  <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</Button>
  <Button disabled={step >= steps.length} onClick={() => setStep((s) => s + 1)}>
    {step === steps.length - 1 ? "Place order" : "Next"}
  </Button>
</div>`)}
        >
          <CheckoutExample />
        </Example>

        <Example
          title={tr("배송 추적 (세로, 표시만)", "Delivery tracking (vertical, display only)")}
          description={tr("onValueChange가 없으면 단계를 누를 수 없습니다.", "Without onValueChange, steps can't be clicked.")}
          stage="start"
          code={tr(`const steps = [
  { title: "주문 접수", description: "11월 28일 14:02" },
  { title: "결제 확인", description: "11월 28일 14:03" },
  { title: "배송 중", description: "주소를 찾지 못했습니다. 주소를 확인해 주세요.", status: "error" },
  { title: "도착" },
];

<Stepper label="배송 단계" orientation="vertical" steps={steps} value={2} />`, `const steps = [
  { title: "Order received", description: "Nov 28, 2:02 PM" },
  { title: "Payment confirmed", description: "Nov 28, 2:03 PM" },
  { title: "Out for delivery", description: "Address not found. Please check the address.", status: "error" },
  { title: "Delivered" },
];

<Stepper label="Delivery steps" orientation="vertical" steps={steps} value={2} />`)}
        >
          <DeliveryExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Stepper"
          note={tr("네이티브 <div> 속성도 받습니다(children·defaultValue 제외). 현재 단계에 aria-current=\"step\"이 붙습니다.", "Also accepts native <div> props (except children and defaultValue). The current step gets aria-current=\"step\".")}
          rows={[
            { name: "steps", type: "StepperStep[]", required: true, description: tr("단계 목록. 아래 StepperStep.", "The steps. See StepperStep below.") },
            { name: "value / defaultValue", type: "number", default: "0", description: tr("현재 단계(0부터). steps.length면 모두 완료.", "The current step (from 0). steps.length means all done.") },
            { name: "onValueChange", type: "(index: number) => void", description: tr("있으면 갈 수 있는 단계가 버튼이 됩니다. 인자는 누른 단계 번호.", "When set, reachable steps become buttons. Receives the clicked step's index.") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("가로는 600px보다 좁으면 요약 한 줄로 접힙니다.", "Horizontal collapses to a one-line summary below 600px.") },
            { name: "linear", type: "boolean", default: "true", description: tr("켜면 다다른 단계만 누를 수 있습니다. 끄면 disabled가 아닌 모든 단계.", "On: only steps already reached can be clicked. Off: any step that isn't disabled.") },
            { name: "label", type: "string", default: tr('"진행 단계"', '"Progress"'), description: tr("단계 목록(<ol>)의 접근 가능한 이름.", "The accessible name of the step list (<ol>).") },
            { name: "statusLabels", type: "Partial<Record<StepperStatus, string>>", default: tr('{ complete: "완료", error: "오류" }', '{ complete: "completed", error: "error" }'), description: tr("제목 뒤에 화면 밖으로 읽는 상태 낱말. \"\"이면 읽지 않습니다.", "The status word read to screen readers after the title. \"\" reads nothing.") },
            { name: "summaryLabel", type: "(step: number, total: number) => string", default: tr('"단계 N/M"', '"Step N of M"'), description: tr("폰 요약 줄의 위치 글자.", "The position text on the phone summary line.") },
          ]}
        />
        <PropsTable
          title="StepperStep"
          rows={[
            { name: "title", type: "ReactNode", required: true, description: tr("단계 이름.", "The step's name.") },
            { name: "description", type: "ReactNode", description: tr("제목 아래 작은 설명.", "A small description under the title.") },
            { name: "status", type: '"complete" | "upcoming" | "error"', description: tr("value로 정해지는 상태를 덮어씁니다. error는 화면 밖에서 \"오류\"로 읽힙니다.", "Overrides the status derived from value. error is announced as \"error\".") },
            { name: "disabled", type: "boolean", description: tr("누를 수 없습니다.", "Can't be clicked.") },
            { name: "id", type: "string", description: tr("단계의 안정된 key(기본은 순서).", "A stable key for the step (defaults to its index).") },
          ]}
        />
      </Props>
    </>
  );
}
