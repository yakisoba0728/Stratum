import { useState } from "react";
import { SignaturePad } from "../../src/react/signaturepad";
import { Field } from "../../src/react/form";
import { Input } from "../../src/react/form";
import { Button } from "../../src/react/button";

export const title = "SignaturePad";

export default function SignaturePadPage() {
  const [url, setUrl] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  return (
    <div className="grid max-w-2xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">SignaturePad</h1>
        <p className="text-text-hint">배송 수령 확인·계약서 서명. 빠르게 그으면 가늘어지고(펜은 압력), 곡선이 매끄럽습니다. Ctrl+Z로 마지막 획을, Delete로 전부 지웁니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-delivery">
        <h2 id="h-delivery" className="text-title font-semibold">배송 수령 확인</h2>
        <SignaturePad data-testid="delivery" label="수령인 서명" onChange={setUrl} />
        <p className="text-sm text-text-hint" data-testid="delivery-url">{url ? `${url.slice(0, 22)}… (${url.length}자)` : "아직 서명 없음"}</p>
        {url && <img data-testid="delivery-img" src={url} alt="수령인 서명 미리보기" className="h-16 w-auto rounded border border-line" />}
      </section>

      <section className="grid gap-3" aria-labelledby="h-contract">
        <h2 id="h-contract" className="text-title font-semibold">계약서 (폼, 필수, SVG)</h2>
        <form
          data-testid="contract"
          className="grid gap-3"
          onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("signature"); setSent(typeof v === "string" ? v.slice(0, 26) : null); }}
        >
          <Field label="계약자 서명" required description="이름을 직접 써 주세요">
            <SignaturePad
              name="signature"
              format="svg"
              height={160}
              alternative={
                <Field label="서명을 그릴 수 없다면 이름을 입력하세요">
                  <Input name="typed-signature" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="name" />
                </Field>
              }
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" data-testid="submit">제출</Button>
            <Button type="reset" variant="secondary" data-testid="reset">초기화</Button>
          </div>
          <p className="text-sm" data-testid="sent">{sent ? `보냄: ${sent}…` : "아직 보내지 않음"}</p>
        </form>
      </section>

      <section className="grid gap-3" aria-labelledby="h-off">
        <h2 id="h-off" className="text-title font-semibold">비활성</h2>
        <SignaturePad data-testid="disabled" label="비활성 서명" disabled height={120} />
      </section>
    </div>
  );
}
