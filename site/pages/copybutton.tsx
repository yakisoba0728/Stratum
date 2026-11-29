import { useState } from "react";
import { Button, CopyButton, Field, Input, copyText, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  showLabel: ctl.bool("showLabel", false, { description: "아이콘 옆에 글자를 보여 줍니다(Button 모양)." }),
  variant: ctl.radio("variant", ["secondary", "primary", "transparent"], "secondary", { when: (v) => v.showLabel === true }),
  iconSize: ctl.radio("size", ["md", "sm", "xs"], "sm", { when: (v) => v.showLabel !== true }),
  labelSize: ctl.radio("size", ["md", "sm"], "sm", { when: (v) => v.showLabel === true }),
  label: ctl.text("label", "초대 코드 복사"),
  copiedLabel: ctl.text("copiedLabel", "복사했습니다"),
  timeout: ctl.number("timeout", 1500, { min: 500, max: 6000, step: 500, description: "체크가 머무는 시간(ms)." }),
  fail: ctl.bool("실패 흉내", false, { description: "value 함수가 던져 실패 표시를 봅니다." }),
  disabled: ctl.bool("disabled"),
};

function InviteExample() {
  const [n, setN] = useState(1);
  return (
    <div className="grid w-full max-w-md gap-2">
      <Field label="초대 링크" description="링크는 누를 때 만들어집니다(value에 함수).">
        <div className="flex items-center gap-2">
          <Input readOnly value={`https://example.com/invite/${n}`} className="min-w-0 flex-1" />
          <CopyButton
            value={() => `https://example.com/invite/${n}`}
            label="초대 링크 복사"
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
        const ok = await copyText("결제 번호 8841-2290");
        toast(ok ? "결제 번호를 복사했습니다" : "복사하지 못했습니다", { tone: ok ? "success" : "danger" });
      }}
    >
      결제 번호 복사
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
            value={v.fail ? () => { throw new Error("아직 코드가 없습니다"); } : "TEAM-2026-ALPHA"}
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
            label: unless(v.label, "복사"),
            copiedLabel: unless(v.copiedLabel, "복사했습니다"),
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
          title="입력란 옆의 복사"
          description="value에 함수를 주면 누르는 순간의 글자를 복사합니다. 버튼 이름은 그대로이고 결과(복사했습니다)는 화면 밖 polite 영역이 읽어 줍니다."
          code={`const [n, setN] = useState(1);

<Field label="초대 링크">
  <div className="flex items-center gap-2">
    <Input readOnly value={\`https://example.com/invite/\${n}\`} className="min-w-0 flex-1" />
    <CopyButton
      value={() => \`https://example.com/invite/\${n}\`}
      label="초대 링크 복사"
      size="md"
      onCopied={() => setN((x) => x + 1)}
    />
  </div>
</Field>`}
        >
          <InviteExample />
        </Example>

        <Example
          title="글자와 함께"
          description="showLabel이면 Button 모양이 되고, 모든 문구를 한 칸에 겹쳐 두어 '복사했습니다'로 바뀌어도 폭이 변하지 않습니다."
          code={`<CopyButton value="8841-2290" showLabel label="결제 번호 복사" />
<CopyButton value="file:///보고서.pdf" showLabel variant="transparent" label="경로 복사" />
<CopyButton value="sk_live_51H…" showLabel variant="primary" size="md" label="API 키 복사" copiedLabel="복사됨" />`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value="8841-2290" showLabel label="결제 번호 복사" />
            <CopyButton value="file:///보고서.pdf" showLabel variant="transparent" label="경로 복사" />
            <CopyButton value="sk_live_51H…" showLabel variant="primary" size="md" label="API 키 복사" copiedLabel="복사됨" />
          </div>
        </Example>

        <Example
          title="copyText 함수"
          description="버튼 없이 복사만 필요할 때. Clipboard API를 쓰고, 막히면(http, 권한) 숨은 textarea의 copy 명령으로 다시 시도합니다. 둘 다 안 되면 false."
          code={`<Button
  variant="secondary"
  onClick={async () => {
    const ok = await copyText("결제 번호 8841-2290");
    toast(ok ? "결제 번호를 복사했습니다" : "복사하지 못했습니다", { tone: ok ? "success" : "danger" });
  }}
>
  결제 번호 복사
</Button>`}
        >
          <CopyTextExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="CopyButton"
          note="네이티브 <button>의 속성도 받습니다(value·children 제외). 기본 type은 &quot;button&quot;이고, onClick에서 preventDefault하면 복사하지 않습니다."
          rows={[
            { name: "value", type: "string | (() => string)", required: true, description: "복사할 글자, 또는 누를 때 글자를 돌려주는 함수. 함수가 던지면 실패로 표시합니다." },
            { name: "label", type: "string", default: '"복사"', description: "접근 가능한 이름이자 showLabel일 때 보이는 글자. 결과가 보이는 동안에도 바뀌지 않습니다." },
            { name: "copiedLabel", type: "string", default: '"복사했습니다"', description: "복사한 뒤 읽어 주는(showLabel이면 보이는) 문구." },
            { name: "failedLabel", type: "string", default: '"복사하지 못했습니다. 직접 선택해 복사하세요"', description: "클립보드가 거절했을 때 읽어 주는 문구. 보이는 버튼에서는 title로." },
            { name: "timeout", type: "number", default: "1500", description: "체크가 머문 뒤 복사 아이콘으로 돌아오기까지(ms). 실패 표시는 적어도 3초." },
            { name: "showLabel", type: "boolean", description: "아이콘 옆에 label을 보입니다(Button 모양). 없으면 IconButton처럼 아이콘만." },
            { name: "variant", type: '"primary" | "secondary" | "transparent"', default: '"secondary"', description: "showLabel일 때 Button의 변형." },
            { name: "size", type: '"md" | "sm" | "xs"', default: '"sm"', description: "아이콘만: 40·34·28px. showLabel: md 또는 sm." },
            { name: "onCopied", type: "(text: string) => void", description: "글자를 쓴 뒤." },
            { name: "onCopyError", type: "() => void", description: "Clipboard API와 copy 명령이 모두 거절됐을 때(또는 value가 던졌을 때)." },
          ]}
        />
        <PropsTable
          title="copyText"
          note="React 없이 어디서나 부르는 함수입니다."
          rows={[
            { name: "text", type: "string", required: true, description: "복사할 글자." },
            { name: "near", type: "Element | null", description: "예전 방식의 숨은 textarea를 둘 곳(누른 버튼). 모달 대화상자 안에서도 선택되게." },
            { name: "(반환)", type: "Promise<boolean>", description: "썼으면 true, 두 방법 모두 거절되면 false(직접 선택해 복사하라고 안내하세요)." },
          ]}
        />
      </Props>
    </>
  );
}
