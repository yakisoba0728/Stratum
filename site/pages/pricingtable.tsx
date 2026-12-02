import { useState } from "react";
import { Badge, Button, PricingTable } from "@yakihyuk0728/stratum-ui";
import { snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  billingSwitch: ctl.bool(tr("월간·연간 전환", "Monthly/yearly switch"), true, { description: tr("주기별 가격을 준 요금제만 바뀝니다.", "Only plans with per-cycle prices change.") }),
  highlighted: ctl.radio("highlighted", [{ value: "none", label: tr("없음", "None") }, { value: "team", label: tr("팀", "Team") }, { value: "business", label: tr("기업", "Business") }], "team"),
  badge: ctl.text("badge", "", { placeholder: tr("추천", "Popular"), description: tr("비우면 강조한 요금제에 \"추천\".", "Empty: the highlighted plan shows \"Popular\".") }),
  excluded: ctl.bool(tr("제외한 기능 보이기", "Show excluded features"), true, { description: tr("{ label, included: false }는 흐린 줄표로 그립니다.", "{ label, included: false } draws as a faint dash.") }),
  description: ctl.bool("description", true),
};

const plans = tr([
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
] as const, [
  {
    id: "free", name: "Free", price: "$0", description: "For organizing your own schedule and files",
    features: ["3 projects", "5 GB storage", { label: "Member invites", included: false }, { label: "Audit log", included: false }],
    cta: "Get started",
  },
  {
    id: "team", name: "Team", price: { monthly: "$12", yearly: "$120" }, description: "For teams sharing schedules and files",
    features: ["Unlimited projects", "100 GB storage", "Member invites", { label: "Audit log", included: false }],
    cta: "Start 14-day trial",
  },
  {
    id: "business", name: "Business", price: { monthly: "$29", yearly: "$290" }, description: "For orgs that need permissions and records",
    features: ["Unlimited projects", "1 TB storage", "Member invites", "1-year audit log"],
    cta: "Contact sales",
  },
] as const);

const START = tr("시작하기", "Get started");
const CONTACT = tr("영업팀에 문의", "Contact sales");
const MONTHLY = tr("월간", "Monthly");
const YEARLY = tr("연간", "Yearly");
const PER_MONTH = tr("/월", "/mo");
const PER_YEAR = tr("/년", "/yr");
const TWO_FREE = tr("2개월 무료", "2 months free");
const PERSONAL = { name: tr("개인", "Personal"), monthly: tr("₩5,000", "$5"), yearly: tr("₩50,000", "$50"), features: tr(["프로젝트 10개", "저장 공간 20GB"], ["10 projects", "20 GB storage"]) };
const TEAM = { name: tr("팀", "Team"), monthly: tr("₩12,000", "$12"), yearly: tr("₩120,000", "$120"), features: tr(["무제한 프로젝트", "팀원 초대"], ["Unlimited projects", "Member invites"]) };

function ControlledExample() {
  const [billing, setBilling] = useState("yearly");
  return (
    <div className="grid w-full gap-3">
      <PricingTable
        billing={billing}
        onBillingChange={setBilling}
        billingOptions={[
          { value: "monthly", label: MONTHLY, period: PER_MONTH },
          { value: "yearly", label: <>{YEARLY} <Badge tone="success">{TWO_FREE}</Badge></>, period: PER_YEAR },
        ]}
      >
        <PricingTable.Plan name={PERSONAL.name} price={{ monthly: PERSONAL.monthly, yearly: PERSONAL.yearly }} features={PERSONAL.features} cta={<Button href="#/pricingtable" variant="secondary" block>{START}</Button>} />
        <PricingTable.Plan name={TEAM.name} price={{ monthly: TEAM.monthly, yearly: TEAM.yearly }} highlighted features={TEAM.features} cta={<Button href="#/pricingtable" block>{START}</Button>} />
      </PricingTable>
      <p className="text-sm text-text-hint">{tr("지금 보는 결제 주기", "Billing cycle shown")}: {billing === "monthly" ? MONTHLY : YEARLY}</p>
    </div>
  );
}

const STARTER = {
  name: tr("스타터", "Starter"), price: tr("₩9,000", "$9"), period: tr("/좌석·월", "/seat/mo"), badge: tr("신규", "New"),
  features: tr(["좌석 10개까지", "저장 공간 50GB"], ["Up to 10 seats", "50 GB storage"]),
};
const ENTERPRISE = {
  name: tr("엔터프라이즈", "Enterprise"), price: tr("문의", "Custom"), description: tr("계약에 맞춘 요금", "Pricing to fit your contract"),
  features: tr(["SSO", "전담 지원"], ["SSO", "Dedicated support"]), note: tr("연간 계약만 가능합니다.", "Annual contracts only."),
};

export default function PricingTablePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("카드는 260px 이상씩 들어가는 만큼 나란히 놓입니다.", "Cards sit side by side as long as each gets 260px or more.")}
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
          title={tr("결제 주기 제어", "Controlling the billing cycle")}
          description={tr("billingOptions로 전환 글자와 가격 뒤 기간을 바꿉니다.", "billingOptions sets the switch labels and the period after each price.")}
          stage="fill"
          code={`const [billing, setBilling] = useState("yearly");

<PricingTable
  billing={billing}
  onBillingChange={setBilling}
  billingOptions={[
    { value: "monthly", label: "${MONTHLY}", period: "${PER_MONTH}" },
    { value: "yearly", label: <>${YEARLY} <Badge tone="success">${TWO_FREE}</Badge></>, period: "${PER_YEAR}" },
  ]}
>
  <PricingTable.Plan name="${PERSONAL.name}" price={{ monthly: "${PERSONAL.monthly}", yearly: "${PERSONAL.yearly}" }} … />
  <PricingTable.Plan name="${TEAM.name}" price={{ monthly: "${TEAM.monthly}", yearly: "${TEAM.yearly}" }} highlighted … />
</PricingTable>`}
        >
          <ControlledExample />
        </Example>

        <Example
          title={tr("전환 없이, 요금제마다 기간", "No switch, a period per plan")}
          description={tr("전환 prop이 없으면 전환은 숨습니다. 가격 뒤 글자는 period로.", "Without any switch props, the switch is hidden. Set the text after the price with period.")}
          stage="fill"
          code={`<PricingTable>
  <PricingTable.Plan name="${STARTER.name}" price="${STARTER.price}" period="${STARTER.period}" badge="${STARTER.badge}" features={["${STARTER.features[0]}"]} />
  <PricingTable.Plan name="${ENTERPRISE.name}" price="${ENTERPRISE.price}" description="${ENTERPRISE.description}" features={[${ENTERPRISE.features.map((f) => `"${f}"`).join(", ")}]}>
    <p className="text-sm text-text-hint">${ENTERPRISE.note}</p>
  </PricingTable.Plan>
</PricingTable>`}
        >
          <PricingTable>
            <PricingTable.Plan name={STARTER.name} price={STARTER.price} period={STARTER.period} badge={STARTER.badge} features={STARTER.features} cta={<Button href="#/pricingtable">{START}</Button>} />
            <PricingTable.Plan name={ENTERPRISE.name} price={ENTERPRISE.price} description={ENTERPRISE.description} features={ENTERPRISE.features} cta={<Button href="#/pricingtable" variant="secondary">{CONTACT}</Button>}>
              <p className="text-sm text-text-hint">{ENTERPRISE.note}</p>
            </PricingTable.Plan>
          </PricingTable>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="PricingTable"
          note={tr("<div>의 속성도 받습니다. 요금제는 ul.pricing-plans 목록으로 그려집니다.", "Takes <div> attributes too. Plans render as a ul.pricing-plans list.")}
          rows={[
            { name: "children", type: "ReactNode", required: true, description: tr("PricingTable.Plan들.", "PricingTable.Plan elements.") },
            { name: "billing / defaultBilling", type: "string", default: tr("첫 옵션", "first option"), description: tr("가격이 보여 줄 결제 주기(제어·비제어).", "The billing cycle prices show (controlled or uncontrolled).") },
            { name: "onBillingChange", type: "(billing: string) => void", description: tr("전환에서 고를 때.", "Called when the switch changes.") },
            { name: "billingOptions", type: "BillingOption[]", default: tr('월간 "/월", 연간 "/년"', 'Monthly "/mo", Yearly "/yr"'), description: tr("{ value, label: ReactNode, period?: ReactNode } 목록. period는 가격 뒤에 붙습니다.", "A list of { value, label: ReactNode, period?: ReactNode }. period follows the price.") },
            { name: "billingSwitch", type: "boolean", default: tr("위 prop 중 하나라도 있으면", "when any prop above is set"), description: tr("전환(SegmentedControl)을 보일지.", "Whether to show the switch (a SegmentedControl).") },
            { name: "billingLabel", type: "string", default: tr('"결제 주기"', '"Billing period"'), description: tr("전환의 이름.", "The switch's name.") },
          ]}
        />
        <PropsTable
          title="PricingTable.Plan"
          note={tr("<li>의 속성도 받습니다(title 제외). PricingPlan으로도 가져올 수 있습니다. PlanValue는 값 하나 또는 { [billing]: ReactNode }.", "Takes <li> attributes too (except title). Also exported as PricingPlan. A PlanValue is one value or { [billing]: ReactNode }.")}
          rows={[
            { name: "name", type: "ReactNode", required: true, description: tr("요금제 이름(제목).", "The plan's name (a heading).") },
            { name: "price", type: "PlanValue", required: true, description: tr("가격. 주기마다 주면 전환에 따라 바뀝니다.", "The price. Given per cycle, it follows the switch.") },
            { name: "period", type: "PlanValue", default: tr("주기 옵션의 period", "the cycle option's period"), description: tr("가격 뒤 글자(\"/월\"). 가격이 주기마다 다를 때만 기본값이 붙습니다.", "Text after the price (\"/mo\"). The default applies only when the price varies by cycle.") },
            { name: "description", type: "ReactNode", description: tr("이름 아래 한 줄.", "One line under the name.") },
            { name: "features", type: "(string | { label: ReactNode; included?: boolean })[]", description: tr("포함한 기능. included: false는 흐린 줄표로, \"제외\"라 읽힙니다.", "Included features. included: false draws a faint dash and reads as \"Not included\".") },
            { name: "highlighted", type: "boolean", description: tr("권하는 요금제. 테두리와 배지로 강조합니다.", "The recommended plan, marked with a border and a badge.") },
            { name: "badge", type: "ReactNode", default: tr('강조하면 "추천"', '"Popular" when highlighted'), description: tr("이름 옆 배지. false면 숨깁니다.", "A badge beside the name. false hides it.") },
            { name: "cta", type: "ReactNode", description: tr("가격 아래 동작(보통 href가 있는 Button). 카드 폭을 채웁니다.", "The action under the price (usually a Button with an href). Fills the card's width.") },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "3", description: tr("이름의 제목 수준.", "The name's heading level.") },
            { name: "excludedLabel", type: "string", default: tr('"제외"', '"Not included"'), description: tr("제외한 기능 앞에 읽는 낱말.", "Read before each excluded feature.") },
          ]}
        />
      </Props>
    </>
  );
}
