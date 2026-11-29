import { useState } from "react";
import { Accordion, Disclosure } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const FAQ = [
  { value: "billing", q: "요금은 언제 청구되나요?", a: "매달 가입한 날짜에 좌석 수만큼 청구됩니다. 중간에 늘린 좌석은 남은 기간만큼 나눠 계산합니다." },
  { value: "invite", q: "팀원은 몇 명까지 초대할 수 있나요?", a: "Team 요금제는 좌석 수만큼, Enterprise는 제한이 없습니다. 게스트는 좌석을 쓰지 않습니다." },
  { value: "export", q: "데이터를 내보낼 수 있나요?", a: "설정 › 데이터에서 프로젝트·작업·파일 목록을 CSV로 내려받을 수 있습니다." },
  { value: "sso", q: "SSO를 지원하나요?", a: "Enterprise 요금제에서 SAML과 OIDC를 지원합니다." },
];

const controls = {
  multiple: ctl.bool("multiple"),
  defaultOpen: ctl.select("defaultValue", [{ value: "none", label: "[] (모두 닫힘)" }, { value: "billing", label: '["billing"]' }], "billing"),
  disabled: ctl.bool("마지막 항목 disabled"),
  level: ctl.select("Trigger level", ["2", "3", "4"], "3"),
};

function ControlledExample() {
  const [open, setOpen] = useState<string[]>(["profile"]);
  const sections = [["profile", "프로필"], ["notify", "알림"], ["security", "보안"]] as const;
  return (
    <div className="grid w-full max-w-md gap-3">
      <div className="flex gap-2">
        <button type="button" className="link text-sm" onClick={() => setOpen(sections.map(([v]) => v))}>모두 펼치기</button>
        <button type="button" className="link text-sm" onClick={() => setOpen([])}>모두 접기</button>
      </div>
      <Accordion multiple value={open} onValueChange={setOpen}>
        {sections.map(([v, label]) => (
          <Accordion.Item key={v} value={v}>
            <Accordion.Trigger>{label}</Accordion.Trigger>
            <Accordion.Content>{label} 설정이 여기에 들어갑니다.</Accordion.Content>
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
        description="↑/↓·Home/End로 머리 사이를 옮기고, 열고 닫는 높이는 지금 위치에서 이어집니다."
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
          title="혼자 쓰는 Disclosure"
          description="같은 부품을 Accordion 없이 쓰면 스스로 열림 상태를 가집니다(open·defaultOpen·onOpenChange)."
          stage="start"
          code={`<Disclosure defaultOpen={false}>
  <Disclosure.Trigger level={4}>고급 설정</Disclosure.Trigger>
  <Disclosure.Content>
    웹훅 주소와 API 키는 관리자만 볼 수 있습니다.
  </Disclosure.Content>
</Disclosure>`}
        >
          <Disclosure defaultOpen={false} className="w-full max-w-md">
            <Disclosure.Trigger level={4}>고급 설정</Disclosure.Trigger>
            <Disclosure.Content>웹훅 주소와 API 키는 관리자만 볼 수 있습니다.</Disclosure.Content>
          </Disclosure>
        </Example>

        <Example
          title="제어: 모두 펼치기·접기"
          description="value·onValueChange로 열린 항목을 직접 쥡니다. multiple이 아니면 배열에는 많아야 하나가 들어갑니다."
          stage="start"
          code={`const [open, setOpen] = useState<string[]>(["profile"]);

<button className="link" onClick={() => setOpen(["profile", "notify", "security"])}>모두 펼치기</button>
<button className="link" onClick={() => setOpen([])}>모두 접기</button>
<Accordion multiple value={open} onValueChange={setOpen}>
  <Accordion.Item value="profile">
    <Accordion.Trigger>프로필</Accordion.Trigger>
    <Accordion.Content>…</Accordion.Content>
  </Accordion.Item>
  {/* notify, security … */}
</Accordion>`}
        >
          <ControlledExample />
        </Example>

        <Example
          title="CSS만: <details name>"
          description="JS 없이 같은 모양. 같은 name을 가진 <details>는 하나만 열립니다. 높이 전환은 interpolate-size를 지원하는 브라우저(Chromium)에서만 움직입니다."
          stage="start"
          code={`<div className="accordion">
  <details className="accordion-item" name="faq" open>
    <summary className="accordion-trigger">
      <span className="accordion-title">환불 받을 수 있나요?</span>
      <svg className="accordion-chevron" viewBox="0 0 24 24" aria-hidden>…</svg>
    </summary>
    <div className="accordion-body">결제 후 14일 안에는 전액 환불됩니다.</div>
  </details>
  <details className="accordion-item" name="faq">…</details>
</div>`}
        >
          <div className="accordion w-full max-w-lg">
            {[["환불 받을 수 있나요?", "결제 후 14일 안에는 전액 환불됩니다."], ["요금제를 바꾸면 어떻게 되나요?", "바꾼 날부터 새 요금이 적용되고, 남은 금액은 다음 청구서에서 뺍니다."]].map(([q, a], i) => (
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
          note="<div>의 속성도 받습니다."
          rows={[
            { name: "multiple", type: "boolean", description: "여러 항목을 함께 열어 둡니다. 아니면 하나를 열면 나머지가 닫힙니다." },
            { name: "value", type: "string[]", description: "열린 항목의 value(제어)." },
            { name: "defaultValue", type: "string[]", default: "[]", description: "비제어일 때 처음 열린 항목." },
            { name: "onValueChange", type: "(value: string[]) => void", description: "열린 항목이 바뀔 때." },
          ]}
        />
        <PropsTable
          title="Accordion.Item · Disclosure"
          note="Disclosure는 Accordion.Item과 같은 부품입니다(Disclosure.Trigger·Disclosure.Content). data-state=&quot;open|closed&quot;를 답니다."
          rows={[
            { name: "value", type: "string", description: "Accordion 안에서 항목을 가리킵니다. 혼자 쓸 때는 필요 없습니다." },
            { name: "disabled", type: "boolean", description: "머리 버튼을 끕니다." },
            { name: "open", type: "boolean", description: "혼자 쓸 때만: 열림(제어). Accordion 안에서는 뿌리가 정합니다." },
            { name: "defaultOpen", type: "boolean", default: "false", description: "혼자 쓸 때만: 처음 열림." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "혼자 쓸 때만: 열고 닫을 때." },
          ]}
        />
        <PropsTable
          title="Accordion.Trigger"
          note="<button>의 속성도 받습니다. 제목 요소(h1–h6) 안의 버튼으로 그려집니다(APG)."
          rows={[{ name: "level", type: "1 | 2 | 3 | 4 | 5 | 6", default: "3", description: "버튼을 감싸는 제목 수준. 문서 개요에 맞춥니다." }]}
        />
        <PropsTable
          title="Accordion.Content"
          note="<div>의 속성(.accordion-body에 붙음)을 받습니다. 닫혀도 마운트된 채이고 visibility:hidden이라 탭 순서에서 빠집니다."
          rows={[{ name: "children", type: "ReactNode", description: "패널 내용." }]}
        />
      </Props>
    </>
  );
}
