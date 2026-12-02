import { useState } from "react";
import { Badge, SegmentedControl, Tabs } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const controls = {
  kind: ctl.radio(tr("모양", "Kind"), [{ value: "tabs", label: "Tabs.List" }, { value: "segmented", label: "SegmentedControl" }], "tabs"),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal", { when: (v) => v.kind === "tabs", description: tr("목록이 세로가 되고 ↑/↓로 옮깁니다.", "The list turns vertical and moves with ↑/↓.") }),
  activation: ctl.radio("activation", ["automatic", "manual"], "automatic", { description: tr("manual: 화살표는 포커스만 옮기고 Enter·Space로 엽니다.", "manual: arrow keys only move focus; Enter or Space opens.") }),
  icons: ctl.bool("icon"),
  badge: ctl.bool(tr("badge (팀원 수)", "badge (member count)"), true, { when: (v) => v.kind === "tabs" }),
  disabled: ctl.bool(tr("마지막 탭 disabled", "Last tab disabled")),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "segmented" }),
  rtl: rtlControl,
};

const PANELS: Record<string, string[]> = {
  overview: [tr("웹사이트 개편 · 12월 20일 출시 예정", "Website redesign · launching Dec 20"), tr("진행률 68% · 남은 작업 14개", "68% done · 14 tasks left")],
  members: [tr("김하늘 · 관리자", "Alex Kim · Admin"), tr("이도윤 · 편집자", "Jordan Lee · Editor"), tr("박서준 · 멤버", "Sam Park · Member")],
  files: [tr("시안_v3.fig · 12.4 MB", "mockup_v3.fig · 12.4 MB"), tr("요구사항.pdf · 820 KB", "requirements.pdf · 820 KB"), tr("회의록_1121.md · 4 KB", "meeting-notes_1121.md · 4 KB"), tr("로고_최종.svg · 18 KB", "logo_final.svg · 18 KB")],
  settings: [tr("보관 처리된 프로젝트는 설정을 바꿀 수 없습니다.", "Archived projects' settings can't be changed.")],
};

function Panel({ value }: { value: string }) {
  return (
    <Tabs.Panel value={value}>
      <ul className="m-0 grid list-none gap-1 p-0 pt-3">
        {PANELS[value]!.map((t) => <li key={t} className="rounded-md bg-surface px-3 py-2 text-sm ring">{t}</li>)}
      </ul>
    </Tabs.Panel>
  );
}

function Demo(v: { kind: string; orientation: "horizontal" | "vertical"; activation: "automatic" | "manual"; icons: boolean; badge: boolean; disabled: boolean; size: "md" | "sm" }) {
  const [badge, setBadge] = useState(3);
  const tabs = [
    { value: "overview", label: tr("개요", "Overview"), icon: I.chart },
    { value: "members", label: tr("팀원", "Members"), icon: I.users },
    { value: "files", label: tr("파일", "Files"), icon: I.file },
    { value: "settings", label: tr("설정", "Settings"), icon: I.settings, disabled: v.disabled },
  ];
  const vertical = v.kind === "tabs" && v.orientation === "vertical";
  return (
    <div className="w-full max-w-md">
      <Tabs defaultValue="overview" orientation={vertical ? "vertical" : undefined} activation={v.activation}>
        {v.kind === "tabs" ? (
          <Tabs.List aria-label={tr("프로젝트 보기", "Project views")} style={vertical ? { width: 128 } : undefined}>
            {tabs.map((t) => (
              <Tabs.Tab key={t.value} value={t.value} icon={v.icons ? t.icon : undefined} disabled={t.disabled}
                badge={v.badge && t.value === "members" ? badge : undefined}>
                {t.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        ) : (
          <SegmentedControl aria-label={tr("프로젝트 보기", "Project views")} size={v.size} options={tabs.map((t) => ({ ...t, icon: v.icons ? t.icon : undefined }))} />
        )}
        <Tabs.Panels>
          {tabs.map((t) => <Panel key={t.value} value={t.value} />)}
        </Tabs.Panels>
      </Tabs>
      {v.kind === "tabs" && v.badge && (
        <button type="button" className="link mt-3 text-sm" onClick={() => setBadge((b) => b + 1)}>{tr("팀원 한 명 더 초대 (배지 숫자 바꾸기)", "Invite one more member (changes the badge)")}</button>
      )}
    </div>
  );
}

function FilterExample() {
  const [range, setRange] = useState("week");
  const counts: Record<string, number> = { day: 4, week: 23, month: 96 };
  return (
    <div className="grid justify-items-start gap-3">
      <SegmentedControl
        aria-label={tr("기간", "Period")}
        size="sm"
        value={range}
        onValueChange={setRange}
        options={[{ value: "day", label: tr("오늘", "Today") }, { value: "week", label: tr("이번 주", "This week") }, { value: "month", label: tr("이번 달", "This month") }]}
      />
      <p className="text-sm">{tr(<>완료한 작업 <strong className="tabular-nums">{counts[range]}</strong>개</>, <><strong className="tabular-nums">{counts[range]}</strong> tasks completed</>)}</p>
    </div>
  );
}

export default function TabsPage() {
  return (
    <>
      <Playground
        description={tr("←/→로 탭을 옮겨 보세요. 패널 높이가 따라갑니다.", "Move between tabs with ←/→. The panel height follows.")}
        stage="start"
        controls={controls}
        render={(v) => <Dir rtl={v.rtl}><Demo {...v} /></Dir>}
        code={(v) => {
          const labels = [["overview", tr("개요", "Overview"), "ChartIcon"], ["members", tr("팀원", "Members"), "UsersIcon"], ["files", tr("파일", "Files"), "FileIcon"], ["settings", tr("설정", "Settings"), "SettingsIcon"]] as const;
          const vertical = v.kind === "tabs" && v.orientation === "vertical";
          const list = v.kind === "tabs"
            ? jsx("Tabs.List", { "aria-label": tr("프로젝트 보기", "Project views"), style: vertical ? raw("{ width: 128 }") : undefined }, labels.map(([val, label, icon]) => jsx("Tabs.Tab", {
                value: val, icon: v.icons ? raw(`<${icon} />`) : undefined, badge: v.badge && val === "members" ? raw("memberCount") : undefined,
                disabled: v.disabled && val === "settings",
              }, label)))
            : jsx("SegmentedControl", {
                "aria-label": tr("프로젝트 보기", "Project views"), size: unless(v.size, "md"),
                options: raw(`[\n${labels.map(([val, label, icon]) => `  { value: "${val}", label: "${label}"${v.icons ? `, icon: <${icon} />` : ""}${v.disabled && val === "settings" ? ", disabled: true" : ""} },`).join("\n")}\n]`),
              });
          const panels = jsx("Tabs.Panels", {}, labels.map(([val, label]) => jsx("Tabs.Panel", { value: val }, `{/* ${label} */}`)));
          return snippet(["Tabs", ...(v.kind === "segmented" ? ["SegmentedControl"] : [])], dirCode(v.rtl, jsx("Tabs", {
            defaultValue: "overview", orientation: vertical ? "vertical" : undefined, activation: unless(v.activation, "automatic"),
          }, [list, panels])));
        }}
      />

      <Examples>
        <Example
          title={tr("제어하는 탭", "Controlled tabs")}
          description={tr("패널은 숨겨져도 마운트된 채라 입력값이 남습니다.", "Hidden panels stay mounted, so their input values persist.")}
          stage="start"
          code={tr(`const [tab, setTab] = useState("account");

<Tabs value={tab} onValueChange={setTab}>
  <Tabs.List aria-label="설정">
    <Tabs.Tab value="account">계정</Tabs.Tab>
    <Tabs.Tab value="billing">결제</Tabs.Tab>
    <Tabs.Tab value="alerts" badge={<Badge tone="danger" count>2</Badge>}>알림</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>
    <Tabs.Panel value="account">…</Tabs.Panel>
    <Tabs.Panel value="billing">…</Tabs.Panel>
    <Tabs.Panel value="alerts">…</Tabs.Panel>
  </Tabs.Panels>
</Tabs>
<p>지금 탭: {tab}</p>`, `const [tab, setTab] = useState("account");

<Tabs value={tab} onValueChange={setTab}>
  <Tabs.List aria-label="Settings">
    <Tabs.Tab value="account">Account</Tabs.Tab>
    <Tabs.Tab value="billing">Billing</Tabs.Tab>
    <Tabs.Tab value="alerts" badge={<Badge tone="danger" count>2</Badge>}>Notifications</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>
    <Tabs.Panel value="account">…</Tabs.Panel>
    <Tabs.Panel value="billing">…</Tabs.Panel>
    <Tabs.Panel value="alerts">…</Tabs.Panel>
  </Tabs.Panels>
</Tabs>
<p>Current tab: {tab}</p>`)}
        >
          <Controlled />
        </Example>

        <Example
          title={tr("탭 없이 쓰는 SegmentedControl", "SegmentedControl without tabs")}
          description={tr("Tabs 밖에서는 aria-pressed 버튼 묶음입니다.", "Outside Tabs, it's a group of aria-pressed buttons.")}
          stage="start"
          code={tr(`const [range, setRange] = useState("week");

<SegmentedControl
  aria-label="기간"
  size="sm"
  value={range}
  onValueChange={setRange}
  options={[
    { value: "day", label: "오늘" },
    { value: "week", label: "이번 주" },
    { value: "month", label: "이번 달" },
  ]}
/>`, `const [range, setRange] = useState("week");

<SegmentedControl
  aria-label="Period"
  size="sm"
  value={range}
  onValueChange={setRange}
  options={[
    { value: "day", label: "Today" },
    { value: "week", label: "This week" },
    { value: "month", label: "This month" },
  ]}
/>`)}
        >
          <FilterExample />
        </Example>

        <Example
          title={tr("세로 탭: 설정 화면", "Vertical tabs: a settings screen")}
          description={<>{tr("↑/↓로 옮겨 보세요. 목록 폭은 직접 정합니다.", "Move with ↑/↓. You set the list's width.")}</>}
          stage="start"
          code={tr(`<Tabs orientation="vertical" defaultValue="profile">
  <Tabs.List aria-label="계정 설정" style={{ width: 120 }}>
    <Tabs.Tab value="profile">프로필</Tabs.Tab>
    <Tabs.Tab value="notify">알림</Tabs.Tab>
    <Tabs.Tab value="billing">결제</Tabs.Tab>
    <Tabs.Tab value="security" disabled>보안</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>
    <Tabs.Panel value="profile">…</Tabs.Panel>
    <Tabs.Panel value="notify">…</Tabs.Panel>
    <Tabs.Panel value="billing">…</Tabs.Panel>
    <Tabs.Panel value="security">…</Tabs.Panel>
  </Tabs.Panels>
</Tabs>`, `<Tabs orientation="vertical" defaultValue="profile">
  <Tabs.List aria-label="Account settings" style={{ width: 120 }}>
    <Tabs.Tab value="profile">Profile</Tabs.Tab>
    <Tabs.Tab value="notify">Notifications</Tabs.Tab>
    <Tabs.Tab value="billing">Billing</Tabs.Tab>
    <Tabs.Tab value="security" disabled>Security</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>
    <Tabs.Panel value="profile">…</Tabs.Panel>
    <Tabs.Panel value="notify">…</Tabs.Panel>
    <Tabs.Panel value="billing">…</Tabs.Panel>
    <Tabs.Panel value="security">…</Tabs.Panel>
  </Tabs.Panels>
</Tabs>`)}
        >
          <VerticalExample />
        </Example>

        <Example
          title={tr("수동 활성화", "Manual activation")}
          description={<>{tr("화살표로 지나가도 열리지 않습니다. Enter로 열어 보세요.", "Arrowing past a tab doesn't open it. Press Enter to open.")}</>}
          stage="start"
          code={tr(`<Tabs activation="manual" defaultValue="daily" onValueChange={loadReport}>
  <Tabs.List aria-label="보고서">
    <Tabs.Tab value="daily">일간</Tabs.Tab>
    <Tabs.Tab value="weekly">주간</Tabs.Tab>
    <Tabs.Tab value="monthly">월간</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>…</Tabs.Panels>
</Tabs>`, `<Tabs activation="manual" defaultValue="daily" onValueChange={loadReport}>
  <Tabs.List aria-label="Reports">
    <Tabs.Tab value="daily">Daily</Tabs.Tab>
    <Tabs.Tab value="weekly">Weekly</Tabs.Tab>
    <Tabs.Tab value="monthly">Monthly</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>…</Tabs.Panels>
</Tabs>`)}
        >
          <ManualExample />
        </Example>

        <Example
          title={tr("넘치는 탭과 스크롤 버튼", "Overflowing tabs and scroll buttons")}
          description={tr("scrollButtons는 포인터 전용입니다. 키보드는 화살표로 모든 탭에 닿습니다.", "scrollButtons are pointer-only. Keyboard users reach every tab with the arrow keys.")}
          stage="start"
          code={tr(`<Tabs defaultValue="전체">
  <Tabs.List aria-label="채널" scrollButtons>
    {channels.map((c) => <Tabs.Tab key={c} value={c}>{c}</Tabs.Tab>)}
  </Tabs.List>
  <Tabs.Panels>
    {channels.map((c) => <Tabs.Panel key={c} value={c}>…</Tabs.Panel>)}
  </Tabs.Panels>
</Tabs>`, `<Tabs defaultValue="All">
  <Tabs.List aria-label="Channels" scrollButtons>
    {channels.map((c) => <Tabs.Tab key={c} value={c}>{c}</Tabs.Tab>)}
  </Tabs.List>
  <Tabs.Panels>
    {channels.map((c) => <Tabs.Panel key={c} value={c}>…</Tabs.Panel>)}
  </Tabs.Panels>
</Tabs>`)}
        >
          <ScrollExample />
        </Example>

        <Example
          title={tr("링크 탭", "Link tabs")}
          description={<>{tr("links와 href를 주면 링크 목록(<nav>)이 됩니다. 라우터 Link는 renderLink로.", "With links and href, it becomes a list of links (<nav>). Use renderLink for a router's Link.")}</>}
          stage="start"
          code={tr(`import { Link, useLocation } from "your-router";

const { pathname } = useLocation();

<Tabs value={pathname}>
  <Tabs.List links aria-label="프로젝트 페이지" renderLink={(p) => <Link to={p.href} {...p} />}>
    <Tabs.Tab value="/projects/spring" href="/projects/spring">개요</Tabs.Tab>
    <Tabs.Tab value="/projects/spring/files" href="/projects/spring/files" badge={24}>파일</Tabs.Tab>
    <Tabs.Tab value="/projects/spring/settings" href="/projects/spring/settings">설정</Tabs.Tab>
  </Tabs.List>
</Tabs>
<Outlet /> {/* 페이지 내용은 라우터가 */}`, `import { Link, useLocation } from "your-router";

const { pathname } = useLocation();

<Tabs value={pathname}>
  <Tabs.List links aria-label="Project pages" renderLink={(p) => <Link to={p.href} {...p} />}>
    <Tabs.Tab value="/projects/spring" href="/projects/spring">Overview</Tabs.Tab>
    <Tabs.Tab value="/projects/spring/files" href="/projects/spring/files" badge={24}>Files</Tabs.Tab>
    <Tabs.Tab value="/projects/spring/settings" href="/projects/spring/settings">Settings</Tabs.Tab>
  </Tabs.List>
</Tabs>
<Outlet /> {/* the router renders the page */}`)}
        >
          <LinkExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tabs"
          note={tr("선택 상태를 가진 뿌리(<div>). 값이 없으면 첫 번째 활성 탭이 선택됩니다.", "The root that holds the selection (<div>). Without a value, the first enabled tab is selected.")}
          rows={[
            { name: "value", type: "string", description: tr("선택된 탭(제어).", "The selected tab (controlled).") },
            { name: "defaultValue", type: "string", description: tr("비제어일 때 처음 탭. 없으면 첫 활성 탭.", "The initial tab when uncontrolled. Defaults to the first enabled tab.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("다른 탭을 고를 때. 선택된 탭이 사라지면 첫 활성 탭으로 알립니다.", "Called when another tab is chosen. If the selected tab goes away, reports the first enabled tab.") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("vertical이면 목록이 세로(↑/↓)가 되고 패널이 옆에 놓입니다.", "vertical stacks the list (↑/↓) and puts the panel beside it.") },
            { name: "activation", type: '"automatic" | "manual"', default: '"automatic"', description: tr("automatic은 화살표로 고르고, manual은 Enter·Space로 고릅니다.", "automatic selects with the arrow keys; manual selects with Enter or Space.") },
          ]}
        />
        <PropsTable
          title="Tabs.List"
          note={tr("밑줄이 미끄러지는 탭 줄(role=\"tablist\"). 넘치면 스크롤되고 가려진 쪽이 흐려집니다.", "The tab row with a sliding underline (role=\"tablist\"). It scrolls when it overflows, fading the hidden side.")}
          rows={[
            { name: "aria-label", type: "string", description: tr("탭 묶음의 이름.", "The name of the tab group.") },
            { name: "scrollButtons", type: "boolean", description: tr("넘친 가로 줄에 스크롤 버튼(폭의 70%씩). 포인터 전용입니다.", "Scroll buttons on an overflowing row (70% of the width per click). Pointer-only.") },
            { name: "links", type: "boolean", description: tr("tablist 대신 <nav> 링크 목록(Tab마다 href). 패널과 화살표 키는 없습니다.", "A <nav> list of links instead of a tablist (an href per Tab). No panels or arrow keys.") },
            { name: "renderLink", type: "RenderLink", default: tr("AppShell의 것, 없으면 <a>", "AppShell's, else <a>"), description: tr("링크 탭의 링크를 그리는 함수(라우터의 Link).", "Renders the link for link tabs (your router's Link).") },
          ]}
        />
        <PropsTable
          title="Tabs.Tab"
          note={tr("<button>의 속성도 받습니다(disabled 등).", "Also accepts <button> props (disabled and so on).")}
          rows={[
            { name: "value", type: "string", required: true, description: tr("이 탭의 값(같은 값의 Panel과 짝).", "This tab's value (pairs with the Panel of the same value).") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘. 선택되면 강조색.", "A leading icon. Takes the accent color when selected.") },
            { name: "badge", type: "ReactNode", description: tr("글자 뒤의 개수나 짧은 표시. 숫자는 지역 형식으로.", "A count or short marker after the text. Numbers are locale-formatted.") },
            { name: "href", type: "string", description: tr("링크 탭(Tabs.List links)에서 갈 주소.", "Where a link tab (Tabs.List links) goes.") },
            { name: "renderLink", type: "RenderLink", description: tr("이 링크만 목록의 renderLink 대신.", "Overrides the list's renderLink for this link only.") },
          ]}
        />
        <PropsTable
          title="Tabs.Panels · Tabs.Panel"
          note={tr("Tabs.Panels는 패널 높이를 잇는 틀(<div>)입니다. 패널은 직접 자식일 때만 움직입니다.", "Tabs.Panels is the frame (<div>) that animates panel height. Panels animate only as direct children.")}
          rows={[{ name: "value", type: "string", required: true, description: tr("Tabs.Panel: 짝이 되는 탭의 값. 숨겨져도 마운트된 채입니다.", "Tabs.Panel: the value of its tab. Stays mounted while hidden.") }]}
        />
        <PropsTable
          title="SegmentedControl"
          note={tr("Tabs 안에서는 탭 줄, 밖에서는 aria-pressed 버튼 묶음입니다. <div>의 속성도 받습니다.", "Inside Tabs it's a tab row; outside, a group of aria-pressed buttons. Also accepts <div> props.")}
          rows={[
            { name: "options", type: "{ value: string; label: ReactNode; icon?: ReactNode; disabled?: boolean }[]", required: true, description: tr("칸들.", "The segments.") },
            { name: "value", type: "string", description: tr("선택된 값(Tabs 밖에서 제어).", "The selected value (controlled, outside Tabs).") },
            { name: "defaultValue", type: "string", default: tr("첫 활성 칸", "first enabled segment"), description: tr("비제어일 때 처음 값.", "The initial value when uncontrolled.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("다른 칸을 고를 때(Tabs 안에서는 Tabs의 것).", "Called when another segment is chosen (inside Tabs, Tabs' own).") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("높이 34px 또는 28px.", "34px or 28px tall.") },
          ]}
        />
      </Props>
    </>
  );
}

function Controlled() {
  const [tab, setTab] = useState("account");
  return (
    <div className="w-full max-w-md">
      <Tabs value={tab} onValueChange={setTab}>
        <Tabs.List aria-label={tr("설정", "Settings")}>
          <Tabs.Tab value="account">{tr("계정", "Account")}</Tabs.Tab>
          <Tabs.Tab value="billing">{tr("결제", "Billing")}</Tabs.Tab>
          <Tabs.Tab value="alerts" badge={<Badge tone="danger" count>2</Badge>}>{tr("알림", "Notifications")}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels>
          <Tabs.Panel value="account"><p className="pt-3 text-sm">{tr("이름, 이메일, 프로필 사진을 바꿉니다.", "Change your name, email and profile photo.")}</p></Tabs.Panel>
          <Tabs.Panel value="billing"><p className="pt-3 text-sm">{tr("Team 요금제 · 다음 결제일 12월 1일", "Team plan · next payment Dec 1")}</p></Tabs.Panel>
          <Tabs.Panel value="alerts"><p className="pt-3 text-sm">{tr("읽지 않은 알림 2개가 있습니다.", "You have 2 unread notifications.")}</p></Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
      <p className="mt-3 text-sm text-text-hint">{tr("지금 탭:", "Current tab:")} <code className="font-mono">{tab}</code></p>
    </div>
  );
}

const PREFS = [
  { value: "profile", label: tr("프로필", "Profile"), rows: tr(["표시 이름: 김하늘", "소개: 디자인 팀"], ["Display name: Alex Kim", "Bio: Design team"]) },
  { value: "notify", label: tr("알림", "Notifications"), rows: tr(["멘션: 바로", "마감 하루 전: 켜짐", "주간 요약: 월요일 아침"], ["Mentions: instantly", "Day before due: on", "Weekly digest: Monday morning"]) },
  { value: "billing", label: tr("결제", "Billing"), rows: tr(["요금제: Team", "다음 결제일: 12월 1일", "결제 수단: 카드 •••• 4821"], ["Plan: Team", "Next payment: Dec 1", "Payment method: card •••• 4821"]) },
  { value: "security", label: tr("보안", "Security"), rows: tr(["2단계 인증: 켜짐"], ["Two-factor authentication: on"]) },
];

function VerticalExample() {
  return (
    <Tabs orientation="vertical" defaultValue="profile" className="w-full max-w-md">
      <Tabs.List aria-label={tr("계정 설정", "Account settings")} style={{ width: 112 }}>
        {PREFS.map((p) => <Tabs.Tab key={p.value} value={p.value} disabled={p.value === "security"}>{p.label}</Tabs.Tab>)}
      </Tabs.List>
      <Tabs.Panels>
        {PREFS.map((p) => (
          <Tabs.Panel key={p.value} value={p.value} className="grid gap-2">
            {p.rows.map((r) => <div key={r} className="rounded-md bg-surface px-3 py-2 text-sm ring">{r}</div>)}
          </Tabs.Panel>
        ))}
      </Tabs.Panels>
    </Tabs>
  );
}

const REPORTS = [["daily", tr("일간", "Daily"), tr("오늘 결제 128건", "128 payments today")], ["weekly", tr("주간", "Weekly"), tr("이번 주 결제 842건", "842 payments this week")], ["monthly", tr("월간", "Monthly"), tr("11월 결제 3,410건", "3,410 payments in November")]] as const;

function ManualExample() {
  const [loads, setLoads] = useState<string[]>([REPORTS[0][1]]);
  return (
    <div className="grid w-full max-w-md gap-3">
      <Tabs activation="manual" defaultValue="daily" onValueChange={(v) => setLoads((l) => [...l, REPORTS.find((r) => r[0] === v)![1]])}>
        <Tabs.List aria-label={tr("보고서", "Reports")}>
          {REPORTS.map(([v, label]) => <Tabs.Tab key={v} value={v}>{label}</Tabs.Tab>)}
        </Tabs.List>
        <Tabs.Panels>
          {REPORTS.map(([v, , text]) => <Tabs.Panel key={v} value={v}><p className="pt-3 text-sm">{text}</p></Tabs.Panel>)}
        </Tabs.Panels>
      </Tabs>
      <p className="text-sm text-text-hint">{tr("불러온 보고서:", "Reports loaded:")} {loads.join(" → ")}</p>
    </div>
  );
}

const CHANNELS = tr(["전체", "공지", "디자인", "개발", "마케팅", "결제 알림", "고객 지원", "일정", "파일 공유", "채용", "잡담", "보관"], ["All", "Announcements", "Design", "Engineering", "Marketing", "Billing alerts", "Support", "Schedule", "File sharing", "Hiring", "Random", "Archive"]);

function ScrollExample() {
  return (
    <Tabs defaultValue={CHANNELS[0]} className="w-full" style={{ maxWidth: 360 }}>
      <Tabs.List aria-label={tr("채널", "Channels")} scrollButtons>
        {CHANNELS.map((c) => <Tabs.Tab key={c} value={c}>{c}</Tabs.Tab>)}
      </Tabs.List>
      <Tabs.Panels>
        {CHANNELS.map((c) => <Tabs.Panel key={c} value={c}><p className="pt-3 text-sm text-text-hint">{tr(`${c} 채널에 새 글이 없습니다.`, `No new posts in ${c}.`)}</p></Tabs.Panel>)}
      </Tabs.Panels>
    </Tabs>
  );
}

const ROUTES = [
  { href: "/projects/spring", label: tr("개요", "Overview") },
  { href: "/projects/spring/files", label: tr("파일", "Files"), badge: 24 },
  { href: "/projects/spring/settings", label: tr("설정", "Settings") },
];

function LinkExample() {
  const [path, setPath] = useState(ROUTES[0]!.href);
  return (
    <div className="grid w-full max-w-md gap-3">
      <Tabs value={path} onValueChange={setPath}>
        <Tabs.List
          links
          aria-label={tr("프로젝트 페이지", "Project pages")}
          // Stands in for a router's Link: the page stays and the "route" changes.
          renderLink={({ href, onClick, ...p }) => <a {...p} href={href} onClick={(e) => { onClick?.(e); if (!e.metaKey && !e.ctrlKey && !e.shiftKey) e.preventDefault(); }} />}
        >
          {ROUTES.map((r) => <Tabs.Tab key={r.href} value={r.href} href={r.href} badge={r.badge}>{r.label}</Tabs.Tab>)}
        </Tabs.List>
      </Tabs>
      <p className="text-sm text-text-hint">{tr("지금 주소:", "Current URL:")} <code className="font-mono">{path}</code></p>
    </div>
  );
}
