import { useState } from "react";
import { Badge } from "../../src/react/badge";
import { Button } from "../../src/react/button";
import { PricingTable } from "../../src/react/pricing";

export const title = "PricingTable";

export default function PricingPage() {
  const [billing, setBilling] = useState("monthly");
  return (
    <div className="grid gap-10">
      <header className="grid max-w-3xl gap-1">
        <h1 className="text-display font-semibold">PricingTable</h1>
        <p className="text-text-hint">
          요금제 카드 목록(<code className="font-mono">ul</code>)과 월간·연간 전환(SegmentedControl). 가격을 결제 주기마다 주면 전환에 따라 바뀝니다. 추천 요금제는 강조 테두리와 "추천" 배지, 빠진 기능은 흐린 줄표로 그리고 "제외"로 읽습니다.
        </p>
      </header>

      <section className="grid gap-4" aria-labelledby="pr-h">
        <h2 id="pr-h" className="text-title font-semibold">팀 요금제</h2>
        <PricingTable
          data-testid="pricing"
          billing={billing}
          onBillingChange={setBilling}
          billingOptions={[
            { value: "monthly", label: "월간", period: "/월" },
            { value: "yearly", label: <>연간 <Badge tone="success">2개월 무료</Badge></>, period: "/년" },
          ]}
        >
          <PricingTable.Plan
            data-testid="plan-free"
            name="무료"
            price="₩0"
            description="혼자 일정과 파일을 정리할 때"
            features={["프로젝트 3개", "저장 공간 5GB", { label: "팀원 초대", included: false }, { label: "감사 기록", included: false }]}
            cta={<Button href="#pricing" variant="secondary">시작하기</Button>}
          />
          <PricingTable.Plan
            data-testid="plan-team"
            name="팀"
            price={{ monthly: "₩12,000", yearly: "₩120,000" }}
            description="함께 일정을 맞추고 파일을 나누는 팀"
            highlighted
            features={["무제한 프로젝트", "저장 공간 100GB", "팀원 초대", { label: "감사 기록", included: false }]}
            cta={<Button href="#pricing">14일 무료 체험</Button>}
          />
          <PricingTable.Plan
            data-testid="plan-business"
            name="기업"
            price={{ monthly: "₩29,000", yearly: "₩290,000" }}
            description="권한과 기록이 필요한 조직"
            features={["무제한 프로젝트", "저장 공간 1TB", "팀원 초대", "감사 기록 1년", "전담 지원"]}
            cta={<Button href="#pricing" variant="secondary">영업팀에 문의</Button>}
          />
        </PricingTable>
        <p className="text-sm text-text-hint" data-testid="billing">지금 보는 결제 주기: {billing === "monthly" ? "월간" : "연간"}</p>
      </section>
    </div>
  );
}
