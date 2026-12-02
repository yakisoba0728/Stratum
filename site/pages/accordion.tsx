import { useState } from "react";
import { Accordion, Disclosure } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const FAQ = [
  { value: "billing", q: tr("요금은 언제 청구되나요?", "When am I billed?"), a: tr("매달 가입한 날짜에 좌석 수만큼 청구됩니다. 중간에 늘린 좌석은 남은 기간만큼 나눠 계산합니다.", "Every month on your signup date, per seat. Seats added mid-cycle are prorated for the rest of it.") },
  { value: "invite", q: tr("팀원은 몇 명까지 초대할 수 있나요?", "How many teammates can I invite?"), a: tr("Team 요금제는 좌석 수만큼, Enterprise는 제한이 없습니다. 게스트는 좌석을 쓰지 않습니다.", "As many as your seats on Team, unlimited on Enterprise. Guests don't use a seat.") },
  { value: "export", q: tr("데이터를 내보낼 수 있나요?", "Can I export my data?"), a: tr("설정 › 데이터에서 프로젝트·작업·파일 목록을 CSV로 내려받을 수 있습니다.", "Download projects, tasks and files as CSV from Settings › Data.") },
  { value: "sso", q: tr("SSO를 지원하나요?", "Do you support SSO?"), a: tr("Enterprise 요금제에서 SAML과 OIDC를 지원합니다.", "SAML and OIDC are available on Enterprise.") },
];

const controls = {
  multiple: ctl.bool("multiple"),
  defaultOpen: ctl.select("defaultValue", [{ value: "none", label: tr("[] (모두 닫힘)", "[] (all closed)") }, { value: "billing", label: '["billing"]' }], "billing"),
  disabled: ctl.bool(tr("마지막 항목 disabled", "disabled on last item")),
  level: ctl.select("Trigger level", ["2", "3", "4"], "3"),
};

function ControlledExample() {
  const [open, setOpen] = useState<string[]>(["profile"]);
  const sections = [["profile", tr("프로필", "Profile")], ["notify", tr("알림", "Notifications")], ["security", tr("보안", "Security")]] as const;
  return (
    <div className="grid w-full max-w-md gap-3">
      <div className="flex gap-2">
        <button type="button" className="link text-sm" onClick={() => setOpen(sections.map(([v]) => v))}>{tr("모두 펼치기", "Expand all")}</button>
        <button type="button" className="link text-sm" onClick={() => setOpen([])}>{tr("모두 접기", "Collapse all")}</button>
      </div>
      <Accordion multiple value={open} onValueChange={setOpen}>
        {sections.map(([v, label]) => (
          <Accordion.Item key={v} value={v}>
            <Accordion.Trigger>{label}</Accordion.Trigger>
            <Accordion.Content>{tr(`${label} 설정이 여기에 들어갑니다.`, `${label} settings go here.`)}</Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  );
}

export default function AccordionPage() {
  return (
    <>
      <Playground
        description={tr("머리에 포커스하고 ↑/↓로 옮겨 보세요.", "Focus a header and move with ↑/↓.")}
        stage="start"
        controls={controls}
        render={(v) => (
          <Accordion key={`${v.multiple}-${v.defaultOpen}`} className="w-full max-w-lg" multiple={v.multiple} defaultValue={v.defaultOpen === "none" ? [] : [v.defaultOpen]}>
            {FAQ.map((f, i) => (
              <Accordion.Item key={f.value} value={f.value} disabled={v.disabled && i === FAQ.length - 1}>
                <Accordion.Trigger level={Number(v.level) as 2 | 3 | 4}>{f.q}</Accordion.Trigger>
                <Accordion.Content>{f.a}</Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion>
        )}
        code={(v) =>
          snippet(["Accordion"], jsx("Accordion", {
            multiple: v.multiple,
            defaultValue: v.defaultOpen === "none" ? undefined : raw(`["${v.defaultOpen}"]`),
          }, FAQ.map((f, i) => jsx("Accordion.Item", { value: f.value, disabled: v.disabled && i === FAQ.length - 1 }, [
            jsx("Accordion.Trigger", { level: Number(unless(v.level, "3")) || undefined }, f.q),
            jsx("Accordion.Content", {}, "…"),
          ]))))
        }
      />

      <Examples>
        <Example
          title={tr("혼자 쓰는 Disclosure", "Standalone Disclosure")}
          description={tr("Accordion 없이 쓰면 열림 상태를 스스로 가집니다.", "Outside an Accordion it keeps its own open state.")}
          stage="start"
          code={`<Disclosure defaultOpen={false}>
  <Disclosure.Trigger level={4}>${tr("고급 설정", "Advanced settings")}</Disclosure.Trigger>
  <Disclosure.Content>
    ${tr("웹훅 주소와 API 키는 관리자만 볼 수 있습니다.", "Only admins can see the webhook URL and API key.")}
  </Disclosure.Content>
</Disclosure>`}
        >
          <Disclosure defaultOpen={false} className="w-full max-w-md">
            <Disclosure.Trigger level={4}>{tr("고급 설정", "Advanced settings")}</Disclosure.Trigger>
            <Disclosure.Content>{tr("웹훅 주소와 API 키는 관리자만 볼 수 있습니다.", "Only admins can see the webhook URL and API key.")}</Disclosure.Content>
          </Disclosure>
        </Example>

        <Example
          title={tr("제어: 모두 펼치기·접기", "Controlled: expand and collapse all")}
          description={tr("multiple이 아니면 value 배열에는 많아야 하나.", "Without multiple, the value array holds at most one.")}
          stage="start"
          code={`const [open, setOpen] = useState<string[]>(["profile"]);

<button className="link" onClick={() => setOpen(["profile", "notify", "security"])}>${tr("모두 펼치기", "Expand all")}</button>
<button className="link" onClick={() => setOpen([])}>${tr("모두 접기", "Collapse all")}</button>
<Accordion multiple value={open} onValueChange={setOpen}>
  <Accordion.Item value="profile">
    <Accordion.Trigger>${tr("프로필", "Profile")}</Accordion.Trigger>
    <Accordion.Content>…</Accordion.Content>
  </Accordion.Item>
  {/* notify, security … */}
</Accordion>`}
        >
          <ControlledExample />
        </Example>

        <Example
          title={tr("CSS만: <details name>", "CSS only: <details name>")}
          description={tr("같은 name끼리는 하나만 열립니다. 높이 전환은 Chromium에서만.", "Only one per name opens at a time. The height transition is Chromium-only.")}
          stage="start"
          code={`<div className="accordion">
  <details className="accordion-item" name="faq" open>
    <summary className="accordion-trigger">
      <span className="accordion-title">${tr("환불 받을 수 있나요?", "Can I get a refund?")}</span>
      <svg className="accordion-chevron" viewBox="0 0 24 24" aria-hidden>…</svg>
    </summary>
    <div className="accordion-body">${tr("결제 후 14일 안에는 전액 환불됩니다.", "Full refunds within 14 days of payment.")}</div>
  </details>
  <details className="accordion-item" name="faq">…</details>
</div>`}
        >
          <div className="accordion w-full max-w-lg">
            {[[tr("환불 받을 수 있나요?", "Can I get a refund?"), tr("결제 후 14일 안에는 전액 환불됩니다.", "Full refunds within 14 days of payment.")], [tr("요금제를 바꾸면 어떻게 되나요?", "What happens if I change plans?"), tr("바꾼 날부터 새 요금이 적용되고, 남은 금액은 다음 청구서에서 뺍니다.", "The new price applies from that day; any unused balance comes off your next invoice.")]].map(([q, a], i) => (
              <details key={q} className="accordion-item" name="site-faq" open={i === 0}>
                <summary className="accordion-trigger">
                  <span className="accordion-title">{q}</span>
                  <svg className="accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
                </summary>
                <div className="accordion-body">{a}</div>
              </details>
            ))}
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Accordion"
          note={tr("<div>의 속성도 받습니다.", "Also takes <div> attributes.")}
          rows={[
            { name: "multiple", type: "boolean", description: tr("여러 항목을 함께 열어 둡니다.", "Lets several items stay open at once.") },
            { name: "value", type: "string[]", description: tr("열린 항목의 value(제어).", "Values of the open items (controlled).") },
            { name: "defaultValue", type: "string[]", default: "[]", description: tr("비제어일 때 처음 열린 항목.", "Items open initially, when uncontrolled.") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("열린 항목이 바뀔 때.", "Called when the open items change.") },
          ]}
        />
        <PropsTable
          title="Accordion.Item · Disclosure"
          note={tr("Disclosure는 Accordion.Item과 같은 부품입니다. data-state=\"open|closed\"를 답니다.", "Disclosure is the same part as Accordion.Item. Sets data-state=\"open|closed\".")}
          rows={[
            { name: "value", type: "string", description: tr("Accordion 안에서만 필요합니다.", "Only needed inside an Accordion.") },
            { name: "disabled", type: "boolean", description: tr("머리 버튼을 끕니다.", "Disables the header button.") },
            { name: "open", type: "boolean", description: tr("혼자 쓸 때만: 열림(제어).", "Standalone only: open state (controlled).") },
            { name: "defaultOpen", type: "boolean", default: "false", description: tr("혼자 쓸 때만: 처음 열림.", "Standalone only: initially open.") },
            { name: "onOpenChange", type: "(open: boolean) => void", description: tr("혼자 쓸 때만: 열고 닫을 때.", "Standalone only: called on open and close.") },
          ]}
        />
        <PropsTable
          title="Accordion.Trigger"
          note={tr("<button>의 속성도 받습니다. 제목 요소 안에 그려집니다.", "Also takes <button> attributes. Rendered inside a heading element.")}
          rows={[{ name: "level", type: "1 | 2 | 3 | 4 | 5 | 6", default: "3", description: tr("버튼을 감싸는 제목 수준.", "Level of the heading that wraps the button.") }]}
        />
        <PropsTable
          title="Accordion.Content"
          note={tr("<div>의 속성은 .accordion-body로 갑니다. 닫혀도 마운트된 채입니다.", "<div> attributes go to .accordion-body. Stays mounted while closed.")}
          rows={[{ name: "children", type: "ReactNode", description: tr("패널 내용.", "Panel content.") }]}
        />
      </Props>
    </>
  );
}
