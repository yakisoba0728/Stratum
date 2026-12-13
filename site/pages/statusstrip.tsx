import { useState } from "react";
import { Button, RelativeTime, StatusStrip, type StatusService, type UptimeEntry } from "@yakihyuk0728/stratum-ui";
import { snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, rtlControl } from "../lib/rtl";

/** 90 days ending today: mostly 100%, a few bad days, no data for the first `missing`. Seeded, so it never jumps. */
function days(bad: Record<number, number>, missing = 0): UptimeEntry[] {
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  return Array.from({ length: 90 }, (_, i) => {
    const date = new Date(end.getTime() - (89 - i) * 86_400_000);
    if (i < missing) return { date };
    const uptime = bad[i] ?? 100;
    return { date, uptime, incidents: uptime < 100 ? 1 : 0 };
  });
}
const NAMES = tr(["결제 API", "웹훅", "관리 콘솔", "알림 발송"], ["Payments API", "Webhooks", "Dashboard", "Notifications"]);
const HISTORY = [days({ 40: 99.2, 71: 97.5 }), days({ 12: 99.95, 88: 99.4 }, 5), days({}), undefined];

const controls = {
  webhook: ctl.select(tr("웹훅 상태", "webhook status"), ["operational", "degraded", "partial-outage", "outage", "maintenance", "unknown"], "degraded"),
  history: ctl.bool("history", true),
  mark: ctl.radio("mark", ["dot", "shape", "icon"], "dot"),
  rtl: rtlControl,
};

function Live() {
  const [down, setDown] = useState(false);
  const services: StatusService[] = NAMES.map((name, i) => ({ name, status: down && i === 3 ? "outage" : "operational", history: HISTORY[i] }));
  return (
    <div className="grid w-full gap-3">
      <StatusStrip services={services} level={3} updated={<RelativeTime date={new Date(Date.now() - 60_000)} />} />
      <div><Button size="sm" variant="secondary" onClick={() => setDown((d) => !d)}>{down ? tr("복구", "Recover") : tr("알림 발송 장애", "Break notifications")}</Button></div>
    </div>
  );
}

export default function StatusStripPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("요약은 가장 나쁜 상태를 따릅니다. 업타임 칸은 하나의 탭 정지에서 ←/→·Home·End로 옮기고, 가리키거나 포커스하면 날짜·업타임·사건 수를 보입니다. 띠 자신의 폭이 480px보다 좁으면 서비스 목록이 요약 아래로 접힙니다.", "The summary follows the worst status. Uptime cells take ←/→, Home and End from one Tab stop, and show the date, uptime and incidents on hover or focus. Narrower than 480px of its own width, the services fold under the summary.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full">
              <StatusStrip
                services={NAMES.map((name, i) => ({ name, status: i === 1 ? v.webhook : "operational", history: HISTORY[i] }))}
                history={v.history}
                mark={v.mark}
              />
            </div>
          </Dir>
        )}
        code={(v) => snippet(["StatusStrip"], `<StatusStrip
  services={[
    { name: "${NAMES[0]}", status: "operational", history: paymentsDays },
    { name: "${NAMES[1]}", status: "${v.webhook}", history: webhookDays },
    { name: "${NAMES[2]}", status: "operational", history: dashboardDays },
    { name: "${NAMES[3]}", status: "operational" },
  ]}${v.history ? "" : "\n  history={false}"}${v.mark === "dot" ? "" : `\n  mark="${v.mark}"`}
/>`)}
      />

      <Examples>
        <Example
          title={tr("바뀌는 상태", "A status that changes")}
          description={tr("서비스 상태가 바뀌면 요약도 따라 바뀝니다. updated 자리에 RelativeTime을 두면 마지막 확인 시각을 보입니다.", "When a service changes, the summary follows. Put a RelativeTime in updated to show when it was last checked.")}
          stage="fill"
          code={`<StatusStrip services={services} level={3} updated={<RelativeTime date={checkedAt} />} />`}
        >
          <Live />
        </Example>

        <Example
          title={tr("서버에서 집계", "Aggregates on the server")}
          description={tr("집계 함수는 React 없이 부를 수 있습니다. 업타임은 데이터가 있는 칸의 평균이고, 표시는 반올림하지 않고 잘라 99.996%가 100%로 보이지 않습니다.", "The aggregates run without React. Uptime is the mean of the slots with data, and it's truncated rather than rounded, so 99.996% never shows as 100%.")}
          code={`import { summarizeStatus, uptimePercent, uptimeStatus, formatUptime, worstStatus } from "@yakihyuk0728/stratum-ui";

summarizeStatus(services);        // { status: "degraded", count: 2, total: 4 }
uptimePercent(history);           // 99.93
formatUptime(99.996, "${tr("ko", "en")}");     // "99.99%"
uptimeStatus(99.5);               // "degraded" (99.9 / 99 / 95 ${tr("기준", "thresholds")})
worstStatus(["operational", "maintenance"]); // "maintenance"`}
        >
          <p className="m-0 text-sm text-text-hint">{tr("코드만 있는 예시입니다.", "Code only.")}</p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="StatusStrip"
          note={tr("네이티브 속성은 <section>으로 갑니다(기본 이름 \"서비스 상태\").", "Native attributes go to the <section> (named \"Service status\" by default).")}
          rows={[
            { name: "services", type: "{ id?, name, status, history? }[]", required: true, description: tr("서비스와 상태, 업타임 기록(오래된 것부터: 마지막이 오늘).", "Services, their status and uptime history (oldest first: the last is today).") },
            { name: "history[i]", type: "{ date, uptime?, incidents?, status? }", description: tr("업타임은 퍼센트(0–100). 없으면 \"데이터 없음\". status가 없으면 업타임에서 정합니다.", "Uptime in percent (0–100); none is \"no data\". Without a status, it comes from the uptime.") },
            { name: "period", type: '"day" | "hour"', default: '"day"', description: tr("칸 하나가 하루인지 한 시간인지.", "Whether a cell is a day or an hour.") },
            { name: "history", type: "boolean", default: "true", description: tr("업타임 칸을 보입니다.", "Shows the uptime cells.") },
            { name: "summary", type: "ReactNode", description: tr("요약 줄을 직접.", "The summary line, your own.") },
            { name: "level", type: "2–6", description: tr("요약을 이 수준의 제목으로.", "Makes the summary a heading of this level.") },
            { name: "updated", type: "ReactNode", description: tr("요약 옆: 마지막 확인 시각.", "Beside the summary: when it was last checked.") },
            { name: "mark", type: '"dot" | "shape" | "icon"', default: '"dot"', description: tr("StatusDot 표시 방식.", "How the StatusDots are drawn.") },
            { name: "thresholds", type: "[number, number, number]", default: "[99.9, 99, 95]", description: tr("업타임이 이 아래면 성능 저하·부분 장애·장애.", "Below these uptimes: degraded, partial outage, outage.") },
            { name: "formatDate", type: "(date, period) => string", description: tr("칸 날짜 형식.", "The cells' date format.") },
            { name: "expanded · defaultExpanded · onExpandedChange", type: "boolean", default: "false", description: tr("좁을 때 서비스 목록을 펼칠지.", "Whether the services show when narrow.") },
          ]}
        />
      </Props>
    </>
  );
}
