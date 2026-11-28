import { useEffect, useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { OtpInput } from "../../src/react/otpinput";

export const title = "OtpInput";

const card = "grid gap-5 rounded-lg bg-surface p-5 ring";
const SMS_CODE = "246810";

/** 휴대폰 본인인증: the code checks itself once the last box is filled; a wrong one shows an error and clears. */
function SmsVerify() {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "checking" | "wrong" | "done">("idle");
  const [left, setLeft] = useState(180);
  useEffect(() => {
    if (state === "done" || left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, state]);
  const check = (c: string) => {
    setState("checking");
    setTimeout(() => {
      if (c === SMS_CODE) setState("done");
      else {
        setState("wrong");
        setCode("");
      }
    }, 400);
  };
  return (
    <section className={card} aria-labelledby="sms-h">
      <h2 id="sms-h" className="text-sm font-medium text-text-hint">휴대폰 본인인증</h2>
      <p className="text-sm text-text-hint">010-****-5678로 보낸 인증번호 6자리를 입력하세요. (데모 번호: {SMS_CODE})</p>
      <Field
        label="인증번호"
        description={`남은 시간 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
        error={state === "wrong" ? "인증번호가 일치하지 않습니다. 다시 입력하세요." : undefined}
      >
        <OtpInput
          value={code}
          onValueChange={(v) => {
            setCode(v);
            if (state === "wrong") setState("idle");
          }}
          onComplete={check}
          readOnly={state === "checking"}
          disabled={state === "done"}
          data-testid="sms"
        />
      </Field>
      <div className="flex items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => { setLeft(180); setCode(""); setState("idle"); }}>다시 받기</Button>
        <p className="text-sm text-text-hint" role="status" data-testid="sms-status">
          {state === "checking" ? "확인하는 중…" : state === "done" ? "인증되었습니다." : ""}
        </p>
      </div>
    </section>
  );
}

export default function OtpInputPage() {
  const [sent, setSent] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [invite, setInvite] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(`otp=${new FormData(e.currentTarget).get("otp")}`);
  };

  return (
    <div className="grid gap-8" style={{ maxWidth: 720 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">OtpInput</h1>
        <p className="text-text-hint">
          인증 코드 입력. 칸마다 그려지지만 실제로는 네이티브 입력 하나라서 붙여넣기, 문자 자동 완성(one-time-code), IME, 화면 읽기 프로그램, 폼 제출이 그대로 동작합니다.
          채워진 칸 위에서 입력하면 바뀌고, Backspace는 지우며 뒤로, ←/→/Home/End로 칸을 옮기고, 칸을 누르면 그 칸으로 갑니다.
        </p>
      </header>

      <SmsVerify />

      <section className={card} aria-labelledby="totp-h">
        <h2 id="totp-h" className="text-sm font-medium text-text-hint">2단계 인증 · 폼 제출</h2>
        <form onSubmit={submit} onReset={() => setSent("")} className="grid gap-5">
          <Field label="인증 앱의 6자리 코드" description="Google Authenticator 같은 앱에 표시된 코드" required>
            <OtpInput name="otp" onComplete={(c) => setLog((l) => [...l, c])} data-testid="totp" />
          </Field>
          <div className="flex gap-2"><Button type="submit" size="sm">로그인</Button><Button type="reset" size="sm" variant="secondary">지우기</Button></div>
        </form>
        <p className="font-mono text-sm text-text-hint" style={{ minHeight: 18 }} aria-live="polite" data-testid="totp-sent">{sent}</p>
        <p className="font-mono text-sm text-text-hint" style={{ minHeight: 18 }} data-testid="totp-complete">{log.length ? `완료 ${log.length}번 · ${log.at(-1)}` : ""}</p>
      </section>

      <section className={card} aria-labelledby="invite-h">
        <h2 id="invite-h" className="text-sm font-medium text-text-hint">팀 초대 코드 · 영문과 숫자</h2>
        <Field label="초대 코드" description="이메일로 받은 8자리 코드 (예: K7M2-Q9XA, 하이픈은 빠집니다)">
          <OtpInput type="alphanumeric" length={8} value={invite} onValueChange={(v) => setInvite(v.toUpperCase())} data-testid="invite" />
        </Field>
        <p className="font-mono text-sm text-text-hint" data-testid="invite-value">{invite || "—"}</p>
      </section>

      <section className={card} aria-labelledby="pin-h">
        <h2 id="pin-h" className="text-sm font-medium text-text-hint">결제 비밀번호</h2>
        <OtpInput length={4} mask aria-label="결제 비밀번호 4자리" size="sm" data-testid="pin" />
      </section>

      <section className={card} aria-labelledby="states-h">
        <h2 id="states-h" className="text-sm font-medium text-text-hint">상태</h2>
        <div className="grid gap-4">
          <Field label="만료된 코드" error="코드가 만료되었습니다. 새 코드를 받으세요.">
            <OtpInput defaultValue="135790" data-testid="invalid" />
          </Field>
          <Field label="읽기 전용 (발급된 코드)">
            <OtpInput defaultValue="808017" readOnly data-testid="readonly" />
          </Field>
          <Field label="사용할 수 없음" disabled>
            <OtpInput defaultValue="12" data-testid="disabled" />
          </Field>
        </div>
      </section>
    </div>
  );
}
