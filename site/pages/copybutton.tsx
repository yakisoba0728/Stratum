import { useState } from "react";
import { Button, CopyButton, Field, Input, copyText, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const COPIED = tr("복사했습니다", "Copied");
const INVITE_LINK = tr("초대 링크", "Invite link");
const COPY_INVITE = tr("초대 링크 복사", "Copy invite link");
const COPY_PAYMENT = tr("결제 번호 복사", "Copy payment ID");

const controls = {
  showLabel: ctl.bool("showLabel", false, { description: tr("아이콘 옆에 글자를 보입니다.", "Shows text next to the icon.") }),
  variant: ctl.radio("variant", ["secondary", "primary", "transparent"], "secondary", { when: (v) => v.showLabel === true }),
  iconSize: ctl.radio("size", ["md", "sm", "xs"], "sm", { when: (v) => v.showLabel !== true }),
  labelSize: ctl.radio("size", ["md", "sm"], "sm", { when: (v) => v.showLabel === true }),
  label: ctl.text("label", tr("초대 코드 복사", "Copy invite code")),
  copiedLabel: ctl.text("copiedLabel", COPIED),
  timeout: ctl.number("timeout", 1500, { min: 500, max: 6000, step: 500, description: tr("체크가 머무는 시간(ms).", "How long the check stays (ms).") }),
  fail: ctl.bool(tr("실패 흉내", "Simulate failure"), false, { description: tr("value 함수가 던지면 실패로 표시합니다.", "If the value function throws, it shows a failure.") }),
  disabled: ctl.bool("disabled"),
};

const REPORT_PATH = tr("file:///보고서.pdf", "file:///report.pdf");
const COPY_PATH = tr("경로 복사", "Copy path");
const COPY_KEY = tr("API 키 복사", "Copy API key");
const COPIED_SHORT = tr("복사됨", "Copied!");

function InviteExample() {
  const [n, setN] = useState(1);
  return (
    <div className="grid w-full max-w-md gap-2">
      <Field label={INVITE_LINK} description={tr("링크는 누를 때 만들어집니다(value에 함수).", "The link is made at click time (a function as value).")}>
        <div className="flex items-center gap-2">
          <Input readOnly value={`https://example.com/invite/${n}`} className="min-w-0 flex-1" />
          <CopyButton
            value={() => `https://example.com/invite/${n}`}
            label={COPY_INVITE}
            size="md"
            onCopied={() => setN((x) => x + 1)}
          />
        </div>
      </Field>
    </div>
  );
}

function CopyTextExample() {
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        const ok = await copyText(tr("결제 번호 8841-2290", "Payment ID 8841-2290"));
        toast(ok ? tr("결제 번호를 복사했습니다", "Payment ID copied") : tr("복사하지 못했습니다", "Couldn't copy"), { tone: ok ? "success" : "danger" });
      }}
    >
      {COPY_PAYMENT}
    </Button>
  );
}

export default function CopyButtonPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <CopyButton
            key={`${v.showLabel}-${v.fail}`}
            value={v.fail ? () => { throw new Error(tr("아직 코드가 없습니다", "No code yet")); } : "TEAM-2026-ALPHA"}
            label={v.label}
            copiedLabel={v.copiedLabel}
            timeout={v.timeout}
            showLabel={v.showLabel}
            variant={v.variant}
            size={v.showLabel ? v.labelSize : v.iconSize}
            disabled={v.disabled}
          />
        )}
        code={(v) =>
          snippet(["CopyButton"], jsx("CopyButton", {
            value: v.fail ? raw("() => makeCode()") : "TEAM-2026-ALPHA",
            label: unless(v.label, tr("복사", "Copy")),
            copiedLabel: unless(v.copiedLabel, COPIED),
            timeout: unless(v.timeout, 1500),
            showLabel: v.showLabel,
            variant: v.showLabel ? unless(v.variant, "secondary") : undefined,
            size: v.showLabel ? unless(v.labelSize, "sm") : unless(v.iconSize, "sm"),
            disabled: v.disabled,
          }))
        }
      />

      <Examples>
        <Example
          title={tr("입력란 옆의 복사", "Copy next to an input")}
          description={tr("value가 함수면 누르는 순간의 값을 복사합니다.", "When value is a function, it copies the value at the moment of the click.")}
          code={`const [n, setN] = useState(1);

<Field label="${INVITE_LINK}">
  <div className="flex items-center gap-2">
    <Input readOnly value={\`https://example.com/invite/\${n}\`} className="min-w-0 flex-1" />
    <CopyButton
      value={() => \`https://example.com/invite/\${n}\`}
      label="${COPY_INVITE}"
      size="md"
      onCopied={() => setN((x) => x + 1)}
    />
  </div>
</Field>`}
        >
          <InviteExample />
        </Example>

        <Example
          title={tr("글자와 함께", "With text")}
          description={tr("'복사했습니다'로 바뀌어도 폭이 그대로입니다.", "The width holds when the text changes to “Copied”.")}
          code={`<CopyButton value="8841-2290" showLabel label="${COPY_PAYMENT}" />
<CopyButton value="${REPORT_PATH}" showLabel variant="transparent" label="${COPY_PATH}" />
<CopyButton value="sk_live_51H…" showLabel variant="primary" size="md" label="${COPY_KEY}" copiedLabel="${COPIED_SHORT}" />`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value="8841-2290" showLabel label={COPY_PAYMENT} />
            <CopyButton value={REPORT_PATH} showLabel variant="transparent" label={COPY_PATH} />
            <CopyButton value="sk_live_51H…" showLabel variant="primary" size="md" label={COPY_KEY} copiedLabel={COPIED_SHORT} />
          </div>
        </Example>

        <Example
          title={tr("copyText 함수", "The copyText function")}
          description={tr("버튼 없이 복사만 할 때. Clipboard API가 막히면 다른 방법으로 다시 시도합니다.", "For copying without the button. If the Clipboard API is blocked, it retries another way.")}
          code={`<Button
  variant="secondary"
  onClick={async () => {
    const ok = await copyText("${tr("결제 번호 8841-2290", "Payment ID 8841-2290")}");
    toast(ok ? "${tr("결제 번호를 복사했습니다", "Payment ID copied")}" : "${tr("복사하지 못했습니다", "Couldn't copy")}", { tone: ok ? "success" : "danger" });
  }}
>
  ${COPY_PAYMENT}
</Button>`}
        >
          <CopyTextExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="CopyButton"
          note={tr("네이티브 <button> 속성도 받습니다(value·children 제외). onClick에서 preventDefault하면 복사하지 않습니다.", "Also takes native <button> attributes (except value and children). Calling preventDefault in onClick skips the copy.")}
          rows={[
            { name: "value", type: "string | (() => string)", required: true, description: tr("복사할 글자 또는 그것을 돌려주는 함수. 함수가 던지면 실패.", "The text to copy, or a function that returns it. A throw counts as failure.") },
            { name: "label", type: "string", default: tr('"복사"', '"Copy"'), description: tr("접근 가능한 이름이자 showLabel일 때의 글자. 복사 뒤에도 그대로.", "Accessible name, and the text with showLabel. Unchanged after copying.") },
            { name: "copiedLabel", type: "string", default: tr('"복사했습니다"', '"Copied"'), description: tr("복사한 뒤 읽어 주는 문구(showLabel이면 보임).", "Announced after copying (shown with showLabel).") },
            { name: "failedLabel", type: "string", default: tr('"복사하지 못했습니다. 직접 선택해 복사하세요"', '"Couldn\'t copy. Select the text and copy it manually"'), description: tr("클립보드가 거절했을 때 읽어 주는 문구. title로도 보입니다.", "Announced when the clipboard refuses. Also shown as title.") },
            { name: "timeout", type: "number", default: "1500", description: tr("체크 표시가 머무는 시간(ms). 실패 표시는 최소 3초.", "How long the check stays (ms). The failure state lasts at least 3s.") },
            { name: "showLabel", type: "boolean", description: tr("아이콘 옆에 label을 보입니다(Button 모양).", "Shows label next to the icon (Button style).") },
            { name: "variant", type: '"primary" | "secondary" | "transparent"', default: '"secondary"', description: tr("showLabel일 때 Button의 변형.", "The Button variant with showLabel.") },
            { name: "size", type: '"md" | "sm" | "xs"', default: '"sm"', description: tr("아이콘만: 40·34·28px. showLabel: md 또는 sm.", "Icon only: 40, 34 or 28px. With showLabel: md or sm.") },
            { name: "onCopied", type: "(text: string) => void", description: tr("글자를 쓴 뒤.", "Called after the text is written.") },
            { name: "onCopyError", type: "() => void", description: tr("복사가 거절됐거나 value가 던졌을 때.", "Called when copying is refused or value throws.") },
          ]}
        />
        <PropsTable
          title="copyText"
          note={tr("React 없이도 부를 수 있습니다.", "Callable without React.")}
          rows={[
            { name: "text", type: "string", required: true, description: tr("복사할 글자.", "The text to copy.") },
            { name: "near", type: "Element | null", description: tr("대체 경로의 숨은 textarea를 둘 곳. 모달 안에서는 누른 버튼을 줍니다.", "Where the fallback's hidden textarea goes. Inside a modal, pass the clicked button.") },
            { name: tr("(반환)", "(returns)"), type: "Promise<boolean>", description: tr("썼으면 true, 거절되면 false(직접 복사하라고 안내하세요).", "true if written, false if refused (ask the user to copy manually).") },
          ]}
        />
      </Props>
    </>
  );
}
