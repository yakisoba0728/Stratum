import { useState } from "react";
import { Button, Field, Input, OtpInput, cleanOtp, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  length: ctl.number("length", 6, { min: 4, max: 8 }),
  type: ctl.radio("type", ["numeric", "alphanumeric"], "numeric"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  mask: ctl.bool("mask"),
  invalid: ctl.bool("invalid"),
  disabled: ctl.bool("disabled"),
  readOnly: ctl.bool("readOnly"),
};

function LoginExample() {
  return (
    <form
      className="grid w-full max-w-sm gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        toast(`코드 ${new FormData(e.currentTarget).get("otp")}로 로그인했습니다`, { tone: "success" });
        e.currentTarget.reset();
      }}
    >
      <Field label="인증 앱의 6자리 코드" required description="Google Authenticator나 1Password에 보이는 코드입니다.">
        <OtpInput name="otp" />
      </Field>
      <div className="flex gap-2">
        <Button type="submit">로그인</Button>
        <Button type="reset" variant="secondary">지우기</Button>
      </div>
    </form>
  );
}

function InviteExample() {
  const [code, setCode] = useState("");
  return (
    <div className="grid w-full max-w-md gap-2">
      <Field label="팀 초대 코드" description="영문과 숫자 8자. 소문자로 쳐도 대문자로 바뀝니다.">
        <OtpInput
          type="alphanumeric"
          length={8}
          value={code}
          onValueChange={(v) => setCode(v.toUpperCase())}
          onComplete={(c) => toast(`초대 코드 ${c.toUpperCase()}를 확인하는 중…`, { tone: "info" })}
        />
      </Field>
      <p className="font-mono text-xs text-text-hint">value: {code || "—"}</p>
    </div>
  );
}

function CleanExample() {
  const [raw, setRaw] = useState("１２３-４５６");
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Field label="받은 그대로의 글자" description="전각 숫자, 하이픈, 공백을 섞어 보세요.">
        <Input value={raw} onChange={(e) => setRaw(e.target.value)} />
      </Field>
      <dl className="grid gap-1 font-mono text-sm" style={{ gridTemplateColumns: "auto 1fr" }}>
        <dt className="text-text-hint">numeric</dt><dd className="m-0">"{cleanOtp(raw)}"</dd>
        <dt className="text-text-hint">alphanumeric</dt><dd className="m-0">"{cleanOtp(raw, "alphanumeric")}"</dd>
      </dl>
    </div>
  );
}

export default function OtpInputPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="네이티브 input 하나를 칸으로 그립니다. 붙여넣기, 문자 자동 완성(one-time-code), 한글 IME, 폼 제출이 그대로 동작합니다. 마지막 칸을 채우면 onComplete."
        render={(v) => (
          <Field label="인증 코드" disabled={v.disabled}>
            <OtpInput
              key={`${v.length}${v.type}${v.readOnly}`}
              length={v.length}
              type={v.type}
              size={v.size}
              mask={v.mask}
              invalid={v.invalid}
              readOnly={v.readOnly}
              defaultValue={v.readOnly ? "80801755".slice(0, v.length) : undefined}
              onComplete={(c) => toast(`입력 완료: ${c}`)}
            />
          </Field>
        )}
        code={(v) =>
          snippet(["Field", "OtpInput"], jsx("Field", { label: "인증 코드", disabled: v.disabled }, jsx("OtpInput", {
            length: unless(v.length, 6), type: unless(v.type, "numeric"), size: unless(v.size, "md"), mask: v.mask, invalid: v.invalid, readOnly: v.readOnly,
            onComplete: raw("(code) => verify(code)"),
          })))
        }
      />

      <Examples>
        <Example
          title="2단계 인증 로그인"
          description="Field 안에서 required면, 몇 칸 비운 채로 제출할 때 &quot;6자리를 모두 입력하세요. n자리가 남았습니다.&quot;가 칸 아래에 보입니다. 값은 name으로 폼에 실립니다."
          code={`<form onSubmit={login}>
  <Field label="인증 앱의 6자리 코드" required description="Google Authenticator나 1Password에 보이는 코드입니다.">
    <OtpInput name="otp" />
  </Field>
  <Button type="submit">로그인</Button>
  <Button type="reset" variant="secondary">지우기</Button>
</form>`}
        >
          <LoginExample />
        </Example>

        <Example
          title="영숫자 초대 코드"
          description="제어 값으로 두고 onValueChange에서 대문자로 바꿉니다."
          code={`const [code, setCode] = useState("");

<Field label="팀 초대 코드" description="영문과 숫자 8자. 소문자로 쳐도 대문자로 바뀝니다.">
  <OtpInput
    type="alphanumeric"
    length={8}
    value={code}
    onValueChange={(v) => setCode(v.toUpperCase())}
    onComplete={checkInvite}
  />
</Field>`}
        >
          <InviteExample />
        </Example>

        <Example
          title="서버에서도 같은 정리: cleanOtp"
          description="cleanOtp는 React 없는 순수 함수라 서버 액션에서 제출된 코드를 칸과 같은 규칙으로 정리할 수 있습니다. 전각 글자는 ASCII로, 그 밖의 글자는 버립니다."
          code={`import { cleanOtp } from "@yakihyuk0728/stratum-ui";

cleanOtp("１２３-４５６");                 // "123456"
cleanOtp("ab-12 cd", "alphanumeric");   // "ab12cd"`}
        >
          <CleanExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="OtpInput"
          note="네이티브 <input>의 속성(type·value·defaultValue·size·maxLength·minLength 제외)을 받습니다. Field 밖이고 레이블이 없으면 aria-label을 주세요."
          rows={[
            { name: "length", type: "number", default: "6", description: "글자 수(칸 수)." },
            { name: "value", type: "string", description: "제어 값." },
            { name: "defaultValue", type: "string", default: '""', description: "비제어 첫 값." },
            { name: "onValueChange", type: "(value: string) => void", description: "바뀔 때마다(정리된 값)." },
            { name: "onComplete", type: "(code: string) => void", description: "마지막 칸을 채웠을 때(입력·붙여넣기·자동 완성)." },
            { name: "type", type: '"numeric" | "alphanumeric"', default: '"numeric"', description: "숫자만(폰은 숫자 키패드) 또는 영문과 숫자." },
            { name: "mask", type: "boolean", description: "글자를 •로 그립니다(값은 그대로)." },
            { name: "invalid", type: "boolean", description: "칸을 invalid로 표시. Field 안에서는 Field의 오류가 대신합니다." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "칸 크기." },
            { name: "incompleteMessage", type: "(missing: number, length: number) => string", default: '"…자리를 모두 입력하세요. …자리가 남았습니다."', description: "일부만 채웠을 때의 제약 메시지." },
          ]}
        />
        <PropsTable
          title="cleanOtp(text, type?)"
          note="(text: string, type: OtpInputType = &quot;numeric&quot;) => string"
          rows={[
            { name: "text", type: "string", required: true, description: "정리할 글자. NFKC로 정규화합니다(전각 → ASCII)." },
            { name: "type", type: '"numeric" | "alphanumeric"', default: '"numeric"', description: "남길 글자 종류. 나머지(공백, -, 한글)는 버립니다." },
          ]}
        />
      </Props>
    </>
  );
}
