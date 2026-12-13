import { useEffect, useState } from "react";
import { QRCode } from "../../src/react/qrcode";
import { Button } from "../../src/react/button";

export const title = "QRCode";

const Logo = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" fill="var(--color-accent)" />
    <path d="M7 15.5 12 7l5 8.5z" fill="var(--color-surface)" />
  </svg>
);

export default function QRCodePage() {
  // A login code that expires: "loading" for a moment, then "active", then "expired" after the countdown.
  const [status, setStatus] = useState<"loading" | "active" | "expired">("active");
  const [seq, setSeq] = useState(1);
  const [left, setLeft] = useState(30);
  useEffect(() => {
    if (status !== "active") return;
    if (left <= 0) { setStatus("expired"); return; }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [status, left]);
  const refresh = () => {
    setStatus("loading");
    setTimeout(() => { setSeq((n) => n + 1); setLeft(30); setStatus("active"); }, 600);
  };

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">QRCode</h1>
        <p className="text-text-hint">직접 만든 인코더로 그린 SVG QR 코드. 다크 모드에서도 밝은 바탕에 어두운 모듈이라 어느 스캐너로도 읽힙니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-pay">
        <h2 id="h-pay" className="text-title font-semibold">주문 결제</h2>
        <div className="flex flex-wrap items-center gap-6">
          <QRCode data-testid="pay" value="https://pay.example.kr/o/20261214-0042?amount=38000" label="주문 20261214-0042 결제 QR" />
          <QRCode data-testid="logo" value="https://pay.example.kr/o/20261214-0042?amount=38000" level="H" logo={<Logo />} label="로고가 있는 결제 QR" />
          <QRCode data-testid="small" value="20261214-0042" size={96} margin={2} label="주문 번호" />
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-login">
        <h2 id="h-login" className="text-title font-semibold">앱으로 로그인 (만료 코드)</h2>
        <div className="flex flex-wrap items-center gap-6">
          <QRCode data-testid="login" value={`stratum://login?session=${seq.toString(36).padStart(6, "0")}`} status={status} onRefresh={refresh} label="로그인 QR" />
          <div className="grid gap-2 text-sm">
            <span data-testid="login-left">{status === "active" ? `${left}초 남음` : status === "expired" ? "만료됨" : "새 코드 받는 중"}</span>
            <span data-testid="login-seq">세션 {seq}</span>
            <Button size="sm" variant="secondary" data-testid="expire" onClick={() => setStatus("expired")}>지금 만료시키기</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
