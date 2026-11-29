import { useState } from "react";
import { CodeBlock, CopyButton, Field, Switch, Textarea } from "../../src/react";

export const title = "CopyButton · CodeBlock";

const usage = `import { Button, toast } from "@yakihyuk0728/stratum-ui";

// 결제 수단을 저장하고 알립니다
export function SaveCard({ cardId }: { cardId: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button loading={busy} onClick={async () => {
      setBusy(true);
      await saveCard(cardId, { retries: 3 });
      toast("카드를 저장했습니다", { tone: "success" });
    }}>
      저장
    </Button>
  );
}
`;

const css = `/* 팀 일정 카드 */
.event-card:hover { background: var(--color-hover); }
.event-card {
  padding: 12px 16px;
  border-radius: var(--radius-md);
  transition: background 180ms ease-out !important;
}
@media (min-width: 640px) { .event-card { display: grid; } }
`;

const shell = `# 설치하고 빌드합니다
$ npm install @yakihyuk0728/stratum-ui react react-dom
$ npm run build && echo "완료: $HOME" | tee build.log`;

const json = `{
  "name": "알림 설정",
  "channels": ["메일", "푸시"],
  "quietHours": { "from": 22, "to": 7 },
  "digest": true,
  "webhook": null,
  "description": "이 설명은 한 줄이 아주 길어서 줄바꿈을 켜면 상자 폭 안에서 여러 줄로 나뉘고, 끄면 옆으로 스크롤해서 읽어야 합니다."
}`;

const html = `<!-- 파일 올리기 -->
<label class="field-label" for="upload">보고서</label>
<input id="upload" type="file" accept=".pdf" required>`;

const long = Array.from({ length: 40 }, (_, i) => `${String(i + 1).padStart(2, "0")}:00  회의실 ${(i % 4) + 1} 예약 확인 — 담당자에게 알림을 보냅니다`).join("\n");

export default function ClipboardPage() {
  const [copies, setCopies] = useState(0);
  const [invites, setInvites] = useState(0);
  const [wrap, setWrap] = useState(true);
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">CopyButton · CodeBlock</h1>
        <p className="text-text-hint">
          누르면 복사하고 아이콘이 체크로 바뀌며, 결과는 화면 밖 라이브 영역이 읽어 줍니다. 코드 블록은 제목·언어·복사·줄 번호·줄바꿈과 가벼운 색칠을 지원하고,
          본문 속 코드는 <code className="code">.code</code> 클래스 하나로 씁니다.
        </p>
      </header>

      <section className="grid gap-3" aria-label="복사 버튼">
        <h2 className="text-title font-semibold">CopyButton</h2>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton value="TEAM-2026-ALPHA" label="초대 코드 복사" data-testid="copy-icon" onCopied={() => setCopies((n) => n + 1)} />
          <CopyButton value="TEAM-2026-ALPHA" label="초대 코드 복사 (작게)" size="xs" />
          <CopyButton value="TEAM-2026-ALPHA" label="초대 코드 복사 (크게)" size="md" />
          {/* The check stays a minute: motion tests scrub its transition without the 1.5s timer flipping it back. */}
          <CopyButton value="TEAM-2026-ALPHA" label="초대 코드 복사 (체크 오래 유지)" timeout={60_000} data-testid="copy-hold" />
          <CopyButton value={() => `https://example.com/invite/${invites + 1}`} showLabel label="초대 링크 복사" copiedLabel="복사했습니다" data-testid="copy-text" onCopied={() => setInvites((n) => n + 1)} />
          <CopyButton value="결제 번호 8841-2290" showLabel variant="primary" size="md" label="결제 번호 복사" />
          <CopyButton value="file://보고서.pdf" showLabel variant="transparent" label="경로 복사" />
          <CopyButton value={() => { throw new Error("아직 링크가 없습니다"); }} label="공유 링크 복사 (실패 예시)" data-testid="copy-fail" />
          <CopyButton value="x" label="비활성" disabled />
        </div>
        <p className="text-sm text-text-hint" data-testid="copies">복사 {copies}번 · 초대 링크 {invites}개</p>
        <Field label="붙여 넣어 확인" className="max-w-md">
          <Textarea minRows={2} data-testid="paste" />
        </Field>
      </section>

      <section className="grid gap-3" aria-label="코드 블록">
        <h2 className="text-title font-semibold">CodeBlock</h2>
        <CodeBlock code={usage} language="tsx" title="SaveCard.tsx" lineNumbers data-testid="code-tsx" />
        <div className="grid gap-3 md:grid-cols-2">
          <CodeBlock code={css} language="css" title="event-card.css" data-testid="code-css" />
          <CodeBlock code={html} language="html" label="파일 올리기 HTML" data-testid="code-html" />
        </div>
        <CodeBlock code={shell} language="sh" showLanguage={false} label="설치 명령" data-testid="code-sh" />
        <Switch size="sm" label="줄바꿈" checked={wrap} onCheckedChange={setWrap} data-testid="wrap" />
        <CodeBlock code={json} language="json" title="notifications.json" wrap={wrap} lineNumbers data-testid="code-json" />
        <CodeBlock code={long} title="회의실 예약 기록" lineNumbers startLine={1} maxHeight={240} data-testid="code-long" />
      </section>

      <section className="grid gap-2" aria-label="본문 속 코드">
        <h2 className="text-title font-semibold">인라인 코드</h2>
        <p className="max-w-2xl">
          일정을 새로 만들 때는 <code className="code">createEvent(&#123; title, startsAt &#125;)</code>를 부르고, 알림을 끄려면 설정에서{" "}
          <code className="code">notifications.digest</code>를 <code className="code">false</code>로 바꿉니다. 아주 긴 식별자{" "}
          <code className="code" data-testid="inline-code">project_billing_invoice_attachment_storage_bucket_name</code>도 줄 끝에서 나뉩니다.
        </p>
      </section>
    </div>
  );
}
