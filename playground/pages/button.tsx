import { useState } from "react";
import { Button, IconButton } from "../../src/react";

export const title = "Button";

const Plus = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
);
const Refresh = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" /><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" /><path d="M21 3v5h-5" /><path d="M3 21v-5h5" /></svg>
);

export default function ButtonPage() {
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Button</h1>
        <p className="text-text-hint">primary · secondary · transparent · danger, md · sm, 로딩·비활성.</p>
      </header>
      {(["md", "sm"] as const).map((size) => (
        <section key={size} className="flex flex-wrap items-center gap-2" aria-label={`size ${size}`}>
          <Button size={size} icon={<Plus />} onClick={() => setCount((c) => c + 1)} data-testid={`primary-${size}`}>변경 저장</Button>
          <Button size={size} variant="secondary">취소</Button>
          <Button size={size} variant="transparent">더 보기</Button>
          <Button size={size} variant="danger">삭제</Button>
          <Button size={size} disabled>비활성</Button>
        </section>
      ))}
      <section className="flex items-center gap-2" aria-label="loading">
        <Button loading={busy} icon={<Plus />} data-testid="busy" onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 1500); }}>
          {busy ? "만드는 중…" : "백업 만들기"}
        </Button>
        <IconButton label="새로 고침" icon={<Refresh />} />
        <IconButton label="새로 고침 (작게)" size="xs" icon={<Refresh />} />
      </section>
      <p className="text-sm text-text-hint" data-testid="count">눌린 횟수 {count}</p>
    </div>
  );
}
