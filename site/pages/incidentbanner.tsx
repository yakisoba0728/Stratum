import { useState } from "react";
import { Button, IncidentBanner, type Incident } from "@yakihyuk0728/stratum-ui";
import { snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, rtlControl } from "../lib/rtl";

const ago = (min: number) => new Date(Date.now() - min * 60_000);
const INCIDENTS: Incident[] = [
  {
    id: "pay", title: tr("카드 결제 승인 지연", "Card payments delayed"), severity: "major", status: "identified",
    services: tr(["결제 API", "웹훅"], ["Payments API", "Webhooks"]), startedAt: ago(42),
    description: tr("일부 카드사의 승인 응답이 늦어 결제가 최대 1분 걸립니다.", "Some card networks are slow to approve; payments may take up to a minute."),
    action: <a className="link" href="#incidentbanner">{tr("상태 페이지", "Status page")}</a>,
  },
  { id: "mail", title: tr("알림 메일 지연", "Notification emails delayed"), severity: "minor", status: "monitoring", services: tr(["알림 발송"], ["Notifications"]), startedAt: ago(130) },
  { id: "maint", title: tr("12월 20일 02:00 정기 점검", "Scheduled maintenance, Dec 20 02:00"), severity: "maintenance", status: "investigating", services: tr(["관리 콘솔"], ["Dashboard"]) },
];

const controls = {
  layout: ctl.radio("layout", ["pager", "list"], "pager"),
  severity: ctl.select(tr("첫 알림 severity", "first severity"), ["minor", "major", "critical", "maintenance"], "major"),
  status: ctl.select(tr("첫 알림 status", "first status"), ["investigating", "identified", "monitoring", "resolved"], "identified"),
  rtl: rtlControl,
};

function Stored() {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  return (
    <div className="grid w-full gap-3">
      <div className="overflow-hidden rounded-lg border">
        <IncidentBanner incidents={INCIDENTS} collapsed={collapsed} onCollapsedChange={setCollapsed} dismissed={dismissed} onDismissedChange={setDismissed} announce={false} aria-label={tr("저장하는 장애 알림", "Remembered incident notices")} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <code className="font-mono text-xs">{JSON.stringify({ collapsed, dismissed })}</code>
        <Button size="sm" variant="secondary" onClick={() => { setCollapsed([]); setDismissed([]); }}>{tr("모두 되살리기", "Restore all")}</Button>
      </div>
    </div>
  );
}

export default function IncidentBannerPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("페이지 맨 위에 거는 띠입니다. Alert와 같은 톤·아이콘이지만 이름 있는 영역이고, 뒤에 생긴 알림만 화면 읽기 프로그램이 읽습니다(critical은 assertive).", "A band across the top of the page. Alert's tones and icons, but a named region; only incidents that arrive later are announced (critical ones assertively).")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full overflow-hidden rounded-lg border">
              <IncidentBanner layout={v.layout} announce={false} aria-label={tr("미리 보기 장애 알림", "Incident notices preview")} incidents={[{ ...INCIDENTS[0]!, severity: v.severity, status: v.status }, ...INCIDENTS.slice(1)]} />
              <p className="m-0 p-4 text-sm text-text-hint">{tr("페이지 내용", "Page content")}</p>
            </div>
          </Dir>
        )}
        code={(v) => snippet(["IncidentBanner"], `<IncidentBanner${v.layout === "list" ? ' layout="list"' : ""}
  incidents={[
    {
      id: "pay",
      title: "${INCIDENTS[0]!.title}",
      severity: "${v.severity}",
      status: "${v.status}",
      services: ${JSON.stringify(INCIDENTS[0]!.services)},
      startedAt: "2026-12-14T09:12:00+09:00",
      action: <a href="/status">${tr("상태 페이지", "Status page")}</a>,
    },
    …
  ]}
/>`)}
      />

      <Examples>
        <Example
          title={tr("접기·숨기기를 앱이 저장", "The app remembers folds and hides")}
          description={tr("collapsed·dismissed를 제어하면 localStorage 등에 저장해 다음 방문에도 유지할 수 있습니다. 마지막 알림을 숨기면 띠가 사라지므로 포커스를 옮겨 주세요.", "Control collapsed and dismissed to keep them (in localStorage, say) across visits. Hiding the last notice removes the band, so move focus yourself.")}
          stage="fill"
          code={`const [collapsed, setCollapsed] = useStoredState<string[]>("incidents.collapsed", []);
const [dismissed, setDismissed] = useStoredState<string[]>("incidents.dismissed", []);

<IncidentBanner
  incidents={incidents}
  collapsed={collapsed}
  onCollapsedChange={setCollapsed}
  dismissed={dismissed}
  onDismissedChange={setDismissed}
/>`}
        >
          <Stored />
        </Example>

        <Example
          title={tr("AppShell 위에", "Above an AppShell")}
          description={tr("보이는 동안 <html>에 --incidentbanner-height를 두고, 화면을 채우는 AppShell은 그만큼 줄어듭니다. sticky는 스크롤하는 페이지에서 위에 붙어 있게 하고, 그때 sticky TopNav는 배너 아래에 붙습니다.", "While shown it sets --incidentbanner-height on <html>, and a viewport-filling AppShell shrinks by that much. sticky keeps it at the top of a scrolling page, and a sticky TopNav then sticks under it.")}
          code={`<IncidentBanner incidents={incidents} />
<AppShell nav={…}>…</AppShell>

/* ${tr("고정 머리글이 따로 있다면", "a sticky header of your own")} */
.my-header { top: var(--incidentbanner-height, 0px); }`}
        >
          <p className="m-0 text-sm text-text-hint">{tr("코드만 있는 예시입니다.", "Code only.")}</p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="IncidentBanner"
          note={tr("네이티브 속성은 <section>으로 갑니다(기본 이름 \"장애 알림\"). 한 페이지에 둘 이상이면 aria-label로 서로 다른 이름을 주세요(같은 이름의 영역은 구별되지 않습니다). 알림이 없으면 영역 없이 안내용 live region만 남습니다.", "Native attributes go to the <section> (named \"Incident notices\" by default). With more than one on a page, give each its own aria-label (regions of one name can't be told apart). With nothing to show, only the live regions remain.")}
          rows={[
            { name: "incidents", type: "Incident[]", required: true, description: tr("아래 표.", "See below.") },
            { name: "layout", type: '"pager" | "list"', default: '"pager"', description: tr("여러 건: 하나씩(개수·이전·다음) 또는 모두.", "Several: one at a time (count, previous, next) or all.") },
            { name: "sticky", type: "boolean", default: "false", description: tr("화면 위에 붙어 있음.", "Sticks to the top of the viewport.") },
            { name: "index · defaultIndex · onIndexChange", type: "number", default: "0", description: tr("pager에서 보이는 알림.", "The notice shown in pager.") },
            { name: "collapsed · defaultCollapsed · onCollapsedChange", type: "string[]", default: "[]", description: tr("첫 줄로 접은 알림 id.", "Ids folded to their first line.") },
            { name: "dismissed · defaultDismissed · onDismissedChange", type: "string[]", default: "[]", description: tr("숨긴 알림 id.", "Ids hidden.") },
            { name: "dismissible", type: "boolean", default: "true", description: tr("숨기기 버튼.", "The hide button.") },
            { name: "announce", type: "boolean", default: "true", description: tr("뒤에 생긴 알림을 읽음(critical은 assertive).", "Announces notices that arrive later (critical assertively).") },
            { name: "level", type: "2–6", description: tr("제목을 이 수준의 제목으로.", "Makes titles headings of this level.") },
          ]}
        />
        <PropsTable
          title="Incident"
          rows={[
            { name: "id", type: "string", required: true, description: tr("접기·숨기기·안내가 기억하는 키.", "The key folds, hides and announcements remember.") },
            { name: "title", type: "ReactNode", required: true, description: tr("무슨 일인지.", "What's wrong.") },
            { name: "severity", type: '"minor" | "major" | "critical" | "maintenance"', default: '"major"', description: tr("minor 노랑, major·critical 빨강, maintenance 강조색. resolved면 초록.", "minor amber, major and critical red, maintenance the accent; green once resolved.") },
            { name: "status", type: '"investigating" | "identified" | "monitoring" | "resolved"', default: '"investigating"', description: tr("조사 중·원인 확인·모니터링·해결됨.", "Investigating, Identified, Monitoring, Resolved.") },
            { name: "services", type: "string[]", description: tr("영향받는 서비스.", "Affected services.") },
            { name: "startedAt", type: "Date | number | string", description: tr("RelativeTime으로 \"12분 전 시작\".", "\"Started 12 minutes ago\", as a RelativeTime.") },
            { name: "description · action", type: "ReactNode", description: tr("자세한 설명과 링크·버튼(접으면 숨음).", "More detail and a link or button (hidden when folded).") },
            { name: "announcement", type: "string", description: tr("title이 글이 아닐 때 읽을 말.", "What to read when title isn't plain text.") },
          ]}
        />
      </Props>
    </>
  );
}
