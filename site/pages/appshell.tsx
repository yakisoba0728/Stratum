import { useState, type ReactNode } from "react";
import {
  AppShell, Badge, Breadcrumb, Button, IconButton, Nav, PageHeader, PageTransition, Tabs, toast, type RenderLink,
} from "@yakihyuk0728/stratum-ui";
import { indent, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  rail: ctl.bool("defaultRail", false, { description: "레일(아이콘만)로 접힌 채 시작합니다. 900px 이하에서는 서랍." }),
  breadcrumb: ctl.bool("breadcrumb", true),
  description: ctl.bool("description", true),
  actions: ctl.bool("actions", true),
  tabs: ctl.bool("tabs", false),
  footer: ctl.bool("Nav.Footer", true),
  search: ctl.bool("Nav.Search", true, { description: "메뉴를 거르는 칸. 이 사이트는 ⌘K를 명령 팔레트가 쓰니 shortcut={false}." }),
};
type Opts = { [K in keyof typeof controls]: boolean };

type PageId = "home" | "web" | "app" | "calendar" | "members" | "billing" | "account";
const PAGES: Record<PageId, { title: string; crumb: string; desc: string; action: string; rows: [string, string][] }> = {
  home: { title: "홈", crumb: "작업 공간", desc: "이번 주에 맡은 작업과 마감이 가까운 일입니다.", action: "새 작업", rows: [["첫 화면 시안 정리", "오늘"], ["로그인 흐름 다시 보기", "내일"], ["가격 페이지 문구", "12월 2일"], ["온보딩 체크리스트", "12월 4일"]] },
  web: { title: "웹사이트 개편", crumb: "프로젝트", desc: "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다 · 12월 20일 출시.", action: "새 작업", rows: [["정보 구조 확정", "완료"], ["디자인 시안 3차", "진행 중"], ["콘텐츠 이전", "대기"], ["출시 공지 초안", "대기"]] },
  app: { title: "모바일 앱", crumb: "프로젝트", desc: "iOS · Android 앱 2.0 · 베타 테스트 중입니다.", action: "새 작업", rows: [["베타 피드백 정리", "진행 중"], ["푸시 알림 설정 화면", "검토"], ["다크 모드 색 맞추기", "완료"]] },
  calendar: { title: "일정", crumb: "작업 공간", desc: "팀 전체 회의와 마감 일정입니다.", action: "일정 추가", rows: [["주간 계획 회의", "월 10:00"], ["디자인 리뷰", "화 14:00"], ["1:1 · 이도윤", "수 16:30"]] },
  members: { title: "팀원", crumb: "팀", desc: "24명 · 초대 대기 2명.", action: "팀원 초대", rows: [["김하늘", "관리자"], ["이도윤", "편집자"], ["박서준", "멤버"], ["최유나", "게스트"]] },
  billing: { title: "결제", crumb: "관리", desc: "Team 요금제 · 좌석 24개 · 다음 결제일 12월 1일.", action: "결제 수단 추가", rows: [["2026년 11월 청구서", "결제됨"], ["2026년 10월 청구서", "결제됨"], ["2026년 9월 청구서", "실패"]] },
  account: { title: "김하늘", crumb: "계정", desc: "haneul@acme.example · 관리자", action: "프로필 저장", rows: [["이름", "김하늘"], ["이메일", "haneul@acme.example"], ["역할", "관리자"]] },
};

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <ul data-stagger className="grid divide-y overflow-hidden rounded-lg bg-surface ring">
      {rows.map(([a, b]) => (
        <li key={a} className="flex items-center gap-4 px-4 py-3">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{a}</span>
          <span className="truncate text-sm text-text-hint">{b}</span>
        </li>
      ))}
    </ul>
  );
}

/** A small app inside the page: its own AppShell, in a fixed-height frame, navigating with internal state. */
function DemoShell(o: Opts) {
  const [page, setPage] = useState<PageId>("web");
  const [tab, setTab] = useState("tasks");
  const p = PAGES[page];
  const go = (id: PageId) => { setPage(id); setTab("tasks"); };
  // A router's link in miniature: the href is a path, a click changes the page without leaving this site's route.
  const renderLink: RenderLink = (props) => (
    <a {...props} onClick={(e) => { props.onClick?.(e); e.preventDefault(); if (!e.currentTarget.hasAttribute("aria-disabled")) go(props.href.slice(1) as PageId); }} />
  );
  const item = (id: PageId, label: string, icon?: ReactNode, badge?: ReactNode) => (
    <Nav.Item href={`/${id}`} label={label} icon={icon} badge={badge} current={page === id} />
  );
  return (
    <div className="w-full overflow-hidden rounded-lg ring" style={{ height: 520 }}>
      <AppShell
        embedded
        shortcut={false}
        mainAs="div"
        defaultRail={o.rail}
        renderLink={renderLink}
        drawerLabel="예시 앱 메뉴"
        barActions={o.actions ? <IconButton label={p.action} icon={I.plus} onClick={() => toast(p.action)} /> : undefined}
        sidebar={
          <Nav aria-label="예시 앱 메뉴">
            <Nav.Brand href="/home" mark="A">Acme</Nav.Brand>
            {o.search && <Nav.Search shortcut={false} />}
            <Nav.List>
              <Nav.Section label="작업 공간">
                {item("home", "홈", I.home)}
                <Nav.Item label="프로젝트" icon={I.folder}>
                  {item("web", "웹사이트 개편", undefined, 12)}
                  {item("app", "모바일 앱", undefined, 8)}
                </Nav.Item>
                {item("calendar", "일정", I.calendar)}
              </Nav.Section>
              <Nav.Section label="관리">
                {item("members", "팀원", I.users, 24)}
                {item("billing", "결제", I.card)}
                <Nav.Item label="SSO" icon={I.lock} badge="준비 중" disabled tooltip="SSO · 준비 중" />
              </Nav.Section>
            </Nav.List>
            {o.footer && (
              <Nav.Footer>
                {item("account", "김하늘", <span className="nav-avatar">김</span>)}
                <Nav.RailToggle />
              </Nav.Footer>
            )}
          </Nav>
        }
      >
        <Tabs value={tab} onValueChange={setTab}>
          <PageHeader
            // This site's page already has its h1: the demo's title sits under it.
            level={2}
            title={p.title}
            description={o.description ? p.desc : undefined}
            breadcrumb={o.breadcrumb ? (
              <Breadcrumb>
                <Breadcrumb.Item href="/home">{p.crumb}</Breadcrumb.Item>
                <Breadcrumb.Item current>{p.title}</Breadcrumb.Item>
              </Breadcrumb>
            ) : undefined}
            actions={o.actions ? <><Button size="sm" variant="secondary">공유</Button><Button size="sm" icon={I.plus} onClick={() => toast(p.action)}>{p.action}</Button></> : undefined}
            tabs={o.tabs ? (
              <Tabs.List aria-label="보기">
                <Tabs.Tab value="tasks">작업</Tabs.Tab>
                <Tabs.Tab value="files">파일</Tabs.Tab>
              </Tabs.List>
            ) : undefined}
          />
          <PageTransition page={`${page}/${tab}`}>
            <Rows rows={tab === "files" ? [["시안_v3.fig", "12.4 MB"], ["요구사항.pdf", "820 KB"]] : p.rows} />
          </PageTransition>
        </Tabs>
      </AppShell>
    </div>
  );
}

function code(o: Opts) {
  const header = [
    "<PageHeader",
    `  title="웹사이트 개편"`,
    o.description && `  description="새 정보 구조와 디자인으로 회사 사이트를 바꿉니다."`,
    o.breadcrumb && `  breadcrumb={
    <Breadcrumb>
      <Breadcrumb.Item href="/projects">프로젝트</Breadcrumb.Item>
      <Breadcrumb.Item current>웹사이트 개편</Breadcrumb.Item>
    </Breadcrumb>
  }`,
    o.actions && `  actions={<><Button size="sm" variant="secondary">공유</Button><Button size="sm" icon={<PlusIcon />}>새 작업</Button></>}`,
    o.tabs && `  tabs={
    <Tabs.List aria-label="보기">
      <Tabs.Tab value="tasks">작업</Tabs.Tab>
      <Tabs.Tab value="files">파일</Tabs.Tab>
    </Tabs.List>
  }`,
    "/>",
  ].filter(Boolean).join("\n");
  const footer = o.footer ? `
    <Nav.Footer>
      <Nav.Item href="/account" label="김하늘" icon={<span className="nav-avatar">김</span>} />
      <Nav.RailToggle />
    </Nav.Footer>` : "";
  const body = o.tabs
    ? `<Tabs value={tab} onValueChange={setTab}>
${indent(header)}
  <PageTransition page={\`\${route}/\${tab}\`}>{/* 페이지 내용 */}</PageTransition>
</Tabs>`
    : `${header}
<PageTransition page={route}>{/* 페이지 내용 */}</PageTransition>`;
  const names = ["AppShell", "Nav", "PageHeader", "PageTransition", ...(o.breadcrumb ? ["Breadcrumb"] : []), ...(o.actions ? ["Button", "IconButton"] : []), ...(o.tabs ? ["Tabs"] : [])];
  return snippet(names, `<AppShell
  renderLink={(props) => <Link to={props.href} {...props} />}${o.rail ? "\n  defaultRail" : ""}${o.actions ? `\n  barActions={<IconButton label="새 작업" icon={<PlusIcon />} />}` : ""}
  sidebar={
    <Nav>
      <Nav.Brand href="/" mark="A">Acme</Nav.Brand>${o.search ? `
      <Nav.Search shortcut={false} /> {/* ⌘K는 CommandPalette가 쓸 때 */}` : ""}
      <Nav.List>
        <Nav.Section label="작업 공간">
          <Nav.Item href="/" label="홈" icon={<HomeIcon />} current={route === "/"} />
          <Nav.Item label="프로젝트" icon={<FolderIcon />}>
            <Nav.Item href="/projects/web" label="웹사이트 개편" badge={12} current />
            <Nav.Item href="/projects/app" label="모바일 앱" badge={8} />
          </Nav.Item>
        </Nav.Section>
        <Nav.Section label="관리">
          <Nav.Item href="/members" label="팀원" icon={<UsersIcon />} badge={24} />
          <Nav.Item label="SSO" icon={<LockIcon />} badge="준비 중" disabled />
        </Nav.Section>
      </Nav.List>${footer}
    </Nav>
  }
>
${indent(body)}
</AppShell>`);
}

function BreadcrumbExample() {
  return (
    <Breadcrumb>
      <Breadcrumb.Item href="#/appshell" onClick={(e) => e.preventDefault()}>작업 공간</Breadcrumb.Item>
      <Breadcrumb.Item href="#/appshell" onClick={(e) => e.preventDefault()}>프로젝트</Breadcrumb.Item>
      <Breadcrumb.Item href="#/appshell" onClick={(e) => e.preventDefault()}>웹사이트 개편</Breadcrumb.Item>
      <Breadcrumb.Item current>시안_v3.fig</Breadcrumb.Item>
    </Breadcrumb>
  );
}

function NavExample() {
  const [current, setCurrent] = useState("inbox");
  const item = (id: string, label: string, icon: ReactNode, badge?: ReactNode) => (
    <Nav.Item label={label} icon={icon} badge={badge} current={current === id} onSelect={() => setCurrent(id)} />
  );
  return (
    <div className="flex w-full max-w-xs flex-col overflow-hidden rounded-lg bg-bg ring" style={{ height: 340 }}>
      <Nav aria-label="메일함">
        <Nav.Brand mark="M">메일</Nav.Brand>
        <Nav.List>
          <Nav.Section label="편지함">
            {item("inbox", "받은 편지함", I.inbox, 12)}
            {item("starred", "중요", I.star)}
            {item("sent", "보낸 편지함", I.mail)}
            {item("archive", "보관함", I.archive)}
          </Nav.Section>
          <Nav.Section label="라벨" defaultOpen={false}>
            {item("billing", "결제", I.card, 3)}
            {item("team", "팀", I.users)}
          </Nav.Section>
        </Nav.List>
      </Nav>
    </div>
  );
}

function TransitionExample() {
  const [month, setMonth] = useState(11);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <div className="flex items-center justify-between gap-2">
        <IconButton label="이전 달" icon={<span aria-hidden>‹</span>} onClick={() => setMonth((m) => (m === 1 ? 12 : m - 1))} />
        <span className="font-semibold" aria-live="polite">2026년 {month}월 청구서</span>
        <IconButton label="다음 달" icon={<span aria-hidden>›</span>} onClick={() => setMonth((m) => (m === 12 ? 1 : m + 1))} />
      </div>
      <PageTransition page={month} className="p-0">
        <ul data-stagger className="grid gap-2">
          {["Team 요금제 · 좌석 24개", "추가 저장 공간 100GB", "부가세"].map((line, i) => (
            <li key={line} className="flex justify-between gap-3 rounded-md bg-surface px-3 py-2 text-sm ring">
              <span className="truncate">{line}</span>
              <span className="font-mono">₩{((month * 7 + i * 13) % 40 + 10) * 1000}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-right"><Badge tone="success" dot>결제됨</Badge></p>
      </PageTransition>
    </div>
  );
}

function EmbeddedExample() {
  const [page, setPage] = useState("inbox");
  const items = [["inbox", "받은 요청", I.inbox], ["done", "처리함", I.check], ["team", "팀", I.users]] as const;
  return (
    <div className="w-full overflow-hidden rounded-lg ring" style={{ ["--shell-height" as string]: "300px" }}>
      <AppShell
        embedded
        shortcut={false}
        mainAs="div"
        drawerLabel="지원 센터 메뉴"
        sidebar={
          <Nav aria-label="지원 센터 메뉴">
            <Nav.Brand mark="S">지원 센터</Nav.Brand>
            <Nav.List>
              {items.map(([id, label, icon]) => <Nav.Item key={id} label={label} icon={icon} current={page === id} onSelect={() => setPage(id)} />)}
            </Nav.List>
          </Nav>
        }
      >
        <PageHeader level={3} title={items.find((i) => i[0] === page)![1]} description="창이 900px 아래면 서랍과 위쪽 막대도 이 틀 안에 머뭅니다." />
      </AppShell>
    </div>
  );
}

export default function AppShellPage() {
  return (
    <>
      <Playground
        stage="fill"
        description="아래 상자 안이 하나의 앱입니다. 메뉴를 눌러 페이지를 바꾸고, 바닥의 버튼으로 레일을 접어 보세요. 창을 900px 아래로 줄이면 사이드바가 서랍이 되고 위쪽 막대가 나타납니다."
        controls={controls}
        render={(v) => <DemoShell key={String(v.rail)} {...v} />}
        code={code}
      />

      <Examples>
        <Example
          title="Breadcrumb"
          description="마지막 항목은 current로 글자만(aria-current=&quot;page&quot;). AppShell 안에서는 href 항목이 renderLink로 그려집니다."
          code={`<Breadcrumb>
  <Breadcrumb.Item href="/">작업 공간</Breadcrumb.Item>
  <Breadcrumb.Item href="/projects">프로젝트</Breadcrumb.Item>
  <Breadcrumb.Item href="/projects/web">웹사이트 개편</Breadcrumb.Item>
  <Breadcrumb.Item current>시안_v3.fig</Breadcrumb.Item>
</Breadcrumb>`}
        >
          <BreadcrumbExample />
        </Example>

        <Example
          title="AppShell 없이 쓰는 Nav"
          description="Nav는 혼자서도 됩니다. href 없이 onSelect만 주면 버튼이 되고, Section은 label을 눌러 접습니다. ↑/↓로 항목 사이를 옮깁니다."
          code={`function MailNav() {
  const [current, setCurrent] = useState("inbox");
  const item = (id: string, label: string, icon: ReactNode, badge?: ReactNode) => (
    <Nav.Item label={label} icon={icon} badge={badge} current={current === id} onSelect={() => setCurrent(id)} />
  );
  return (
    <div className="flex flex-col overflow-hidden rounded-lg bg-bg ring" style={{ height: 340 }}>
      <Nav aria-label="메일함">
        <Nav.Brand mark="M">메일</Nav.Brand>
        <Nav.List>
          <Nav.Section label="편지함">
            {item("inbox", "받은 편지함", <InboxIcon />, 12)}
            {item("starred", "중요", <StarIcon />)}
            {item("sent", "보낸 편지함", <MailIcon />)}
            {item("archive", "보관함", <ArchiveIcon />)}
          </Nav.Section>
          <Nav.Section label="라벨" defaultOpen={false}>
            {item("billing", "결제", <CardIcon />, 3)}
            {item("team", "팀", <UsersIcon />)}
          </Nav.Section>
        </Nav.List>
      </Nav>
    </div>
  );
}`}
        >
          <NavExample />
        </Example>

        <Example
          title="PageTransition으로 내용 바꾸기"
          description="page 값이 바뀌면 짧게 떠오르며 들어오고, data-stagger의 자식이 하나씩 이어 들어옵니다. AppShell 안에서는 본문 스크롤도 맨 위로."
          code={`<PageTransition page={month}>
  <ul data-stagger className="grid gap-2">
    {lines.map((line) => (
      <li key={line.label} className="flex justify-between rounded-md bg-surface px-3 py-2 text-sm ring">
        <span>{line.label}</span>
        <span className="font-mono">{line.amount}</span>
      </li>
    ))}
  </ul>
</PageTransition>`}
        >
          <TransitionExample />
        </Example>

        <Example
          title="페이지 안에 넣은 셸: embedded"
          description="embedded면 셸이 화면 전체(100dvh) 대신 부모 높이(또는 --shell-height)를 채우고, 폰 서랍·배경막·docked SaveBar·SplitView 시트가 그 틀 안에 머뭅니다. 미리보기, 문서 속 데모, 관리 화면 안의 작은 앱에 씁니다. 900px 기준은 여전히 화면 폭입니다. 제목 수준은 PageHeader level로 바깥 문서에 맞춥니다."
          stage="fill"
          code={`<div style={{ "--shell-height": "300px" }}>
  <AppShell
    embedded
    shortcut={false}
    mainAs="div"
    sidebar={
      <Nav aria-label="지원 센터 메뉴">
        <Nav.Brand mark="S">지원 센터</Nav.Brand>
        <Nav.List>
          <Nav.Item label="받은 요청" icon={<InboxIcon />} current />
          <Nav.Item label="처리함" icon={<CheckIcon />} />
        </Nav.List>
      </Nav>
    }
  >
    <PageHeader level={3} title="받은 요청" />
  </AppShell>
</div>`}
        >
          <EmbeddedExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="AppShell"
          note="사이드바와 본문 영역의 틀. 높이는 100dvh(--shell-height나 embedded로 바꿈). 900px 이하에서는 사이드바가 배경막 있는 서랍(Esc·배경 클릭·가장자리로 밀어 닫기)이 되고 위쪽 막대가 나타납니다."
          rows={[
            { name: "sidebar", type: "ReactNode", required: true, description: "사이드바 내용. 보통 <Nav>." },
            { name: "children", type: "ReactNode", description: "페이지: PageHeader와 본문." },
            { name: "rail / defaultRail / onRailChange", type: "boolean / boolean / (rail: boolean) => void", default: "defaultRail = false", description: "아이콘 레일로 접힘(제어·비제어). 서랍 레이아웃에서는 무시." },
            { name: "drawerOpen / defaultDrawerOpen / onDrawerOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultDrawerOpen = false", description: "900px 이하 서랍의 열림(제어·비제어)." },
            { name: "drawerLabel", type: "string", default: '"메뉴"', description: "열린 서랍(모달 대화상자)의 이름." },
            { name: "menuLabel", type: "string", default: '"메뉴 열기"', description: "폰 막대의 메뉴 버튼 이름." },
            { name: "barActions", type: "ReactNode", description: "폰 위쪽 막대 오른쪽의 동작(보통 IconButton)." },
            { name: "renderLink", type: "(props: ComponentProps<\"a\"> & { href: string }) => ReactElement", description: "href가 있는 모든 Nav.Item·Nav.Brand·Breadcrumb.Item을 라우터 링크로 그립니다. 기본은 <a>." },
            { name: "mainAs", type: '"main" | "div"', default: '"main"', description: "본문 요소. 페이지에 이미 <main>이 있으면 \"div\"." },
            { name: "shortcut", type: "boolean", default: "true", description: "⌘\\ / Ctrl+\\로 레일 접기(입력란 안과 서랍 레이아웃에서는 동작 안 함)." },
            { name: "embedded", type: "boolean", description: "페이지 안의 셸: 100dvh 대신 부모 높이(또는 --shell-height)를 채우고 서랍·배경막·docked SaveBar·SplitView 시트가 틀 안에 머뭅니다. 900px 기준은 화면 폭 그대로." },
          ]}
        />
        <PropsTable
          title="Nav"
          note="<nav>. 부품: Nav.Brand · Nav.Search · Nav.List · Nav.Section · Nav.Item · Nav.Footer · Nav.RailToggle."
          rows={[
            { name: "aria-label", type: "string", default: '"주 메뉴"', description: "내비게이션 랜드마크의 이름." },
          ]}
        />
        <PropsTable
          title="Nav.Brand"
          rows={[
            { name: "href", type: "string", description: "있으면 링크(<a> 또는 renderLink), 없으면 <span>." },
            { name: "mark", type: "ReactNode", description: "이름 앞의 작은 표지: 글자, <svg>, <img>." },
            { name: "closeLabel", type: "string", default: '"메뉴 닫기"', description: "AppShell 서랍(900px 이하)의 닫기 버튼 이름." },
          ]}
        />
        <PropsTable
          title="Nav.Item"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: "항목 글자. 레일에서는 숨고 툴팁이 됩니다." },
            { name: "icon", type: "ReactNode", description: "앞 아이콘(16px). 레일에서는 이것만 보입니다." },
            { name: "badge", type: "ReactNode", description: "글자 뒤 개수·짧은 표시." },
            { name: "href / target / rel", type: "string", description: "링크(AppShell의 renderLink가 있으면 그것으로)." },
            { name: "onSelect", type: "(event: MouseEvent<HTMLElement>) => void", description: "href 없으면 버튼. 링크일 때도 이동 전에 불립니다." },
            { name: "current", type: "boolean", description: "지금 페이지(aria-current=\"page\"). 미끄러지는 강조가 놓입니다." },
            { name: "disabled", type: "boolean", description: "aria-disabled 링크로, 누를 수 없음." },
            { name: "tooltip", type: "string", default: "label(문자열일 때)", description: "레일에서 보이는 툴팁." },
            { name: "children", type: "ReactNode", description: "안쪽 항목. 있으면 접히는 그룹 머리가 됩니다." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen = true", description: "그룹의 열림." },
          ]}
        />
        <PropsTable
          title="Nav.Section"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: "구역 제목. 누르면 구역을 접습니다(레일에서는 가는 선)." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen = true", description: "구역의 열림." },
          ]}
        />
        <PropsTable
          title="Nav.Search"
          note="입력하면 맞지 않는 항목이 흐려지고 Enter로 첫 항목을 열며 ↓로 목록에 들어갑니다. ⌘K / Ctrl+K로 포커스합니다(레일·서랍이면 먼저 엽니다). CommandPalette가 ⌘K를 쓰면 shortcut={false}로 끄고, 앞선 리스너가 처리한 키(defaultPrevented)에는 반응하지 않습니다."
          rows={[
            { name: "value / defaultValue / onValueChange", type: "string / string / (value: string) => void", default: 'defaultValue = ""', description: "거르는 글자(제어·비제어)." },
            { name: "label", type: "string", default: '"메뉴 검색"', description: "입력란의 접근 가능한 이름." },
            { name: "placeholder", type: "string", default: '"검색 또는 이동"', description: "자리 표시 글자." },
            { name: "shortcut", type: "string | false", default: '"⌘K" | "Ctrl K"', description: "칸 안에 보이는 단축키 힌트. false면 ⌘K / Ctrl+K 리스너와 힌트를 모두 끕니다." },
            { name: "tooltip", type: "string", default: '"검색"', description: "레일에서의 툴팁." },
          ]}
        />
        <PropsTable
          title="Nav.List · Nav.Footer · Nav.RailToggle"
          rows={[
            { name: "Nav.List", type: "ComponentProps<\"div\">", description: "스크롤되는 항목 목록. ↑/↓/Home/End로 포커스 이동, 강조가 미끄러집니다." },
            { name: "Nav.Footer", type: "ComponentProps<\"div\">", description: "사이드바 바닥: 계정 항목, 레일 토글." },
            { name: "Nav.RailToggle collapseLabel", type: "string", default: '"사이드바 접기"', description: "펼쳐져 있을 때의 이름." },
            { name: "Nav.RailToggle expandLabel", type: "string", default: '"사이드바 펼치기"', description: "레일일 때의 이름." },
            { name: "Nav.RailToggle shortcut", type: "string", default: '"⌘\\" | "Ctrl \\"', description: "툴팁의 단축키 표시. AppShell 밖에서는 그려지지 않고, 서랍 레이아웃에서는 숨습니다." },
          ]}
        />
        <PropsTable
          title="PageHeader"
          note="<header>. 제목은 <h1>(level로 바꿈)입니다. 제목이 바뀌면 옛 제목이 사라지며 새 제목이 떠오르고, AppShell 안에서는 폰 막대의 제목이 됩니다."
          rows={[
            { name: "title", type: "ReactNode", required: true, description: "페이지 제목." },
            { name: "level", type: "1 | 2 | 3 | 4 | 5 | 6", default: "1", description: "제목의 머리글 수준. 페이지 안에 넣은 앱이나 사이트 머리 아래의 페이지처럼 문서 개요에 맞출 때." },
            { name: "description", type: "ReactNode", description: "제목 아래 설명. 길면 줄을 바꿉니다." },
            { name: "breadcrumb", type: "ReactNode", description: "제목 위의 <Breadcrumb>." },
            { name: "actions", type: "ReactNode", description: "제목 줄 끝의 버튼들." },
            { name: "tabs", type: "ReactNode", description: "머리 아래의 탭 줄(보통 Tabs.List)." },
          ]}
        />
        <PropsTable
          title="Breadcrumb · Breadcrumb.Item"
          rows={[
            { name: "Breadcrumb aria-label", type: "string", default: '"위치"', description: "<nav> 랜드마크의 이름. 항목은 <ol> 안에 그립니다." },
            { name: "Breadcrumb.Item href", type: "string", description: "링크(AppShell의 renderLink가 있으면 그것으로). 없으면 글자." },
            { name: "Breadcrumb.Item current", type: "boolean", description: "지금 페이지: 글자와 aria-current=\"page\"." },
          ]}
        />
        <PropsTable
          title="PageTransition"
          note="<div className=&quot;page-content&quot;>로 그립니다(AppShell 본문의 안쪽 여백)."
          rows={[
            { name: "page", type: "string | number", required: true, description: "페이지의 정체(경로, id). 바뀌면 들어오는 모션과 함께 AppShell 본문을 맨 위로 스크롤." },
            { name: "stagger", type: "string", default: '"[data-stagger] > *"', description: "하나씩 이어 들어올 요소의 선택자(처음 12개)." },
          ]}
        />
      </Props>
    </>
  );
}
