import { useState } from "react";
import { Accordion, Disclosure } from "../../src/react/accordion";
import "../../src/css/components/accordion.css";

export const title = "Accordion";

const faq = [
  { value: "billing", q: "결제 수단은 어떻게 바꾸나요?", a: "설정 › 결제에서 카드나 계좌를 새로 등록한 뒤 기본 결제 수단으로 지정하세요. 다음 결제일부터 새 수단으로 청구됩니다." },
  { value: "team", q: "팀원을 초대하려면 어떻게 하나요?", a: "프로젝트의 팀원 탭에서 이메일을 입력하면 초대장이 발송됩니다. 초대는 7일 동안 유효하며, 그동안 언제든 취소할 수 있습니다. 수락한 팀원은 기본으로 편집자 권한을 받습니다." },
  { value: "files", q: "올릴 수 있는 파일 크기에 제한이 있나요?", a: "파일 하나는 최대 2GB까지 올릴 수 있습니다." },
  { value: "notify", q: "알림을 끄고 싶어요", a: "알림 설정에서 이메일·푸시 알림을 항목별로 켜고 끌 수 있습니다. 방해 금지 시간을 정해 두면 그 시간에는 푸시 알림이 오지 않습니다. 중요한 보안 알림은 끌 수 없습니다." },
];

export default function AccordionPage() {
  const [open, setOpen] = useState<string[]>(["schedule"]);
  return (
    <div className="grid max-w-2xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Accordion</h1>
        <p className="text-text-hint">머리글을 눌러 내용을 펼치고 접습니다. 하나만 열기·여러 개 열기, ↑/↓·Home/End로 머리글 이동. 높이는 지금 위치에서 이어서 움직입니다.</p>
      </header>

      <section className="grid gap-2" aria-labelledby="single-h">
        <h2 id="single-h" className="text-title font-semibold">하나만 열기</h2>
        <Accordion data-testid="single" defaultValue={["team"]}>
          {faq.map((f) => (
            <Accordion.Item key={f.value} value={f.value}>
              <Accordion.Trigger>{f.q}</Accordion.Trigger>
              <Accordion.Content>{f.a}</Accordion.Content>
            </Accordion.Item>
          ))}
          <Accordion.Item value="legacy" disabled>
            <Accordion.Trigger>이전 요금제 안내 (종료됨)</Accordion.Trigger>
            <Accordion.Content>더 이상 제공하지 않습니다.</Accordion.Content>
          </Accordion.Item>
        </Accordion>
      </section>

      <section className="grid gap-2" aria-labelledby="multi-h">
        <h2 id="multi-h" className="text-title font-semibold">여러 개 열기 (제어)</h2>
        <p className="text-sm text-text-hint" data-testid="multi-value">열림: {open.join(", ") || "없음"}</p>
        <Accordion data-testid="multi" multiple value={open} onValueChange={setOpen}>
          <Accordion.Item value="schedule">
            <Accordion.Trigger>이번 주 일정</Accordion.Trigger>
            <Accordion.Content>
              <ul className="grid gap-1">
                <li>월 10:00 주간 회의</li>
                <li>수 14:00 디자인 검토</li>
                <li>금 16:00 배포</li>
              </ul>
            </Accordion.Content>
          </Accordion.Item>
          <Accordion.Item value="files">
            <Accordion.Trigger>첨부 파일 3개</Accordion.Trigger>
            <Accordion.Content>
              <p>기획서.pdf · 견적서.xlsx · 로고.svg</p>
              <a href="#accordion">모두 받기</a>
            </Accordion.Content>
          </Accordion.Item>
          <Accordion.Item value="members">
            <Accordion.Trigger>참여자</Accordion.Trigger>
            <Accordion.Content>김민수, 이서연, 박지훈</Accordion.Content>
          </Accordion.Item>
        </Accordion>
      </section>

      <section className="grid gap-2" aria-labelledby="disclosure-h">
        <h2 id="disclosure-h" className="text-title font-semibold">Disclosure</h2>
        <Disclosure data-testid="disclosure">
          <Disclosure.Trigger>고급 옵션</Disclosure.Trigger>
          <Disclosure.Content>
            <label className="flex items-center gap-2"><input type="checkbox" /> 업로드 후 원본 파일 삭제</label>
          </Disclosure.Content>
        </Disclosure>
      </section>

      <section className="grid gap-2" aria-labelledby="details-h">
        <h2 id="details-h" className="text-title font-semibold">CSS만 (&lt;details name&gt;)</h2>
        <p className="text-sm text-text-hint">같은 <code>name</code>이면 하나만 열립니다. 높이 전환은 <code>interpolate-size</code>를 지원하는 브라우저에서만 움직입니다.</p>
        <div className="accordion" data-testid="details">
          {faq.slice(0, 3).map((f) => (
            <details key={f.value} className="accordion-item" name="faq-css">
              <summary className="accordion-trigger">
                <span className="accordion-title">{f.q}</span>
                <svg className="accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
              </summary>
              <div className="accordion-body">{f.a}</div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
