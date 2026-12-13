import { useState } from "react";
import { StatusDot } from "../../src/react/statusdot";
import { StatusStrip, type StatusService, type UptimeEntry } from "../../src/react/statusstrip";
import { RelativeTime } from "../../src/react/relativetime";
import { Button } from "../../src/react/button";
import { SegmentedControl } from "../../src/react/tabs";
import { Badge } from "../../src/react/badge";

export const title = "StatusDot · StatusStrip";

/** 90 days ending 2026-12-14 (fixed, so the page looks the same every day): mostly 100%, a few bad days, no data at first. */
function days(bad: Record<number, number>, missing = 0): UptimeEntry[] {
  const end = Date.UTC(2026, 11, 14);
  return Array.from({ length: 90 }, (_, i) => {
    const date = new Date(end - (89 - i) * 86_400_000);
    if (i < missing) return { date };
    const uptime = bad[i] ?? 100;
    return { date, uptime, incidents: uptime < 100 ? 1 : 0 };
  });
}
const SERVICES: StatusService[] = [
  { name: "결제 API", status: "operational", history: days({ 40: 99.2, 71: 97.5 }) },
  { name: "웹훅", status: "operational", history: days({ 12: 99.95, 88: 99.4 }, 5) },
  { name: "관리 콘솔", status: "operational", history: days({}) },
  { name: "알림 발송", status: "operational" },
];
const WIDTHS = [{ value: "360", label: "360px" }, { value: "720", label: "720px" }];

export default function StatusDotPage() {
  const [services, setServices] = useState(SERVICES);
  const [width, setWidth] = useState("720");
  const set = (name: string, status: StatusService["status"]) => setServices((list) => list.map((s) => (s.name === name ? { ...s, status } : s)));
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">StatusDot · StatusStrip</h1>
        <p className="text-text-hint">상태를 색 점과 낱말로 보여 줍니다. 상태 페이지의 띠는 가장 나쁜 상태를 요약하고, 서비스마다 지난 90일 업타임 칸을 둡니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-dots">
        <h2 id="h-dots" className="text-title font-semibold">StatusDot</h2>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-testid="dots">
          <StatusDot status="operational" data-testid="dot-operational">결제 API</StatusDot>
          <StatusDot status="degraded" data-testid="dot-degraded">웹훅</StatusDot>
          <StatusDot status="outage" data-testid="dot-outage" pulse>로그인</StatusDot>
          <StatusDot status="maintenance" data-testid="dot-maintenance">관리 콘솔</StatusDot>
          <StatusDot status="unknown" data-testid="dot-unknown">메일</StatusDot>
          <StatusDot tone="neutral" data-testid="dot-neutral">꺼 둔 작업</StatusDot>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-testid="shapes">
          {(["operational", "degraded", "outage", "maintenance", "unknown"] as const).map((s) => <StatusDot key={s} status={s} mark="shape" size="lg" />)}
          <StatusDot tone="neutral" mark="shape" size="lg" />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-testid="icons">
          {(["operational", "degraded", "outage", "maintenance", "unknown"] as const).map((s) => <StatusDot key={s} status={s} mark="icon">{s}</StatusDot>)}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusDot status="operational" size="sm" data-testid="dot-sm" />
          <Badge tone="success" dot data-testid="badge-dot">정상</Badge>
          <StatusDot status="outage" label="장애" pulse data-testid="dot-live">실시간 결제</StatusDot>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-strip">
        <h2 id="h-strip" className="text-title font-semibold">StatusStrip</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" data-testid="break-webhook" onClick={() => set("웹훅", "degraded")}>웹훅 성능 저하</Button>
          <Button size="sm" variant="secondary" data-testid="break-login" onClick={() => set("알림 발송", "outage")}>알림 발송 장애</Button>
          <Button size="sm" variant="secondary" data-testid="fix-all" onClick={() => setServices(SERVICES)}>모두 정상</Button>
          <SegmentedControl aria-label="띠 폭" options={WIDTHS} value={width} onValueChange={setWidth} data-testid="strip-width" />
        </div>
        <div style={{ width: `${width}px`, maxWidth: "100%" }} data-testid="strip-frame">
          <StatusStrip services={services} updated={<RelativeTime date={new Date(Date.now() - 2 * 60_000)} />} level={3} data-testid="strip" />
        </div>
        <StatusStrip
          aria-label="지난 24시간"
          period="hour"
          mark="shape"
          services={[{ name: "검색", status: "maintenance", history: Array.from({ length: 24 }, (_, i) => ({ date: Date.UTC(2026, 11, 14, i), uptime: i === 20 ? undefined : 100, status: i >= 21 ? "maintenance" as const : undefined })) }]}
          data-testid="hourly"
        />
      </section>
    </div>
  );
}
