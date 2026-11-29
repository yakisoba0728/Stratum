import type { CSSProperties } from "react";
import { CodeBlock } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const samples = {
  tsx: {
    title: "SaveCard.tsx",
    code: `import { Button, toast } from "@yakihyuk0728/stratum-ui";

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
}`,
  },
  css: {
    title: "event-card.css",
    code: `/* 팀 일정 카드 */
.event-card {
  padding: 12px 16px;
  border-radius: var(--radius-md);
  transition: background 180ms ease-out;
}
.event-card:hover { background: var(--color-hover); }
@media (min-width: 640px) { .event-card { display: grid; } }`,
  },
  sh: {
    title: "설치",
    code: `# 설치하고 빌드합니다
$ npm install @yakihyuk0728/stratum-ui react react-dom
$ npm run build && echo "완료: $HOME" | tee build.log`,
  },
  json: {
    title: "notifications.json",
    code: `{
  "name": "알림 설정",
  "channels": ["메일", "푸시"],
  "quietHours": { "from": 22, "to": 7 },
  "digest": true,
  "webhook": null,
  "description": "이 설명은 한 줄이 아주 길어서 줄바꿈을 켜면 상자 폭 안에서 여러 줄로 나뉘고, 끄면 옆으로 스크롤해서 읽어야 합니다."
}`,
  },
  html: {
    title: "upload.html",
    code: `<!-- 파일 올리기 -->
<label class="field-label" for="upload">보고서</label>
<input id="upload" type="file" accept=".pdf" required>`,
  },
} as const;
type Lang = keyof typeof samples;

const log = Array.from({ length: 40 }, (_, i) => `${String(i + 1).padStart(2, "0")}:00  회의실 ${(i % 4) + 1} 예약 확인 — 담당자에게 알림을 보냅니다`).join("\n");

const controls = {
  language: ctl.select("language", ["tsx", "css", "sh", "json", "html"] as Lang[], "tsx"),
  showTitle: ctl.bool("title", true, { description: "위쪽 막대의 파일 이름." }),
  showLanguage: ctl.bool("showLanguage", true),
  highlight: ctl.bool("highlight", true),
  copy: ctl.bool("copy", true, { description: "모서리의 복사 버튼." }),
  lineNumbers: ctl.bool("lineNumbers", false),
  startLine: ctl.number("startLine", 1, { min: 1, max: 999, when: (v) => v.lineNumbers === true }),
  wrap: ctl.bool("wrap", false, { description: "긴 줄을 상자 폭에서 줄바꿈합니다." }),
  maxHeight: ctl.number("maxHeight (0 = 없음)", 0, { min: 0, max: 600, step: 40 }),
};

export default function CodeBlockPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        render={(v) => {
          const s = samples[v.language];
          return (
            <CodeBlock
              code={s.code}
              language={v.language}
              title={v.showTitle ? s.title : undefined}
              showLanguage={v.showLanguage}
              highlight={v.highlight}
              copy={v.copy}
              lineNumbers={v.lineNumbers}
              startLine={v.lineNumbers ? v.startLine : undefined}
              wrap={v.wrap}
              maxHeight={v.maxHeight || undefined}
            />
          );
        }}
        code={(v) =>
          snippet(["CodeBlock"], jsx("CodeBlock", {
            code: raw("source"),
            language: v.language,
            title: v.showTitle ? samples[v.language].title : undefined,
            showLanguage: v.showLanguage ? undefined : raw("false"),
            highlight: v.highlight ? undefined : raw("false"),
            copy: v.copy ? undefined : raw("false"),
            lineNumbers: v.lineNumbers,
            startLine: v.lineNumbers ? unless(v.startLine, 1) : undefined,
            wrap: v.wrap,
            maxHeight: v.maxHeight || undefined,
          }))
        }
      />

      <Examples>
        <Example
          title="긴 기록은 상자 안에서 스크롤"
          description="maxHeight보다 길거나 옆으로 넘치면 블록이 이름 있는 포커스 영역이 되어 키보드로도 스크롤합니다. 줄 번호는 선택·복사되지 않습니다."
          stage="fill"
          code={`<CodeBlock code={log} title="회의실 예약 기록" lineNumbers maxHeight={240} />`}
        >
          <CodeBlock code={log} title="회의실 예약 기록" lineNumbers maxHeight={240} />
        </Example>

        <Example
          title="막대 없이"
          description="title이 없고 showLanguage={false}면 위쪽 막대가 없고 복사 버튼이 모서리에 뜹니다. 이름은 label로 줍니다."
          stage="fill"
          code={`<CodeBlock code={install} language="sh" showLanguage={false} label="설치 명령" />`}
        >
          <CodeBlock code={samples.sh.code} language="sh" showLanguage={false} label="설치 명령" />
        </Example>

        <Example
          title="본문 속 코드: .code"
          description="문장 안의 짧은 코드는 CSS 클래스 하나로 씁니다. 긴 식별자는 줄 끝에서 나뉩니다."
          stage="start"
          code={`<p>
  일정을 만들 때는 <code className="code">createEvent({ title, startsAt })</code>를 부르고,
  알림을 끄려면 <code className="code">notifications.digest</code>를 <code className="code">false</code>로 바꿉니다.
</p>`}
        >
          <p className="w-full max-w-2xl">
            일정을 만들 때는 <code className="code">createEvent(&#123; title, startsAt &#125;)</code>를 부르고, 알림을 끄려면{" "}
            <code className="code">notifications.digest</code>를 <code className="code">false</code>로 바꿉니다. 아주 긴 식별자{" "}
            <code className="code">project_billing_invoice_attachment_storage_bucket_name</code>도 줄 끝에서 나뉩니다.
          </p>
        </Example>

        <Example
          title="색 바꾸기"
          description="토큰 색은 블록의 --code-* 변수라 한 곳에서 바꿉니다(comment, keyword, string, number, tag, attr, property, function, variable)."
          stage="fill"
          code={`<CodeBlock
  code={source}
  language="css"
  style={{ "--code-keyword": "var(--color-accent)", "--code-comment": "var(--color-success)" }}
/>`}
        >
          <CodeBlock
            code={samples.css.code}
            language="css"
            title="event-card.css"
            style={{ "--code-keyword": "var(--color-accent)", "--code-comment": "var(--color-success)" } as CSSProperties}
          />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="CodeBlock"
          note="<div>의 속성도 받습니다(children·title 제외). 색칠은 의존성 없는 가벼운 정규식이라 파서처럼 정확하지는 않습니다."
          rows={[
            { name: "code", type: "string", required: true, description: "보여 줄 코드. 끝의 줄바꿈 하나는 빈 줄로 치지 않습니다." },
            { name: "language", type: "string", description: "tsx·jsx·ts·js·css·sh(bash·shell·zsh)·json·html(xml·svg)은 색칠하고, 그 밖의 이름은 막대에 보이기만 합니다." },
            { name: "title", type: "ReactNode", description: "위쪽 막대의 파일 이름이나 설명." },
            { name: "showLanguage", type: "boolean", default: "true", description: "막대에 language를 보입니다(\"text\"는 숨김)." },
            { name: "highlight", type: "boolean", default: "true", description: "아는 언어면 색칠합니다." },
            { name: "copy", type: "boolean", default: "true", description: "모서리의 복사 버튼." },
            { name: "copyLabel", type: "string", default: '"코드 복사"', description: "복사 버튼의 이름." },
            { name: "copiedLabel", type: "string", default: '"복사했습니다"', description: "복사 뒤 읽어 주는 문구." },
            { name: "lineNumbers", type: "boolean", description: "줄 번호 칸. 선택·복사되지 않습니다." },
            { name: "startLine", type: "number", default: "1", description: "첫 줄의 번호." },
            { name: "wrap", type: "boolean", description: "긴 줄을 옆으로 스크롤하지 않고 줄바꿈합니다." },
            { name: "maxHeight", type: "number | string", description: "이보다 길면 블록 안에서 스크롤(숫자는 px)." },
            { name: "label", type: "string", default: "title(글자일 때) 또는 \"코드\"", description: "스크롤되는 영역의 이름." },
          ]}
        />
      </Props>
    </>
  );
}
