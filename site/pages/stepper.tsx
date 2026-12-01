import { useState } from "react";
import { Button, Stepper, type StepperStep } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const signup: StepperStep[] = [
  { title: "계정 만들기", description: "이메일과 비밀번호" },
  { title: "팀 초대", description: "나중에 해도 됩니다" },
  { title: "결제 정보", description: "카드 또는 계좌" },
  { title: "확인" },
];

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  value: ctl.number("value", 1, { min: 0, max: 4, description: "0부터 셉니다. 4면 모두 완료." }),
  clickable: ctl.bool("onValueChange", true, { description: "지나온 단계를 눌러 돌아갑니다." }),
  linear: ctl.bool("linear", true, { description: "끄면 비활성이 아닌 모든 단계를 누를 수 있습니다.", when: (v) => !!v.clickable }),
  error: ctl.bool("세 번째 단계 오류", false, { description: "steps[2].status = \"error\"" }),
  descriptions: ctl.bool("설명", true),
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
          label="가입 단계"
          steps={steps}
          orientation={v.orientation}
          value={value}
          onValueChange={v.clickable ? setValue : undefined}
          linear={v.linear}
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={value === 0} onClick={() => setValue((s) => Math.max(0, s - 1))}>이전</Button>
          <Button size="sm" disabled={value >= steps.length} onClick={() => setValue((s) => Math.min(steps.length, s + 1))}>
            {value >= steps.length - 1 ? "완료" : "다음"}
          </Button>
        </div>
      </div>
    </Dir>
  );
}

function CheckoutExample() {
  const steps: StepperStep[] = [{ title: "장바구니" }, { title: "배송지" }, { title: "결제" }, { title: "주문 완료" }];
  const [step, setStep] = useState(1);
  return (
    <div className="grid w-full min-w-0 gap-4">
      <Stepper label="주문 단계" steps={steps} value={step} onValueChange={setStep} />
      <div className="grid gap-1 rounded-lg bg-surface p-4 ring">
        <p className="font-semibold">{steps[Math.min(step, steps.length - 1)]!.title as string}</p>
        <p className="text-sm text-text-hint">{step >= steps.length ? "모든 단계를 마쳤습니다." : "지나온 단계를 눌러 돌아갈 수 있습니다. 앞으로는 다다른 곳까지만 갑니다."}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>이전</Button>
        <Button disabled={step >= steps.length} onClick={() => setStep((s) => s + 1)}>{step === steps.length - 1 ? "주문하기" : "다음"}</Button>
      </div>
    </div>
  );
}

function DeliveryExample() {
  const [failed, setFailed] = useState(true);
  const steps: StepperStep[] = [
    { title: "주문 접수", description: "11월 28일 14:02" },
    { title: "결제 확인", description: "11월 28일 14:03" },
    { title: "배송 중", description: failed ? "주소를 찾지 못했습니다. 주소를 확인해 주세요." : "서울 송파 터미널", status: failed ? "error" : undefined },
    { title: "도착" },
  ];
  return (
    <div className="grid w-full max-w-md gap-4">
      <Stepper label="배송 단계" orientation="vertical" steps={steps} value={2} />
      <div>
        <Button size="sm" variant="secondary" onClick={() => setFailed((f) => !f)}>{failed ? "오류 지우기" : "배송 오류 표시"}</Button>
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
        description="600px보다 좁으면 요약 한 줄과 막대로 접힙니다."
        render={(v) => <PlayStepper key={`${v.value}`} v={v} />}
        code={(v) =>
          snippet(["Stepper"], `const steps = [
  { title: "계정 만들기"${v.descriptions ? `, description: "이메일과 비밀번호"` : ""} },
  { title: "팀 초대"${v.descriptions ? `, description: "나중에 해도 됩니다"` : ""} },
  { title: "결제 정보"${v.descriptions ? `, description: "카드 또는 계좌"` : ""}${v.error ? `, status: "error"` : ""} },
  { title: "확인" },
];
const [step, setStep] = useState(${v.value});

${dirCode(v.rtl, jsx("Stepper", {
            label: "가입 단계", steps: raw("steps"), value: raw("step"), onValueChange: v.clickable ? raw("setStep") : undefined,
            orientation: unless(v.orientation, "horizontal"), linear: v.clickable && !v.linear ? raw("false") : undefined,
          }))}`)
        }
      />

      <Examples>
        <Example
          title="주문 흐름"
          description="돌아간 뒤에도 다다랐던 단계까지는 다시 누를 수 있습니다."
          stage="start"
          code={`const steps = [{ title: "장바구니" }, { title: "배송지" }, { title: "결제" }, { title: "주문 완료" }];
const [step, setStep] = useState(1);

<Stepper label="주문 단계" steps={steps} value={step} onValueChange={setStep} />
<div className="flex flex-wrap justify-end gap-2">
  <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>이전</Button>
  <Button disabled={step >= steps.length} onClick={() => setStep((s) => s + 1)}>
    {step === steps.length - 1 ? "주문하기" : "다음"}
  </Button>
</div>`}
        >
          <CheckoutExample />
        </Example>

        <Example
          title="배송 추적 (세로, 표시만)"
          description="onValueChange가 없으면 단계를 누를 수 없습니다."
          stage="start"
          code={`const steps = [
  { title: "주문 접수", description: "11월 28일 14:02" },
  { title: "결제 확인", description: "11월 28일 14:03" },
  { title: "배송 중", description: "주소를 찾지 못했습니다. 주소를 확인해 주세요.", status: "error" },
  { title: "도착" },
];

<Stepper label="배송 단계" orientation="vertical" steps={steps} value={2} />`}
        >
          <DeliveryExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Stepper"
          note="네이티브 <div> 속성도 받습니다(children·defaultValue 제외). 현재 단계에 aria-current=&quot;step&quot;이 붙습니다."
          rows={[
            { name: "steps", type: "StepperStep[]", required: true, description: "단계 목록. 아래 StepperStep." },
            { name: "value / defaultValue", type: "number", default: "0", description: "현재 단계(0부터). steps.length면 모두 완료." },
            { name: "onValueChange", type: "(index: number) => void", description: "있으면 갈 수 있는 단계가 버튼이 됩니다. 인자는 누른 단계 번호." },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "가로는 600px보다 좁으면 요약 한 줄로 접힙니다." },
            { name: "linear", type: "boolean", default: "true", description: "켜면 다다른 단계만 누를 수 있습니다. 끄면 disabled가 아닌 모든 단계." },
            { name: "label", type: "string", default: '"진행 단계"', description: "단계 목록(<ol>)의 접근 가능한 이름." },
            { name: "statusLabels", type: "Partial<Record<StepperStatus, string>>", default: '{ complete: "완료", error: "오류" }', description: "제목 뒤에 화면 밖으로 읽는 상태 낱말. \"\"이면 읽지 않습니다." },
            { name: "summaryLabel", type: "(step: number, total: number) => string", default: '"단계 N/M"', description: "폰 요약 줄의 위치 글자." },
          ]}
        />
        <PropsTable
          title="StepperStep"
          rows={[
            { name: "title", type: "ReactNode", required: true, description: "단계 이름." },
            { name: "description", type: "ReactNode", description: "제목 아래 작은 설명." },
            { name: "status", type: '"complete" | "upcoming" | "error"', description: "value로 정해지는 상태를 덮어씁니다. error는 화면 밖에서 \"오류\"로 읽힙니다." },
            { name: "disabled", type: "boolean", description: "누를 수 없습니다." },
            { name: "id", type: "string", description: "단계의 안정된 key(기본은 순서)." },
          ]}
        />
      </Props>
    </>
  );
}
