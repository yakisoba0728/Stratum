import { useState } from "react";
import { Badge, Button, PricingTable } from "@yakihyuk0728/stratum-ui";
import { snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  billingSwitch: ctl.bool("월간·연간 전환", true, { description: "defaultBilling을 주면 전환이 보입니다. 가격을 결제 주기마다 준 요금제만 바뀝니다." }),
  highlighted: ctl.radio("highlighted", [{ value: "none", label: "없음" }, { value: "team", label: "팀" }, { value: "business", label: "기업" }], "team"),
  badge: ctl.text("badge", "", { placeholder: "추천", description: "비우면 강조한 요금제에 \"추천\"." }),
  excluded: ctl.bool("제외한 기능 보이기", true, { description: "{ label, included: false }는 흐린 줄표로 그리고 \"제외\"로 읽습니다." }),
  description: ctl.bool("description", true),
};

const plans = [
  {
    id: "free", name: "무료", price: "₩0", description: "혼자 일정과 파일을 정리할 때",
    features: ["프로젝트 3개", "저장 공간 5GB", { label: "팀원 초대", included: false }, { label: "감사 기록", included: false }],
    cta: "시작하기",
  },
  {
    id: "team", name: "팀", price: { monthly: "₩12,000", yearly: "₩120,000" }, description: "함께 일정을 맞추고 파일을 나누는 팀",
    features: ["무제한 프로젝트", "저장 공간 100GB", "팀원 초대", { label: "감사 기록", included: false }],
    cta: "14일 무료 체험",
  },
  {
    id: "business", name: "기업", price: { monthly: "₩29,000", yearly: "₩290,000" }, description: "권한과 기록이 필요한 조직",
    features: ["무제한 프로젝트", "저장 공간 1TB", "팀원 초대", "감사 기록 1년"],
    cta: "영업팀에 문의",
  },
] as const;

function ControlledExample() {
  const [billing, setBilling] = useState("yearly");
  return (
    <div className="grid w-full gap-3">
      <PricingTable
        billing={billing}
        onBillingChange={setBilling}
        billingOptions={[
          { value: "monthly", label: "월간", period: "/월" },
          { value: "yearly", label: <>연간 <Badge tone="success">2개월 무료</Badge></>, period: "/년" },
        ]}
      >
        <PricingTable.Plan name="개인" price={{ monthly: "₩5,000", yearly: "₩50,000" }} features={["프로젝트 10개", "저장 공간 20GB"]} cta={<Button href="#/pricingtable" variant="secondary" block>시작하기</Button>} />
        <PricingTable.Plan name="팀" price={{ monthly: "₩12,000", yearly: "₩120,000" }} highlighted features={["무제한 프로젝트", "팀원 초대"]} cta={<Button href="#/pricingtable" block>시작하기</Button>} />
      </PricingTable>
      <p className="text-sm text-text-hint">지금 보는 결제 주기: {billing === "monthly" ? "월간" : "연간"}</p>
    </div>
  );
}

export default function PricingTablePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description="요금제 카드는 260px 이상씩 들어가는 만큼 나란히 놓이고, 카드 사이 가격·버튼 줄이 맞춰집니다."
        render={(v) => (
          <PricingTable defaultBilling={v.billingSwitch ? "monthly" : undefined}>
            {plans.map((p) => (
              <PricingTable.Plan
                key={p.id}
                name={p.name}
                price={p.price}
                description={v.description ? p.description : undefined}
                highlighted={v.highlighted === p.id}
                badge={v.badge && v.highlighted === p.id ? v.badge : undefined}
                features={v.excluded ? [...p.features] : p.features.filter((f) => typeof f === "string")}
                cta={<Button href="#/pricingtable" variant={v.highlighted === p.id ? "primary" : "secondary"}>{p.cta}</Button>}
              />
            ))}
          </PricingTable>
        )}
        code={(v) => {
          const plan = (p: (typeof plans)[number]) => {
            const hl = v.highlighted === p.id;
            const price = typeof p.price === "string" ? `"${p.price}"` : `{{ monthly: "${p.price.monthly}", yearly: "${p.price.yearly}" }}`;
            const feats = (v.excluded ? p.features : p.features.filter((f) => typeof f === "string"))
              .map((f) => (typeof f === "string" ? `"${f}"` : `{ label: "${f.label}", included: false }`)).join(", ");
            return [
              `<PricingTable.Plan`,
              `  name="${p.name}"`,
              `  price=${price}`,
              v.description && `  description="${p.description}"`,
              hl && `  highlighted`,
              hl && v.badge && `  badge="${v.badge}"`,
              `  features={[${feats}]}`,
              `  cta={<Button href="/signup"${hl ? "" : ` variant="secondary"`}>${p.cta}</Button>}`,
              `/>`,
            ].filter(Boolean).map((l) => `  ${l}`).join("\n");
          };
          return snippet(["PricingTable", "Button"], `<PricingTable${v.billingSwitch ? ` defaultBilling="monthly"` : ""}>\n${plans.map(plan).join("\n")}\n</PricingTable>`);
        }}
      />

      <Examples>
        <Example
          title="결제 주기를 부모가 쥐고 문구 바꾸기"
          description="billing·onBillingChange로 제어하고, billingOptions로 전환의 글자(ReactNode)와 가격 뒤 기간을 바꿉니다. 가격이 바뀌면 숫자가 아래에서 떠오릅니다."
          stage="fill"
          code={`const [billing, setBilling] = useState("yearly");

<PricingTable
  billing={billing}
  onBillingChange={setBilling}
  billingOptions={[
    { value: "monthly", label: "월간", period: "/월" },
    { value: "yearly", label: <>연간 <Badge tone="success">2개월 무료</Badge></>, period: "/년" },
  ]}
>
  <PricingTable.Plan name="개인" price={{ monthly: "₩5,000", yearly: "₩50,000" }} … />
  <PricingTable.Plan name="팀" price={{ monthly: "₩12,000", yearly: "₩120,000" }} highlighted … />
</PricingTable>`}
        >
          <ControlledExample />
        </Example>

        <Example
          title="전환 없이, 요금제마다 기간"
          description="전환에 관한 prop이 없으면 전환은 숨습니다. period로 가격 뒤 글자를 직접 정하고, badge는 강조하지 않은 요금제에도 붙습니다. 카드에 더 넣을 것은 children으로."
          stage="fill"
          code={`<PricingTable>
  <PricingTable.Plan name="스타터" price="₩9,000" period="/좌석·월" badge="신규" features={["좌석 10개까지"]} />
  <PricingTable.Plan name="엔터프라이즈" price="문의" description="계약에 맞춘 요금" features={["SSO", "전담 지원"]}>
    <p className="text-sm text-text-hint">연간 계약만 가능합니다.</p>
  </PricingTable.Plan>
</PricingTable>`}
        >
          <PricingTable>
            <PricingTable.Plan name="스타터" price="₩9,000" period="/좌석·월" badge="신규" features={["좌석 10개까지", "저장 공간 50GB"]} cta={<Button href="#/pricingtable">시작하기</Button>} />
            <PricingTable.Plan name="엔터프라이즈" price="문의" description="계약에 맞춘 요금" features={["SSO", "전담 지원"]} cta={<Button href="#/pricingtable" variant="secondary">영업팀에 문의</Button>}>
              <p className="text-sm text-text-hint">연간 계약만 가능합니다.</p>
            </PricingTable.Plan>
          </PricingTable>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="PricingTable"
          note="<div>의 속성도 받습니다. 요금제는 ul.pricing-plans 목록으로 그려집니다."
          rows={[
            { name: "children", type: "ReactNode", required: true, description: "PricingTable.Plan들." },
            { name: "billing / defaultBilling", type: "string", default: "첫 옵션", description: "가격이 보여 줄 결제 주기(제어·비제어)." },
            { name: "onBillingChange", type: "(billing: string) => void", description: "전환에서 고를 때." },
            { name: "billingOptions", type: "BillingOption[]", default: '월간 "/월", 연간 "/년"', description: "{ value, label: ReactNode, period?: ReactNode } 목록. period는 주기마다 바뀌는 가격 뒤에 붙습니다." },
            { name: "billingSwitch", type: "boolean", default: "위 prop 중 하나라도 있으면", description: "전환(SegmentedControl)을 보일지." },
            { name: "billingLabel", type: "string", default: '"결제 주기"', description: "전환의 이름." },
          ]}
        />
        <PropsTable
          title="PricingTable.Plan"
          note="<li>의 속성도 받습니다(title 제외). PricingPlan으로도 가져올 수 있습니다. PlanValue는 값 하나 또는 { [billing]: ReactNode }."
          rows={[
            { name: "name", type: "ReactNode", required: true, description: "요금제 이름(제목)." },
            { name: "price", type: "PlanValue", required: true, description: "가격. 주기마다 주면 전환에 따라 바뀝니다." },
            { name: "period", type: "PlanValue", default: "주기 옵션의 period", description: "가격 뒤 글자(\"/월\"). 가격이 주기마다 다를 때만 기본값이 붙습니다." },
            { name: "description", type: "ReactNode", description: "이름 아래 한 줄." },
            { name: "features", type: "(string | { label: ReactNode; included?: boolean })[]", description: "포함한 기능(체크). included: false는 흐린 줄표와 화면 밖 \"제외: \"." },
            { name: "highlighted", type: "boolean", description: "고르라고 권하는 요금제: 강조 테두리, 떠오름, 배지." },
            { name: "badge", type: "ReactNode", default: '강조하면 "추천"', description: "이름 옆 배지. false면 숨기고, 강조하지 않은 요금제에도 줄 수 있습니다." },
            { name: "cta", type: "ReactNode", description: "가격 아래 동작(보통 href가 있는 Button). 카드 폭을 채웁니다." },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "3", description: "이름의 제목 수준." },
            { name: "excludedLabel", type: "string", default: '"제외"', description: "제외한 기능 앞에 읽는 낱말." },
          ]}
        />
      </Props>
    </>
  );
}
