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
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(0);
  const [count, setCount] = useState(0);
  const [preparing, setPreparing] = useState(false);
  const [linkOff, setLinkOff] = useState(true);
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Button</h1>
        <p className="text-text-hint">primary · secondary · transparent · danger, md · sm, 로딩·비활성. IconButton은 md · sm(기본) · xs이고, 같은 크기의 Button과 높이가 맞습니다.</p>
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
      {(["md", "sm"] as const).map((size) => (
        <section key={size} className="flex items-center gap-2" aria-label={`icon ${size}`}>
          <Button size={size} variant="secondary" data-testid={`beside-${size}`}>내보내기</Button>
          <IconButton size={size} label={`새 일정 (${size})`} icon={<Plus />} data-testid={`icon-${size}`} />
        </section>
      ))}
      <section className="flex items-center gap-2" aria-label="icon loading">
        <IconButton
          size="md"
          label="동기화"
          icon={<Refresh />}
          loading={syncing}
          data-testid="icon-busy"
          onClick={() => { setSynced((n) => n + 1); setSyncing(true); setTimeout(() => setSyncing(false), 1500); }}
        />
        <p className="text-sm text-text-hint" data-testid="synced">동기화 {synced}번</p>
      </section>
      <p className="text-sm text-text-hint" data-testid="count">눌린 횟수 {count}</p>
      <section className="grid gap-3" aria-labelledby="links-h">
        <h2 id="links-h" className="text-title font-semibold">링크 (href)</h2>
        <p className="text-sm text-text-hint">
          <code className="font-mono">href</code>를 주면 같은 모양의 <code className="font-mono">&lt;a&gt;</code>가 됩니다. 비활성이면 href가 빠지고 비활성 링크로 읽히며 Tab 순서에서 빠집니다. 로딩 중에는 Tab 정거장은 남고 이동하지 않습니다.
        </p>
        <div className="flex flex-wrap items-center gap-2" data-testid="links">
          <Button href="#button" data-testid="link-primary">요금제 보기</Button>
          <Button href="#button" variant="secondary" icon={<Plus />} data-testid="link-secondary">문서</Button>
          <Button href="#button" variant="transparent" size="sm" data-testid="link-sm">더 알아보기</Button>
          <IconButton href="#button" label="도움말" icon={<Refresh />} size="md" data-testid="link-icon" />
          <Button href="#button" disabled={linkOff} data-testid="link-disabled">내보내기 받기</Button>
          <Button
            href="#button"
            variant="secondary"
            loading={preparing}
            data-testid="link-loading"
            onClick={(e) => { e.preventDefault(); setPreparing(true); setTimeout(() => setPreparing(false), 1500); }}
          >
            {preparing ? "준비 중…" : "보고서 열기"}
          </Button>
          <Button variant="transparent" size="sm" data-testid="toggle-link" onClick={() => setLinkOff((v) => !v)}>
            {linkOff ? "내보내기 켜기" : "내보내기 끄기"}
          </Button>
        </div>
      </section>
    </div>
  );
}
