import { useState } from "react";
import { Badge, SegmentedControl, Tabs } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  kind: ctl.radio("모양", [{ value: "tabs", label: "Tabs.List" }, { value: "segmented", label: "SegmentedControl" }], "tabs"),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal", { when: (v) => v.kind === "tabs", description: "vertical: 목록이 세로 열, ↑/↓로 이동, 패널은 옆에." }),
  activation: ctl.radio("activation", ["automatic", "manual"], "automatic", { description: "manual: 화살표는 포커스만 옮기고 Enter·Space로 엽니다." }),
  icons: ctl.bool("icon"),
  badge: ctl.bool("badge (팀원 수)", true, { when: (v) => v.kind === "tabs" }),
  disabled: ctl.bool("마지막 탭 disabled"),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "segmented" }),
  rtl: rtlControl,
};

const PANELS: Record<string, string[]> = {
  overview: ["웹사이트 개편 · 12월 20일 출시 예정", "진행률 68% · 남은 작업 14개"],
  members: ["김하늘 · 관리자", "이도윤 · 편집자", "박서준 · 멤버"],
  files: ["시안_v3.fig · 12.4 MB", "요구사항.pdf · 820 KB", "회의록_1121.md · 4 KB", "로고_최종.svg · 18 KB"],
  settings: ["보관 처리된 프로젝트는 설정을 바꿀 수 없습니다."],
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
    { value: "overview", label: "개요", icon: I.chart },
    { value: "members", label: "팀원", icon: I.users },
    { value: "files", label: "파일", icon: I.file },
    { value: "settings", label: "설정", icon: I.settings, disabled: v.disabled },
  ];
  const vertical = v.kind === "tabs" && v.orientation === "vertical";
  return (
    <div className="w-full max-w-md">
      <Tabs defaultValue="overview" orientation={vertical ? "vertical" : undefined} activation={v.activation}>
        {v.kind === "tabs" ? (
          <Tabs.List aria-label="프로젝트 보기" style={vertical ? { width: 128 } : undefined}>
            {tabs.map((t) => (
              <Tabs.Tab key={t.value} value={t.value} icon={v.icons ? t.icon : undefined} disabled={t.disabled}
                badge={v.badge && t.value === "members" ? badge : undefined}>
                {t.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        ) : (
          <SegmentedControl aria-label="프로젝트 보기" size={v.size} options={tabs.map((t) => ({ ...t, icon: v.icons ? t.icon : undefined }))} />
        )}
        <Tabs.Panels>
          {tabs.map((t) => <Panel key={t.value} value={t.value} />)}
        </Tabs.Panels>
      </Tabs>
      {v.kind === "tabs" && v.badge && (
        <button type="button" className="link mt-3 text-sm" onClick={() => setBadge((b) => b + 1)}>팀원 한 명 더 초대 (배지 숫자 바꾸기)</button>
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
        aria-label="기간"
        size="sm"
        value={range}
        onValueChange={setRange}
        options={[{ value: "day", label: "오늘" }, { value: "week", label: "이번 주" }, { value: "month", label: "이번 달" }]}
      />
      <p className="text-sm">완료한 작업 <strong className="tabular-nums">{counts[range]}</strong>개</p>
    </div>
  );
}

export default function TabsPage() {
  return (
    <>
      <Playground
        description="Tabs 안에 Tabs.List나 SegmentedControl을 탭 줄로 두고, Tabs.Panels 안에 패널을 둡니다. ←/→로 탭을 옮기고 패널 높이는 부드럽게 따라갑니다."
        stage="start"
        controls={controls}
        render={(v) => <Dir rtl={v.rtl}><Demo {...v} /></Dir>}
        code={(v) => {
          const labels = [["overview", "개요", "ChartIcon"], ["members", "팀원", "UsersIcon"], ["files", "파일", "FileIcon"], ["settings", "설정", "SettingsIcon"]] as const;
          const vertical = v.kind === "tabs" && v.orientation === "vertical";
          const list = v.kind === "tabs"
            ? jsx("Tabs.List", { "aria-label": "프로젝트 보기", style: vertical ? raw("{ width: 128 }") : undefined }, labels.map(([val, label, icon]) => jsx("Tabs.Tab", {
                value: val, icon: v.icons ? raw(`<${icon} />`) : undefined, badge: v.badge && val === "members" ? raw("memberCount") : undefined,
                disabled: v.disabled && val === "settings",
              }, label)))
            : jsx("SegmentedControl", {
                "aria-label": "프로젝트 보기", size: unless(v.size, "md"),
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
          title="제어하는 탭"
          description="value·onValueChange로 주소나 상태와 묶습니다. 패널은 숨겨져도 마운트된 채라 입력한 값이 남습니다."
          stage="start"
          code={`const [tab, setTab] = useState("account");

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
<p>지금 탭: {tab}</p>`}
        >
          <Controlled />
        </Example>

        <Example
          title="탭 없이 쓰는 SegmentedControl"
          description="Tabs 밖에서는 aria-pressed 버튼 묶음(role=&quot;group&quot;)입니다. 필터나 기간 전환에 씁니다."
          stage="start"
          code={`const [range, setRange] = useState("week");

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
/>`}
        >
          <FilterExample />
        </Example>

        <Example
          title="세로 탭: 설정 화면"
          description={<>orientation=&quot;vertical&quot;이면 목록이 세로 열(aria-orientation=&quot;vertical&quot;, ↑/↓로 이동)이 되고, 표시선이 시작 쪽 가장자리를 따라 미끄러지며, 뿌리가 목록과 패널을 나란히 놓습니다. 목록 폭은 직접 정합니다.</>}
          stage="start"
          code={`<Tabs orientation="vertical" defaultValue="profile">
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
</Tabs>`}
        >
          <VerticalExample />
        </Example>

        <Example
          title="수동 활성화: 여는 데 시간이 드는 패널"
          description={<>activation=&quot;manual&quot;이면 ←/→는 포커스만 옮기고 Enter·Space(또는 클릭)로 엽니다. 패널이 데이터를 불러온다면 화살표로 지나가기만 해도 요청이 나가지 않습니다.</>}
          stage="start"
          code={`<Tabs activation="manual" defaultValue="daily" onValueChange={loadReport}>
  <Tabs.List aria-label="보고서">
    <Tabs.Tab value="daily">일간</Tabs.Tab>
    <Tabs.Tab value="weekly">주간</Tabs.Tab>
    <Tabs.Tab value="monthly">월간</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>…</Tabs.Panels>
</Tabs>`}
        >
          <ManualExample />
        </Example>

        <Example
          title="넘치는 탭과 스크롤 버튼"
          description="탭이 많으면 줄이 옆으로 스크롤되고 가려진 쪽만 흐려집니다. scrollButtons를 주면 흐려진 쪽 위에 폭의 70%씩 넘기는 버튼이 뜹니다. 포인터 전용이라 보조 기술과 Tab 순서에서는 빠집니다(화살표로 모든 탭에 닿습니다)."
          stage="start"
          code={`<Tabs defaultValue="전체">
  <Tabs.List aria-label="채널" scrollButtons>
    {channels.map((c) => <Tabs.Tab key={c} value={c}>{c}</Tabs.Tab>)}
  </Tabs.List>
  <Tabs.Panels>
    {channels.map((c) => <Tabs.Panel key={c} value={c}>…</Tabs.Panel>)}
  </Tabs.Panels>
</Tabs>`}
        >
          <ScrollExample />
        </Example>

        <Example
          title="링크 탭: 탭마다 주소가 있는 페이지"
          description={<>Tabs.List에 links를 주고 Tab마다 href를 주면 탭 위젯이 아니라 링크 목록(&lt;nav&gt;)이 됩니다(WAI-ARIA APG). Tabs의 value와 같은 링크가 aria-current=&quot;page&quot;이고 표시선을 받습니다. 패널도 화살표 키도 없고 Tab으로 링크 사이를 옮깁니다. 라우터의 Link는 renderLink로(AppShell 안이면 그 renderLink를 씁니다). 수식키를 누른 클릭은 새 탭에서 열리고 값을 바꾸지 않습니다.</>}
          stage="start"
          code={`import { Link, useLocation } from "your-router";

const { pathname } = useLocation();

<Tabs value={pathname}>
  <Tabs.List links aria-label="프로젝트 페이지" renderLink={(p) => <Link to={p.href} {...p} />}>
    <Tabs.Tab value="/projects/spring" href="/projects/spring">개요</Tabs.Tab>
    <Tabs.Tab value="/projects/spring/files" href="/projects/spring/files" badge={24}>파일</Tabs.Tab>
    <Tabs.Tab value="/projects/spring/settings" href="/projects/spring/settings">설정</Tabs.Tab>
  </Tabs.List>
</Tabs>
<Outlet /> {/* 페이지 내용은 라우터가 */}`}
        >
          <LinkExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tabs"
          note="선택 상태를 가진 뿌리(<div>). 값이 없으면 첫 번째 활성 탭이 선택됩니다."
          rows={[
            { name: "value", type: "string", description: "선택된 탭(제어)." },
            { name: "defaultValue", type: "string", description: "비제어일 때 처음 탭. 없으면 첫 활성 탭." },
            { name: "onValueChange", type: "(value: string) => void", description: "다른 탭을 고를 때. 선택된 탭이 사라지면 첫 활성 탭으로 알립니다. 링크 탭은 그냥 클릭만 알립니다." },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "vertical: 목록이 세로 열(↑/↓, aria-orientation), 표시선이 시작 쪽 가장자리를 따라 움직이고, 뿌리가 목록과 패널을 나란히 놓습니다." },
            { name: "activation", type: '"automatic" | "manual"', default: '"automatic"', description: "automatic: 화살표가 옮겨 간 탭을 고릅니다. manual: 포커스만 옮기고 Enter·Space로 고릅니다(SegmentedControl 탭 줄도)." },
          ]}
        />
        <PropsTable
          title="Tabs.List"
          note="밑줄이 미끄러지는 탭 줄(role=&quot;tablist&quot;). 넘치면 옆으로(세로 목록은 아래위로) 스크롤되고 가려진 쪽만 흐려집니다."
          rows={[
            { name: "aria-label", type: "string", description: "탭 묶음의 이름." },
            { name: "scrollButtons", type: "boolean", description: "넘친 가로 줄의 흐려진 쪽 위에 스크롤 버튼(폭의 70%씩). 포인터 전용(aria-hidden, tabIndex -1). 줄은 .tabs-scroller로 감싸집니다." },
            { name: "links", type: "boolean", description: "링크 탭: tablist 대신 <nav>의 링크(Tab마다 href), 현재 값의 링크가 aria-current=\"page\". 패널·화살표 키 없음." },
            { name: "renderLink", type: "RenderLink", default: "AppShell의 것, 없으면 <a>", description: "링크 탭의 링크를 그리는 함수(라우터의 Link)." },
          ]}
        />
        <PropsTable
          title="Tabs.Tab"
          note="<button>의 속성도 받습니다(disabled 등)."
          rows={[
            { name: "value", type: "string", required: true, description: "이 탭의 값(같은 값의 Panel과 짝)." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘. 선택되면 강조색." },
            { name: "badge", type: "ReactNode", description: "글자 뒤의 개수나 짧은 표시. 숫자는 지역 형식으로, 바뀌면 살짝 올라옵니다." },
            { name: "href", type: "string", description: "링크 탭(Tabs.List links)에서 갈 주소. <a>(또는 renderLink)로 그립니다." },
            { name: "renderLink", type: "RenderLink", description: "이 링크만 목록의 renderLink 대신." },
          ]}
        />
        <PropsTable
          title="Tabs.Panels · Tabs.Panel"
          note="Tabs.Panels는 패널 높이 사이를 부드럽게 잇는 틀(<div>)입니다. 패널은 직접 자식일 때만 움직입니다."
          rows={[{ name: "value", type: "string", required: true, description: "Tabs.Panel: 짝이 되는 탭의 값. 숨겨져도 마운트된 채입니다." }]}
        />
        <PropsTable
          title="SegmentedControl"
          note="Tabs 안에서는 탭 줄, 밖에서는 aria-pressed 버튼 묶음입니다. <div>의 속성도 받습니다."
          rows={[
            { name: "options", type: "{ value: string; label: ReactNode; icon?: ReactNode; disabled?: boolean }[]", required: true, description: "칸들." },
            { name: "value", type: "string", description: "선택된 값(Tabs 밖에서 제어)." },
            { name: "defaultValue", type: "string", default: "첫 활성 칸", description: "비제어일 때 처음 값." },
            { name: "onValueChange", type: "(value: string) => void", description: "다른 칸을 고를 때(Tabs 안에서는 Tabs의 것)." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "높이 34px 또는 28px." },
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
        <Tabs.List aria-label="설정">
          <Tabs.Tab value="account">계정</Tabs.Tab>
          <Tabs.Tab value="billing">결제</Tabs.Tab>
          <Tabs.Tab value="alerts" badge={<Badge tone="danger" count>2</Badge>}>알림</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels>
          <Tabs.Panel value="account"><p className="pt-3 text-sm">이름, 이메일, 프로필 사진을 바꿉니다.</p></Tabs.Panel>
          <Tabs.Panel value="billing"><p className="pt-3 text-sm">Team 요금제 · 다음 결제일 12월 1일</p></Tabs.Panel>
          <Tabs.Panel value="alerts"><p className="pt-3 text-sm">읽지 않은 알림 2개가 있습니다.</p></Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
      <p className="mt-3 text-sm text-text-hint">지금 탭: <code className="font-mono">{tab}</code></p>
    </div>
  );
}

const PREFS = [
  { value: "profile", label: "프로필", rows: ["표시 이름: 김하늘", "소개: 디자인 팀"] },
  { value: "notify", label: "알림", rows: ["멘션: 바로", "마감 하루 전: 켜짐", "주간 요약: 월요일 아침"] },
  { value: "billing", label: "결제", rows: ["요금제: Team", "다음 결제일: 12월 1일", "결제 수단: 카드 •••• 4821"] },
  { value: "security", label: "보안", rows: ["2단계 인증: 켜짐"] },
];

function VerticalExample() {
  return (
    <Tabs orientation="vertical" defaultValue="profile" className="w-full max-w-md">
      <Tabs.List aria-label="계정 설정" style={{ width: 112 }}>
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

const REPORTS = [["daily", "일간", "오늘 결제 128건"], ["weekly", "주간", "이번 주 결제 842건"], ["monthly", "월간", "11월 결제 3,410건"]] as const;

function ManualExample() {
  const [loads, setLoads] = useState<string[]>(["일간"]);
  return (
    <div className="grid w-full max-w-md gap-3">
      <Tabs activation="manual" defaultValue="daily" onValueChange={(v) => setLoads((l) => [...l, REPORTS.find((r) => r[0] === v)![1]])}>
        <Tabs.List aria-label="보고서">
          {REPORTS.map(([v, label]) => <Tabs.Tab key={v} value={v}>{label}</Tabs.Tab>)}
        </Tabs.List>
        <Tabs.Panels>
          {REPORTS.map(([v, , text]) => <Tabs.Panel key={v} value={v}><p className="pt-3 text-sm">{text}</p></Tabs.Panel>)}
        </Tabs.Panels>
      </Tabs>
      <p className="text-sm text-text-hint">불러온 보고서: {loads.join(" → ")}</p>
    </div>
  );
}

const CHANNELS = ["전체", "공지", "디자인", "개발", "마케팅", "결제 알림", "고객 지원", "일정", "파일 공유", "채용", "잡담", "보관"];

function ScrollExample() {
  return (
    <Tabs defaultValue="전체" className="w-full" style={{ maxWidth: 360 }}>
      <Tabs.List aria-label="채널" scrollButtons>
        {CHANNELS.map((c) => <Tabs.Tab key={c} value={c}>{c}</Tabs.Tab>)}
      </Tabs.List>
      <Tabs.Panels>
        {CHANNELS.map((c) => <Tabs.Panel key={c} value={c}><p className="pt-3 text-sm text-text-hint">{c} 채널에 새 글이 없습니다.</p></Tabs.Panel>)}
      </Tabs.Panels>
    </Tabs>
  );
}

const ROUTES = [
  { href: "/projects/spring", label: "개요" },
  { href: "/projects/spring/files", label: "파일", badge: 24 },
  { href: "/projects/spring/settings", label: "설정" },
];

function LinkExample() {
  const [path, setPath] = useState(ROUTES[0]!.href);
  return (
    <div className="grid w-full max-w-md gap-3">
      <Tabs value={path} onValueChange={setPath}>
        <Tabs.List
          links
          aria-label="프로젝트 페이지"
          // Stands in for a router's Link: the page stays and the "route" changes.
          renderLink={({ href, onClick, ...p }) => <a {...p} href={href} onClick={(e) => { onClick?.(e); if (!e.metaKey && !e.ctrlKey && !e.shiftKey) e.preventDefault(); }} />}
        >
          {ROUTES.map((r) => <Tabs.Tab key={r.href} value={r.href} href={r.href} badge={r.badge}>{r.label}</Tabs.Tab>)}
        </Tabs.List>
      </Tabs>
      <p className="text-sm text-text-hint">지금 주소: <code className="font-mono">{path}</code></p>
    </div>
  );
}
