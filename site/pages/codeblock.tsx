import type { CSSProperties } from "react";
import { CodeBlock } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const samples = {
  tsx: {
    title: "SaveCard.tsx",
    code: `import { Button, toast } from "@yakihyuk0728/stratum-ui";

// ${tr("결제 수단을 저장하고 알립니다", "Saves the payment method and confirms it")}
export function SaveCard({ cardId }: { cardId: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button loading={busy} onClick={async () => {
      setBusy(true);
      await saveCard(cardId, { retries: 3 });
      toast("${tr("카드를 저장했습니다", "Card saved")}", { tone: "success" });
    }}>
      ${tr("저장", "Save")}
    </Button>
  );
}`,
  },
  css: {
    title: "event-card.css",
    code: `/* ${tr("팀 일정 카드", "Team event card")} */
.event-card {
  padding: 12px 16px;
  border-radius: var(--radius-md);
  transition: background 180ms ease-out;
}
.event-card:hover { background: var(--color-hover); }
@media (min-width: 640px) { .event-card { display: grid; } }`,
  },
  sh: {
    title: tr("설치", "Install"),
    code: `# ${tr("설치하고 빌드합니다", "Install and build")}
$ npm install @yakihyuk0728/stratum-ui react react-dom
$ npm run build && echo "${tr("완료", "Done")}: $HOME" | tee build.log`,
  },
  json: {
    title: "notifications.json",
    code: `{
  "name": "${tr("알림 설정", "Notification settings")}",
  "channels": [${tr('"메일", "푸시"', '"email", "push"')}],
  "quietHours": { "from": 22, "to": 7 },
  "digest": true,
  "webhook": null,
  "description": "${tr("이 설명은 한 줄이 아주 길어서 줄바꿈을 켜면 상자 폭 안에서 여러 줄로 나뉘고, 끄면 옆으로 스크롤해서 읽어야 합니다.", "This description is one very long line: with wrap on it breaks into several lines within the box, and with wrap off you scroll sideways to read it.")}"
}`,
  },
  html: {
    title: "upload.html",
    code: `<!-- ${tr("파일 올리기", "File upload")} -->
<label class="field-label" for="upload">${tr("보고서", "Report")}</label>
<input id="upload" type="file" accept=".pdf" required>`,
  },
} as const;
type Lang = keyof typeof samples;

const log = Array.from({ length: 40 }, (_, i) => tr(
  `${String(i + 1).padStart(2, "0")}:00  회의실 ${(i % 4) + 1} 예약 확인 — 담당자에게 알림을 보냅니다`,
  `${String(i + 1).padStart(2, "0")}:00  Room ${(i % 4) + 1} booking confirmed — notifying the organizer`,
)).join("\n");

const LOG_TITLE = tr("회의실 예약 기록", "Room booking log");
const INSTALL_LABEL = tr("설치 명령", "Install command");

const controls = {
  language: ctl.select("language", ["tsx", "css", "sh", "json", "html"] as Lang[], "tsx"),
  showTitle: ctl.bool("title", true, { description: tr("위쪽 막대의 파일 이름.", "File name in the top bar.") }),
  showLanguage: ctl.bool("showLanguage", true),
  highlight: ctl.bool("highlight", true),
  copy: ctl.bool("copy", true, { description: tr("모서리의 복사 버튼.", "Copy button in the corner.") }),
  lineNumbers: ctl.bool("lineNumbers", false),
  startLine: ctl.number("startLine", 1, { min: 1, max: 999, when: (v) => v.lineNumbers === true }),
  wrap: ctl.bool("wrap", false, { description: tr("긴 줄을 상자 폭에서 줄바꿈합니다.", "Wraps long lines to the box width.") }),
  maxHeight: ctl.number(tr("maxHeight (0 = 없음)", "maxHeight (0 = none)"), 0, { min: 0, max: 600, step: 40 }),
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
          title={tr("긴 기록은 상자 안에서 스크롤", "Long logs scroll inside the box")}
          description={tr("Tab으로 들어가 화살표로 스크롤해 보세요. 줄 번호는 복사되지 않습니다.", "Tab in and scroll with the arrow keys. Line numbers aren't copied.")}
          stage="fill"
          code={`<CodeBlock code={log} title="${LOG_TITLE}" lineNumbers maxHeight={240} />`}
        >
          <CodeBlock code={log} title={LOG_TITLE} lineNumbers maxHeight={240} />
        </Example>

        <Example
          title={tr("막대 없이", "Without the bar")}
          description={tr("title도 언어 표시도 없으면 막대가 사라집니다. 이름은 label로.", "With no title and no language shown, the bar goes away. Name it with label.")}
          stage="fill"
          code={`<CodeBlock code={install} language="sh" showLanguage={false} label="${INSTALL_LABEL}" />`}
        >
          <CodeBlock code={samples.sh.code} language="sh" showLanguage={false} label={INSTALL_LABEL} />
        </Example>

        <Example
          title={tr("본문 속 코드: .code", "Inline code: .code")}
          description={tr("문장 속 짧은 코드는 클래스 하나로 씁니다.", "Short code within a sentence takes a single class.")}
          stage="start"
          code={tr(`<p>
  일정을 만들 때는 <code className="code">createEvent({ title, startsAt })</code>를 부르고,
  알림을 끄려면 <code className="code">notifications.digest</code>를 <code className="code">false</code>로 바꿉니다.
</p>`, `<p>
  To create an event, call <code className="code">createEvent({ title, startsAt })</code>;
  to mute notifications, set <code className="code">notifications.digest</code> to <code className="code">false</code>.
</p>`)}
        >
          {tr(
            <p className="w-full max-w-2xl">
              일정을 만들 때는 <code className="code">createEvent(&#123; title, startsAt &#125;)</code>를 부르고, 알림을 끄려면{" "}
              <code className="code">notifications.digest</code>를 <code className="code">false</code>로 바꿉니다. 아주 긴 식별자{" "}
              <code className="code">project_billing_invoice_attachment_storage_bucket_name</code>도 줄 끝에서 나뉩니다.
            </p>,
            <p className="w-full max-w-2xl">
              To create an event, call <code className="code">createEvent(&#123; title, startsAt &#125;)</code>; to mute notifications, set{" "}
              <code className="code">notifications.digest</code> to <code className="code">false</code>. Even a very long identifier like{" "}
              <code className="code">project_billing_invoice_attachment_storage_bucket_name</code> breaks at the line end.
            </p>,
          )}
        </Example>

        <Example
          title={tr("색 바꾸기", "Custom colors")}
          description={tr("토큰 색은 블록의 --code-* 변수로 바꿉니다.", "Change token colors with the block's --code-* variables.")}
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
          note={tr("<div> 속성도 받습니다(children·title 제외). 색칠은 가벼운 정규식이라 파서만큼 정확하지 않습니다.", "Also takes <div> attributes (except children and title). Highlighting uses light regexes, so it's less exact than a parser.")}
          rows={[
            { name: "code", type: "string", required: true, description: tr("보여 줄 코드. 끝의 줄바꿈 하나는 빈 줄로 치지 않습니다.", "The code to show. A single trailing newline doesn't count as an empty line.") },
            { name: "language", type: "string", description: tr("tsx·jsx·ts·js·css·sh(bash·shell·zsh)·json·html(xml·svg)은 색칠합니다. 그 밖의 이름은 표시만.", "Highlights tsx, jsx, ts, js, css, sh (bash, shell, zsh), json and html (xml, svg). Other names are only displayed.") },
            { name: "title", type: "ReactNode", description: tr("위쪽 막대의 파일 이름이나 설명.", "File name or caption in the top bar.") },
            { name: "showLanguage", type: "boolean", default: "true", description: tr("막대에 language를 보입니다(\"text\"는 숨김).", "Shows language in the bar (hidden for \"text\").") },
            { name: "highlight", type: "boolean", default: "true", description: tr("아는 언어면 색칠합니다.", "Highlights known languages.") },
            { name: "copy", type: "boolean", default: "true", description: tr("모서리의 복사 버튼.", "Copy button in the corner.") },
            { name: "copyLabel", type: "string", default: tr('"코드 복사"', '"Copy code"'), description: tr("복사 버튼의 이름.", "Accessible name of the copy button.") },
            { name: "copiedLabel", type: "string", default: tr('"복사했습니다"', '"Copied"'), description: tr("복사 뒤 읽어 주는 문구.", "Announced after copying.") },
            { name: "lineNumbers", type: "boolean", description: tr("줄 번호 칸. 선택·복사되지 않습니다.", "Line number gutter. Not selectable or copied.") },
            { name: "startLine", type: "number", default: "1", description: tr("첫 줄의 번호.", "Number of the first line.") },
            { name: "wrap", type: "boolean", description: tr("옆으로 스크롤하는 대신 줄바꿈합니다.", "Wraps lines instead of scrolling sideways.") },
            { name: "maxHeight", type: "number | string", description: tr("이보다 길면 블록 안에서 스크롤(숫자는 px).", "Scrolls inside the block past this height (numbers are px).") },
            { name: "label", type: "string", default: tr("title(글자일 때) 또는 \"코드\"", "title (if text) or \"Code\""), description: tr("스크롤되는 영역의 이름.", "Accessible name of the scroll area.") },
          ]}
        />
      </Props>
    </>
  );
}
