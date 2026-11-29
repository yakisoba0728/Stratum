import { useState } from "react";
import { Stepper, type StepperStep } from "../../src/react/stepper";
import { Button } from "../../src/react/button";

export const title = "Stepper";

const signup: StepperStep[] = [
  { title: "계정 만들기", description: "이메일과 비밀번호" },
  { title: "팀 초대", description: "나중에 해도 됩니다" },
  { title: "결제 정보", description: "카드 또는 계좌" },
  { title: "확인" },
];

export default function StepperPage() {
  const [step, setStep] = useState(1);
  const [order, setOrder] = useState(2);
  const [failed, setFailed] = useState(false);
  const delivery: StepperStep[] = [
    { title: "주문 접수", description: "11월 28일 14:02" },
    { title: "결제 확인", description: "11월 28일 14:03" },
    { title: "배송 중", description: failed ? "주소를 찾지 못했습니다. 주소를 확인해 주세요." : "서울 송파 터미널", status: failed ? "error" : undefined },
    { title: "도착" },
  ];

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Stepper</h1>
        <p className="text-text-hint">여러 단계로 나뉜 작업에서 지금 어디에 있는지 보여 줍니다. 지나온 단계는 눌러서 돌아갈 수 있고, 폭이 좁은 화면에서는 "단계 2/4 · 이름"으로 접힙니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-signup">
        <h2 id="h-signup" className="text-title font-semibold">가입 (가로, 순서대로)</h2>
        <Stepper data-testid="stepper-h" label="가입 단계" steps={signup} value={step} onValueChange={setStep} />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" data-testid="back" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>이전</Button>
          <Button size="sm" data-testid="next" disabled={step >= signup.length} onClick={() => setStep((s) => Math.min(signup.length, s + 1))}>{step >= signup.length - 1 ? "완료" : "다음"}</Button>
          <Button variant="transparent" size="sm" data-testid="finish" onClick={() => setStep(signup.length)}>모두 완료</Button>
          <Button variant="transparent" size="sm" data-testid="restart" onClick={() => setStep(0)}>처음으로</Button>
          <span className="text-sm text-text-hint" data-testid="step-value">현재 값: {step}</span>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-order">
        <h2 id="h-order" className="text-title font-semibold">배송 추적 (세로, 아무 단계로나)</h2>
        <Stepper data-testid="stepper-v" label="배송 단계" orientation="vertical" linear={false} steps={delivery} value={order} onValueChange={setOrder} />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" data-testid="fail" onClick={() => setFailed((f) => !f)}>{failed ? "오류 지우기" : "배송 오류 표시"}</Button>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-static">
        <h2 id="h-static" className="text-title font-semibold">표시만 (누를 수 없음)</h2>
        <Stepper data-testid="stepper-static" label="문서 검토 단계" steps={[{ title: "초안" }, { title: "검토" }, { title: "승인" }]} value={1} />
      </section>
    </div>
  );
}
