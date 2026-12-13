import { useState } from "react";
import { IncidentBanner, type Incident } from "../../src/react/incidentbanner";
import { Button } from "../../src/react/button";

export const title = "IncidentBanner";

const ago = (min: number) => new Date(Date.now() - min * 60_000);
const START: Incident[] = [
  { id: "pay", title: "카드 결제 승인 지연", severity: "major", status: "identified", services: ["결제 API", "웹훅"], startedAt: ago(42), description: "일부 카드사의 승인 응답이 늦어 결제가 최대 1분 걸립니다. 재시도는 필요 없습니다.", action: <a className="link" href="#incidentbanner">상태 페이지</a> },
  { id: "mail", title: "알림 메일 지연", severity: "minor", status: "monitoring", services: ["알림 발송"], startedAt: ago(130) },
  { id: "db", title: "12월 20일 02:00 정기 점검", severity: "maintenance", status: "investigating", services: ["관리 콘솔"] },
];

export default function IncidentBannerPage() {
  const [incidents, setIncidents] = useState(START);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">IncidentBanner</h1>
        <p className="text-text-hint">페이지 맨 위에 거는 장애 알림 띠입니다. 여러 건이면 하나씩 넘기거나 모두 펼쳐 보이고, 접기·숨기기는 앱이 저장합니다. 나중에 생긴 알림은 화면 읽기 프로그램이 읽습니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-pager">
        <h2 id="h-pager" className="text-title font-semibold">하나씩 (앱이 접기·숨기기를 저장)</h2>
        <div className="overflow-hidden rounded-lg border">
          <IncidentBanner
            incidents={incidents}
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
            dismissed={dismissed}
            onDismissedChange={setDismissed}
            data-testid="pager"
          />
          <p className="m-0 p-4 text-sm text-text-hint">페이지 내용</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid="add-critical" onClick={() => setIncidents((l) => [...l, { id: `down-${l.length}`, title: "로그인 장애", severity: "critical", services: ["로그인"], startedAt: new Date() }])}>심각한 장애 추가</Button>
          <Button size="sm" variant="secondary" data-testid="add-minor" onClick={() => setIncidents((l) => [...l, { id: `slow-${l.length}`, title: "검색 느림", severity: "minor", startedAt: new Date() }])}>가벼운 장애 추가</Button>
          <Button size="sm" variant="secondary" data-testid="resolve" onClick={() => setIncidents((l) => l.map((i) => (i.id === "pay" ? { ...i, status: "resolved" } : i)))}>결제 해결됨</Button>
          <Button size="sm" variant="secondary" data-testid="restore" onClick={() => { setDismissed([]); setCollapsed([]); setIncidents(START); }}>처음으로</Button>
        </div>
        <output className="font-mono text-sm" data-testid="stored">{JSON.stringify({ collapsed, dismissed })}</output>
      </section>

      <section className="grid gap-4" aria-labelledby="h-list">
        <h2 id="h-list" className="text-title font-semibold">모두 펼침 (layout="list")</h2>
        <div className="overflow-hidden rounded-lg border">
          <IncidentBanner incidents={START} layout="list" dismissible={false} defaultCollapsed={["db"]} announce={false} aria-label="전체 장애 목록" data-testid="list" />
        </div>
      </section>
    </div>
  );
}
