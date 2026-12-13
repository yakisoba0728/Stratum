import { useState } from "react";
import { Button, Field, Input, OtpInput, cleanOtp, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  length: ctl.number("length", 6, { min: 4, max: 8 }),
  type: ctl.radio("type", ["numeric", "alphanumeric"], "numeric"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  mask: ctl.bool("mask"),
  invalid: ctl.bool("invalid"),
  disabled: ctl.bool("disabled"),
  readOnly: ctl.bool("readOnly"),
};

const CODE_LABEL = tr("인증 앱의 6자리 코드", "6-digit code from your authenticator app");
const CODE_HINT = tr("Google Authenticator나 1Password에 보이는 코드입니다.", "The code shown in Google Authenticator or 1Password.");
const INVITE_LABEL = tr("팀 초대 코드", "Team invite code");
const INVITE_HINT = tr("영문과 숫자 8자. 소문자로 쳐도 대문자로 바뀝니다.", "8 letters and digits. Lowercase turns into uppercase.");
const VERIFY = tr("인증 코드", "Verification code");

function LoginExample() {
  return (
    <form
      className="grid w-full max-w-sm gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const otp = new FormData(e.currentTarget).get("otp");
        toast(tr(`코드 ${otp}로 로그인했습니다`, `Signed in with code ${otp}`), { tone: "success" });
        e.currentTarget.reset();
      }}
    >
      <Field label={CODE_LABEL} required description={CODE_HINT}>
        <OtpInput name="otp" />
      </Field>
      <div className="flex gap-2">
        <Button type="submit">{tr("로그인", "Sign in")}</Button>
        <Button type="reset" variant="secondary">{tr("지우기", "Clear")}</Button>
      </div>
    </form>
  );
}

function InviteExample() {
  const [code, setCode] = useState("");
  return (
    <div className="grid w-full max-w-md gap-2">
      <Field label={INVITE_LABEL} description={INVITE_HINT}>
        <OtpInput
          type="alphanumeric"
          length={8}
          value={code}
          onValueChange={(v) => setCode(v.toUpperCase())}
          onComplete={(c) => toast(tr(`초대 코드 ${c.toUpperCase()}를 확인하는 중…`, `Checking invite code ${c.toUpperCase()}…`), { tone: "info" })}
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
      <Field label={tr("받은 그대로의 글자", "Text as received")} description={tr("전각 숫자, 하이픈, 공백을 섞어 보세요.", "Mix in full-width digits, hyphens and spaces.")}>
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
        description={tr("네이티브 input 하나를 칸으로 그립니다. 마지막 칸을 채우면 onComplete.", "One native input, drawn as boxes. Filling the last box calls onComplete.")}
        render={(v) => (
          <Field label={VERIFY} disabled={v.disabled}>
            <OtpInput
              key={`${v.length}${v.type}${v.readOnly}`}
              length={v.length}
              type={v.type}
              size={v.size}
              mask={v.mask}
              invalid={v.invalid}
              readOnly={v.readOnly}
              defaultValue={v.readOnly ? "80801755".slice(0, v.length) : undefined}
              onComplete={(c) => toast(tr(`입력 완료: ${c}`, `Entered: ${c}`))}
            />
          </Field>
        )}
        code={(v) =>
          snippet(["Field", "OtpInput"], jsx("Field", { label: VERIFY, disabled: v.disabled }, jsx("OtpInput", {
            length: unless(v.length, 6), type: unless(v.type, "numeric"), size: unless(v.size, "md"), mask: v.mask, invalid: v.invalid, readOnly: v.readOnly,
            onComplete: raw("(code) => verify(code)"),
          })))
        }
      />

      <Examples>
        <Example
          title={tr("2단계 인증 로그인", "Two-factor sign-in")}
          description={tr("몇 칸 비운 채로 제출해 보세요. 남은 자리 수가 오류로 뜹니다.", "Submit with a few boxes empty. The error says how many are left.")}
          code={`<form onSubmit={login}>
  <Field label="${CODE_LABEL}" required description="${CODE_HINT}">
    <OtpInput name="otp" />
  </Field>
  <Button type="submit">${tr("로그인", "Sign in")}</Button>
  <Button type="reset" variant="secondary">${tr("지우기", "Clear")}</Button>
</form>`}
        >
          <LoginExample />
        </Example>

        <Example
          title={tr("영숫자 초대 코드", "Alphanumeric invite code")}
          description={tr("제어 값으로 두고 onValueChange에서 대문자로 바꿉니다.", "Keep it controlled and uppercase the value in onValueChange.")}
          code={`const [code, setCode] = useState("");

<Field label="${INVITE_LABEL}" description="${INVITE_HINT}">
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
          title={tr("서버에서도 같은 정리: cleanOtp", "The same cleanup on the server: cleanOtp")}
          description={tr("React 없는 순수 함수라 서버 액션에서도 칸과 같은 규칙으로 정리합니다.", "A pure function with no React, so a server action can clean input by the same rules as the boxes.")}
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
          note={tr("네이티브 <input> 속성을 받습니다(type·value·defaultValue·size·maxLength·minLength 제외). 레이블 없이 Field 밖에 두면 aria-label을 주세요.", "Takes native <input> attributes (except type, value, defaultValue, size, maxLength and minLength). Outside a Field with no label, give it an aria-label.")}
          rows={[
            { name: "length", type: "number", default: "6", description: tr("글자 수(칸 수).", "Number of characters (boxes).") },
            { name: "value", type: "string", description: tr("제어 값.", "The controlled value.") },
            { name: "defaultValue", type: "string", default: '""', description: tr("비제어 첫 값.", "The uncontrolled initial value.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("바뀔 때마다. 정리된 값을 받습니다.", "Called on every change, with the cleaned value.") },
            { name: "onComplete", type: "(code: string) => void", description: tr("마지막 칸을 채웠을 때.", "Called when the last box is filled.") },
            { name: "type", type: '"numeric" | "alphanumeric"', default: '"numeric"', description: tr("숫자만(폰은 숫자 키패드) 또는 영숫자.", "Digits only (a number pad on phones) or letters and digits.") },
            { name: "mask", type: "boolean", description: tr("글자를 •로 그립니다(값은 그대로).", "Draws characters as • (the value is unchanged).") },
            { name: "invalid", type: "boolean", description: tr("칸을 invalid로 표시. Field 안에서는 Field의 오류가 대신합니다.", "Marks the boxes invalid. Inside a Field, the Field's error does this instead.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("칸 크기.", "Box size.") },
            { name: "incompleteMessage", type: "(missing: number, length: number) => string", default: tr('"…자리를 모두 입력하세요. …자리가 남았습니다."', '"Enter all … characters. … are missing."'), description: tr("일부만 채웠을 때의 제약 메시지.", "The constraint message when only partly filled.") },
          ]}
        />
        <PropsTable
          title="cleanOtp(text, type?)"
          note={'(text: string, type: OtpInputType = "numeric") => string'}
          rows={[
            { name: "text", type: "string", required: true, description: tr("정리할 글자. NFKC로 정규화합니다(전각 → ASCII).", "The text to clean. Normalized with NFKC (full-width → ASCII).") },
            { name: "type", type: '"numeric" | "alphanumeric"', default: '"numeric"', description: tr("남길 글자 종류. 나머지는 버립니다.", "Which characters to keep; the rest are dropped.") },
          ]}
        />
      </Props>
    </>
  );
}
