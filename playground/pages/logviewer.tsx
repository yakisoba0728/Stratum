import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, LogViewer, useLogBuffer, type LogEntry, type LogSelection } from "../../src/react";

export const title = "LogViewer";

const E = "\x1b";
const steps = [
  `${E}[36m›${E}[0m npm ci`,
  `added 812 packages in 9s`,
  `${E}[36m›${E}[0m npm run build`,
  `${E}[2mvite v6.0.0 building for production...${E}[0m`,
  `${E}[32m✓${E}[0m 1342 modules transformed.`,
  `WARN ${E}[33m(!) Some chunks are larger than 500 kB after minification.${E}[0m`,
  `dist/index.html  ${E}[2m0.46 kB${E}[0m`,
  `dist/assets/index.js  ${E}[1m512.08 kB${E}[0m`,
  `${E}[36m›${E}[0m npm test`,
  ` ${E}[32m✓${E}[0m src/cart.test.ts ${E}[2m(14 tests)${E}[0m`,
  ` ${E}[31m×${E}[0m src/payment.test.ts ${E}[2m(1 failed)${E}[0m`,
  `ERROR ${E}[31mAssertionError: expected 4999 to be 5000${E}[0m`,
  `INFO retrying flaky tests (1/3)`,
];
let n = 0;
const nextLine = () => steps[n++ % steps.length]!;

const services = ["api", "auth", "billing", "search", "worker"];
const messages = [
  ["INFO", "GET /v1/orders 200 18ms"],
  ["INFO", "POST /v1/session 201 42ms"],
  ["DEBUG", "cache hit key=user:4821"],
  ["WARN", "slow query 1240ms: SELECT * FROM invoices WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50"],
  ["INFO", "GET /v1/search?q=%EC%9A%B0%EC%82%B0 200 96ms"],
  ["ERROR", "payment provider timeout after 3 retries (order 99812), falling back to queue; the customer will see a pending state until the webhook arrives"],
  ["INFO", "job sync-ledger finished in 2.1s"],
] as const;
const start = Date.UTC(2024, 4, 14, 9, 0, 0);
const server: LogEntry[] = Array.from({ length: 100_000 }, (_, i) => {
  const [level, text] = messages[(i * 5 + (i >> 3)) % messages.length]!;
  return { text: `${level} [${services[i % 5]}] ${text}`, time: start + i * 137 };
});
const time = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", fractionalSecondDigits: 3, timeZone: "UTC" } as Intl.DateTimeFormatOptions);

export default function LogViewerPage() {
  const build = useLogBuffer<string>({ limit: 100_000, initial: Array.from({ length: 40 }, nextLine) });
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => build.append(nextLine(), nextLine()), 250);
    return () => clearInterval(id);
  }, [running, build.append]);
  const [sel, setSel] = useState<LogSelection | null>(null);
  const deploy = useMemo(() => ["INFO 이미지 빌드 시작", "INFO 레이어 12개 올림", "WARN 헬스 체크 재시도 (1/3)", "INFO 트래픽 10% 전환", "INFO 배포 완료"], []);

  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">LogViewer</h1>
        <p className="text-text-hint">10만 줄도 보이는 만큼만 그립니다. 맨 아래에 있으면 새 줄을 따라가고, 위로 올리면 멈춘 뒤 "맨 아래로"를 보여 줍니다. 영역 안에서 ⌘F / Ctrl+F는 로그 찾기입니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-build">
        <h2 id="h-build" className="text-title font-semibold">빌드 로그 (스트리밍, ANSI)</h2>
        <LogViewer
          lines={build.lines}
          firstLineNumber={build.dropped + 1}
          aria-label="빌드 로그"
          style={{ height: 360 }}
          data-testid="build"
          actions={
            <>
              <Button size="sm" variant="secondary" onClick={() => setRunning((r) => !r)} data-testid="stream-toggle">{running ? "멈춤" : "실행"}</Button>
              <Button size="sm" variant="transparent" onClick={() => build.append(nextLine(), nextLine(), nextLine())} data-testid="stream-add">3줄 추가</Button>
              <Button size="sm" variant="transparent" onClick={() => { for (let i = 0; i < 5000; i++) build.append(nextLine()); }} data-testid="stream-burst">5,000줄 한꺼번에</Button>
              <Button size="sm" variant="transparent" onClick={build.clear} data-testid="stream-clear">지우기</Button>
            </>
          }
        />
        <p className="text-sm text-text-hint" data-testid="build-count">{build.lines.length}줄</p>
      </section>

      <section className="grid gap-3" aria-labelledby="h-server">
        <h2 id="h-server" className="text-title font-semibold">서버 로그 10만 줄 (시각, 줄 선택)</h2>
        <LogViewer
          lines={server}
          follow={false}
          formatTime={(d) => time.format(d)}
          onLineSelect={setSel}
          aria-label="서버 로그"
          style={{ height: 400 }}
          data-testid="server"
        />
        <p className="text-sm" data-testid="selected">
          {sel ? `${sel.start + 1}–${sel.end + 1}번 줄 선택` : "선택한 줄 없음"}
        </p>
      </section>

      <section className="grid gap-3" aria-labelledby="h-deploy">
        <h2 id="h-deploy" className="text-title font-semibold">카드 안의 짧은 로그</h2>
        <Card className="grid gap-3 p-4">
          <div className="flex items-center gap-2">
            <strong className="text-sm">production 배포 #482</strong>
            <Badge tone="success" dot>완료</Badge>
          </div>
          <LogViewer lines={deploy} toolbar={false} follow={false} aria-label="배포 #482 로그" style={{ height: 140 }} data-testid="deploy" />
        </Card>
      </section>
    </div>
  );
}
