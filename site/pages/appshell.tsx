import { useState, type ReactNode } from "react";
import {
  AppShell, Badge, Breadcrumb, Button, IconButton, Nav, PageHeader, PageTransition, Tabs, toast, type RenderLink,
} from "@yakihyuk0728/stratum-ui";
import { indent, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";

const controls = {
  rail: ctl.bool("defaultRail", false, { description: tr("레일(아이콘만)로 접힌 채 시작합니다. 900px 이하에서는 서랍.", "Starts collapsed to a rail (icons only). A drawer at 900px and below.") }),
  breadcrumb: ctl.bool("breadcrumb", true),
  description: ctl.bool("description", true),
  actions: ctl.bool("actions", true),
  tabs: ctl.bool("tabs", false),
  footer: ctl.bool("Nav.Footer", true),
  search: ctl.bool("Nav.Search", true, { description: tr("메뉴를 거르는 칸. ⌘K가 겹치면 shortcut={false}.", "A box that filters the menu. If ⌘K clashes, shortcut={false}.") }),
};
type Opts = { [K in keyof typeof controls]: boolean };

type PageId = "home" | "web" | "app" | "calendar" | "members" | "billing" | "account";
type DemoPage = { title: string; crumb: string; desc: string; action: string; rows: [string, string][] };
const PAGES: Record<PageId, DemoPage> = tr<Record<PageId, DemoPage>>({
  home: { title: "홈", crumb: "작업 공간", desc: "이번 주에 맡은 작업과 마감이 가까운 일입니다.", action: "새 작업", rows: [["첫 화면 시안 정리", "오늘"], ["로그인 흐름 다시 보기", "내일"], ["가격 페이지 문구", "12월 2일"], ["온보딩 체크리스트", "12월 4일"]] },
  web: { title: "웹사이트 개편", crumb: "프로젝트", desc: "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다 · 12월 20일 출시.", action: "새 작업", rows: [["정보 구조 확정", "완료"], ["디자인 시안 3차", "진행 중"], ["콘텐츠 이전", "대기"], ["출시 공지 초안", "대기"]] },
  app: { title: "모바일 앱", crumb: "프로젝트", desc: "iOS · Android 앱 2.0 · 베타 테스트 중입니다.", action: "새 작업", rows: [["베타 피드백 정리", "진행 중"], ["푸시 알림 설정 화면", "검토"], ["다크 모드 색 맞추기", "완료"]] },
  calendar: { title: "일정", crumb: "작업 공간", desc: "팀 전체 회의와 마감 일정입니다.", action: "일정 추가", rows: [["주간 계획 회의", "월 10:00"], ["디자인 리뷰", "화 14:00"], ["1:1 · 이도윤", "수 16:30"]] },
  members: { title: "팀원", crumb: "팀", desc: "24명 · 초대 대기 2명.", action: "팀원 초대", rows: [["김하늘", "관리자"], ["이도윤", "편집자"], ["박서준", "멤버"], ["최유나", "게스트"]] },
  billing: { title: "결제", crumb: "관리", desc: "Team 요금제 · 좌석 24개 · 다음 결제일 12월 1일.", action: "결제 수단 추가", rows: [["2026년 11월 청구서", "결제됨"], ["2026년 10월 청구서", "결제됨"], ["2026년 9월 청구서", "실패"]] },
  account: { title: "김하늘", crumb: "계정", desc: "haneul@acme.example · 관리자", action: "프로필 저장", rows: [["이름", "김하늘"], ["이메일", "haneul@acme.example"], ["역할", "관리자"]] },
}, {
  home: { title: "Home", crumb: "Workspace", desc: "Your tasks this week and what's due soon.", action: "New task", rows: [["Tidy up home page mockups", "Today"], ["Revisit the sign-in flow", "Tomorrow"], ["Pricing page copy", "Dec 2"], ["Onboarding checklist", "Dec 4"]] },
  web: { title: "Website redesign", crumb: "Projects", desc: "A new structure and design for the company site · Launching Dec 20.", action: "New task", rows: [["Finalize site structure", "Done"], ["Design mockups, round 3", "In progress"], ["Content migration", "Waiting"], ["Launch announcement draft", "Waiting"]] },
  app: { title: "Mobile app", crumb: "Projects", desc: "iOS · Android app 2.0 · In beta.", action: "New task", rows: [["Sort beta feedback", "In progress"], ["Push notification settings", "In review"], ["Match dark mode colors", "Done"]] },
  calendar: { title: "Calendar", crumb: "Workspace", desc: "Meetings and deadlines for the whole team.", action: "Add event", rows: [["Weekly planning", "Mon 10:00"], ["Design review", "Tue 14:00"], ["1:1 · Doyun Lee", "Wed 16:30"]] },
  members: { title: "Members", crumb: "Team", desc: "24 members · 2 pending invites.", action: "Invite member", rows: [["Haneul Kim", "Admin"], ["Doyun Lee", "Editor"], ["Seojun Park", "Member"], ["Yuna Choi", "Guest"]] },
  billing: { title: "Billing", crumb: "Admin", desc: "Team plan · 24 seats · Next payment Dec 1.", action: "Add payment method", rows: [["November 2026 invoice", "Paid"], ["October 2026 invoice", "Paid"], ["September 2026 invoice", "Failed"]] },
  account: { title: "Haneul Kim", crumb: "Account", desc: "haneul@acme.example · Admin", action: "Save profile", rows: [["Name", "Haneul Kim"], ["Email", "haneul@acme.example"], ["Role", "Admin"]] },
});

// The demo app's words, shared by the preview and its code.
const S = tr({
  workspace: "작업 공간", home: "홈", projects: "프로젝트", web: "웹사이트 개편", app: "모바일 앱", calendar: "일정", admin: "관리",
  members: "팀원", billing: "결제", soon: "준비 중", me: "김하늘", meInitial: "김", share: "공유", newTask: "새 작업", view: "보기",
  tasks: "작업", files: "파일", webDesc: "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다.", content: "페이지 내용",
  cmdk: "⌘K는 CommandPalette가 쓸 때", mockup: "시안_v3.fig", spec: "요구사항.pdf", menu: "예시 앱 메뉴",
}, {
  workspace: "Workspace", home: "Home", projects: "Projects", web: "Website redesign", app: "Mobile app", calendar: "Calendar", admin: "Admin",
  members: "Members", billing: "Billing", soon: "Soon", me: "Haneul Kim", meInitial: "H", share: "Share", newTask: "New task", view: "View",
  tasks: "Tasks", files: "Files", webDesc: "A new structure and design for the company site.", content: "Page content",
  cmdk: "when CommandPalette uses ⌘K", mockup: "mockup_v3.fig", spec: "requirements.pdf", menu: "Example app menu",
});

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
        drawerLabel={S.menu}
        barActions={o.actions ? <IconButton label={p.action} icon={I.plus} onClick={() => toast(p.action)} /> : undefined}
        sidebar={
          <Nav aria-label={S.menu}>
            <Nav.Brand href="/home" mark="A">Acme</Nav.Brand>
            {o.search && <Nav.Search shortcut={false} />}
            <Nav.List>
              <Nav.Section label={S.workspace}>
                {item("home", S.home, I.home)}
                <Nav.Item label={S.projects} icon={I.folder}>
                  {item("web", S.web, undefined, 12)}
                  {item("app", S.app, undefined, 8)}
                </Nav.Item>
                {item("calendar", S.calendar, I.calendar)}
              </Nav.Section>
              <Nav.Section label={S.admin}>
                {item("members", S.members, I.users, 24)}
                {item("billing", S.billing, I.card)}
                <Nav.Item label="SSO" icon={I.lock} badge={S.soon} disabled tooltip={tr("SSO · 준비 중", "SSO · Coming soon")} />
              </Nav.Section>
            </Nav.List>
            {o.footer && (
              <Nav.Footer>
                {item("account", S.me, <span className="nav-avatar">{S.meInitial}</span>)}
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
            actions={o.actions ? <><Button size="sm" variant="secondary">{S.share}</Button><Button size="sm" icon={I.plus} onClick={() => toast(p.action)}>{p.action}</Button></> : undefined}
            tabs={o.tabs ? (
              <Tabs.List aria-label={S.view}>
                <Tabs.Tab value="tasks">{S.tasks}</Tabs.Tab>
                <Tabs.Tab value="files">{S.files}</Tabs.Tab>
              </Tabs.List>
            ) : undefined}
          />
          <PageTransition page={`${page}/${tab}`}>
            <Rows rows={tab === "files" ? [[S.mockup, "12.4 MB"], [S.spec, "820 KB"]] : p.rows} />
          </PageTransition>
        </Tabs>
      </AppShell>
    </div>
  );
}

function code(o: Opts) {
  const header = [
    "<PageHeader",
    `  title="${S.web}"`,
    o.description && `  description="${S.webDesc}"`,
    o.breadcrumb && `  breadcrumb={
    <Breadcrumb>
      <Breadcrumb.Item href="/projects">${S.projects}</Breadcrumb.Item>
      <Breadcrumb.Item current>${S.web}</Breadcrumb.Item>
    </Breadcrumb>
  }`,
    o.actions && `  actions={<><Button size="sm" variant="secondary">${S.share}</Button><Button size="sm" icon={<PlusIcon />}>${S.newTask}</Button></>}`,
    o.tabs && `  tabs={
    <Tabs.List aria-label="${S.view}">
      <Tabs.Tab value="tasks">${S.tasks}</Tabs.Tab>
      <Tabs.Tab value="files">${S.files}</Tabs.Tab>
    </Tabs.List>
  }`,
    "/>",
  ].filter(Boolean).join("\n");
  const footer = o.footer ? `
    <Nav.Footer>
      <Nav.Item href="/account" label="${S.me}" icon={<span className="nav-avatar">${S.meInitial}</span>} />
      <Nav.RailToggle />
    </Nav.Footer>` : "";
  const body = o.tabs
    ? `<Tabs value={tab} onValueChange={setTab}>
${indent(header)}
  <PageTransition page={\`\${route}/\${tab}\`}>{/* ${S.content} */}</PageTransition>
</Tabs>`
    : `${header}
<PageTransition page={route}>{/* ${S.content} */}</PageTransition>`;
  const names = ["AppShell", "Nav", "PageHeader", "PageTransition", ...(o.breadcrumb ? ["Breadcrumb"] : []), ...(o.actions ? ["Button", "IconButton"] : []), ...(o.tabs ? ["Tabs"] : [])];
  return snippet(names, `<AppShell
  renderLink={(props) => <Link to={props.href} {...props} />}${o.rail ? "\n  defaultRail" : ""}${o.actions ? `\n  barActions={<IconButton label="${S.newTask}" icon={<PlusIcon />} />}` : ""}
  sidebar={
    <Nav>
      <Nav.Brand href="/" mark="A">Acme</Nav.Brand>${o.search ? `
      <Nav.Search shortcut={false} /> {/* ${S.cmdk} */}` : ""}
      <Nav.List>
        <Nav.Section label="${S.workspace}">
          <Nav.Item href="/" label="${S.home}" icon={<HomeIcon />} current={route === "/"} />
          <Nav.Item label="${S.projects}" icon={<FolderIcon />}>
            <Nav.Item href="/projects/web" label="${S.web}" badge={12} current />
            <Nav.Item href="/projects/app" label="${S.app}" badge={8} />
          </Nav.Item>
        </Nav.Section>
        <Nav.Section label="${S.admin}">
          <Nav.Item href="/members" label="${S.members}" icon={<UsersIcon />} badge={24} />
          <Nav.Item label="SSO" icon={<LockIcon />} badge="${S.soon}" disabled />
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
      <Breadcrumb.Item href="#/appshell" onClick={(e) => e.preventDefault()}>{S.workspace}</Breadcrumb.Item>
      <Breadcrumb.Item href="#/appshell" onClick={(e) => e.preventDefault()}>{S.projects}</Breadcrumb.Item>
      <Breadcrumb.Item href="#/appshell" onClick={(e) => e.preventDefault()}>{S.web}</Breadcrumb.Item>
      <Breadcrumb.Item current>{S.mockup}</Breadcrumb.Item>
    </Breadcrumb>
  );
}

const M = tr(
  { mailbox: "메일함", mail: "메일", folders: "편지함", inbox: "받은 편지함", starred: "중요", sent: "보낸 편지함", archive: "보관함", labels: "라벨", billing: "결제", team: "팀" },
  { mailbox: "Mailbox", mail: "Mail", folders: "Folders", inbox: "Inbox", starred: "Starred", sent: "Sent", archive: "Archive", labels: "Labels", billing: "Billing", team: "Team" },
);

function NavExample() {
  const [current, setCurrent] = useState("inbox");
  const item = (id: string, label: string, icon: ReactNode, badge?: ReactNode) => (
    <Nav.Item label={label} icon={icon} badge={badge} current={current === id} onSelect={() => setCurrent(id)} />
  );
  return (
    <div className="flex w-full max-w-xs flex-col overflow-hidden rounded-lg bg-bg ring" style={{ height: 340 }}>
      <Nav aria-label={M.mailbox}>
        <Nav.Brand mark="M">{M.mail}</Nav.Brand>
        <Nav.List>
          <Nav.Section label={M.folders}>
            {item("inbox", M.inbox, I.inbox, 12)}
            {item("starred", M.starred, I.star)}
            {item("sent", M.sent, I.mail)}
            {item("archive", M.archive, I.archive)}
          </Nav.Section>
          <Nav.Section label={M.labels} defaultOpen={false}>
            {item("billing", M.billing, I.card, 3)}
            {item("team", M.team, I.users)}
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
        <IconButton label={tr("이전 달", "Previous month")} icon={<span aria-hidden>‹</span>} onClick={() => setMonth((m) => (m === 1 ? 12 : m - 1))} />
        <span className="font-semibold" aria-live="polite">{tr(`2026년 ${month}월 청구서`, `${new Date(2026, month - 1).toLocaleString("en-US", { month: "long" })} 2026 invoice`)}</span>
        <IconButton label={tr("다음 달", "Next month")} icon={<span aria-hidden>›</span>} onClick={() => setMonth((m) => (m === 12 ? 1 : m + 1))} />
      </div>
      <PageTransition page={month} className="p-0">
        <ul data-stagger className="grid gap-2">
          {tr(["Team 요금제 · 좌석 24개", "추가 저장 공간 100GB", "부가세"], ["Team plan · 24 seats", "Extra storage 100GB", "Tax"]).map((line, i) => (
            <li key={line} className="flex justify-between gap-3 rounded-md bg-surface px-3 py-2 text-sm ring">
              <span className="truncate">{line}</span>
              <span className="font-mono">{tr(`₩${((month * 7 + i * 13) % 40 + 10) * 1000}`, `$${(month * 7 + i * 13) % 40 + 10}`)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-right"><Badge tone="success" dot>{tr("결제됨", "Paid")}</Badge></p>
      </PageTransition>
    </div>
  );
}

const HELP = tr(
  { menu: "지원 센터 메뉴", name: "지원 센터", requests: "받은 요청", resolved: "처리함", team: "팀" },
  { menu: "Help center menu", name: "Help center", requests: "Requests", resolved: "Resolved", team: "Team" },
);

function EmbeddedExample() {
  const [page, setPage] = useState("inbox");
  const items = [["inbox", HELP.requests, I.inbox], ["done", HELP.resolved, I.check], ["team", HELP.team, I.users]] as const;
  return (
    <div className="w-full overflow-hidden rounded-lg ring" style={{ ["--shell-height" as string]: "300px" }}>
      <AppShell
        embedded
        shortcut={false}
        mainAs="div"
        drawerLabel={HELP.menu}
        sidebar={
          <Nav aria-label={HELP.menu}>
            <Nav.Brand mark="S">{HELP.name}</Nav.Brand>
            <Nav.List>
              {items.map(([id, label, icon]) => <Nav.Item key={id} label={label} icon={icon} current={page === id} onSelect={() => setPage(id)} />)}
            </Nav.List>
          </Nav>
        }
      >
        <PageHeader level={3} title={items.find((i) => i[0] === page)![1]} description={tr("창이 900px 아래면 서랍과 위쪽 막대도 이 틀 안에 머뭅니다.", "Below 900px, the drawer and top bar stay inside this frame too.")} />
      </AppShell>
    </div>
  );
}

export default function AppShellPage() {
  return (
    <>
      <Playground
        stage="fill"
        description={tr("메뉴를 눌러 보세요. 창을 900px 아래로 줄이면 서랍이 됩니다.", "Click around the menu. Narrow the window below 900px and it becomes a drawer.")}
        controls={controls}
        render={(v) => <DemoShell key={String(v.rail)} {...v} />}
        code={code}
      />

      <Examples>
        <Example
          title="Breadcrumb"
          description={tr("마지막 항목은 current로 둡니다. AppShell 안에서는 renderLink로 그립니다.", "Mark the last item current. Inside AppShell, items render through renderLink.")}
          code={`<Breadcrumb>
  <Breadcrumb.Item href="/">${S.workspace}</Breadcrumb.Item>
  <Breadcrumb.Item href="/projects">${S.projects}</Breadcrumb.Item>
  <Breadcrumb.Item href="/projects/web">${S.web}</Breadcrumb.Item>
  <Breadcrumb.Item current>${S.mockup}</Breadcrumb.Item>
</Breadcrumb>`}
        >
          <BreadcrumbExample />
        </Example>

        <Example
          title={tr("AppShell 없이 쓰는 Nav", "Nav without AppShell")}
          description={tr("href 없이 onSelect만 주면 버튼이 됩니다. ↑/↓로 옮겨 보세요.", "With onSelect and no href, items are buttons. Move with ↑/↓.")}
          code={`function MailNav() {
  const [current, setCurrent] = useState("inbox");
  const item = (id: string, label: string, icon: ReactNode, badge?: ReactNode) => (
    <Nav.Item label={label} icon={icon} badge={badge} current={current === id} onSelect={() => setCurrent(id)} />
  );
  return (
    <div className="flex flex-col overflow-hidden rounded-lg bg-bg ring" style={{ height: 340 }}>
      <Nav aria-label="${M.mailbox}">
        <Nav.Brand mark="M">${M.mail}</Nav.Brand>
        <Nav.List>
          <Nav.Section label="${M.folders}">
            {item("inbox", "${M.inbox}", <InboxIcon />, 12)}
            {item("starred", "${M.starred}", <StarIcon />)}
            {item("sent", "${M.sent}", <MailIcon />)}
            {item("archive", "${M.archive}", <ArchiveIcon />)}
          </Nav.Section>
          <Nav.Section label="${M.labels}" defaultOpen={false}>
            {item("billing", "${M.billing}", <CardIcon />, 3)}
            {item("team", "${M.team}", <UsersIcon />)}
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
          title={tr("PageTransition으로 내용 바꾸기", "Swapping content with PageTransition")}
          description={tr("page가 바뀔 때마다 들어옵니다. data-stagger의 자식은 하나씩.", "It enters each time page changes. Children of data-stagger come in one by one.")}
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
          title={tr("페이지 안에 넣은 셸", "A shell inside a page")}
          description={tr("embedded면 부모 높이를 채우고 서랍도 그 안에 머뭅니다. 900px 기준은 여전히 화면 폭입니다.", "With embedded it fills its parent's height and the drawer stays inside. The 900px breakpoint is still the screen width.")}
          stage="fill"
          code={`<div style={{ "--shell-height": "300px" }}>
  <AppShell
    embedded
    shortcut={false}
    mainAs="div"
    sidebar={
      <Nav aria-label="${HELP.menu}">
        <Nav.Brand mark="S">${HELP.name}</Nav.Brand>
        <Nav.List>
          <Nav.Item label="${HELP.requests}" icon={<InboxIcon />} current />
          <Nav.Item label="${HELP.resolved}" icon={<CheckIcon />} />
        </Nav.List>
      </Nav>
    }
  >
    <PageHeader level={3} title="${HELP.requests}" />
  </AppShell>
</div>`}
        >
          <EmbeddedExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="AppShell"
          note={tr("높이는 100dvh(--shell-height나 embedded로 바꿈). 900px 이하에서는 사이드바가 서랍이 됩니다.", "Height is 100dvh (change it with --shell-height or embedded). At 900px and below the sidebar becomes a drawer.")}
          rows={[
            { name: "sidebar", type: "ReactNode", required: true, description: tr("사이드바 내용. 보통 <Nav>.", "The sidebar's content, usually <Nav>.") },
            { name: "children", type: "ReactNode", description: tr("페이지: PageHeader와 본문.", "The page: PageHeader and the body.") },
            { name: "rail / defaultRail / onRailChange", type: "boolean / boolean / (rail: boolean) => void", default: "defaultRail = false", description: tr("아이콘 레일로 접힘(제어·비제어). 서랍 레이아웃에서는 무시.", "Collapsed to an icon rail (controlled or not). Ignored in the drawer layout.") },
            { name: "drawerOpen / defaultDrawerOpen / onDrawerOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultDrawerOpen = false", description: tr("900px 이하 서랍의 열림(제어·비제어).", "Whether the drawer is open at 900px and below (controlled or not).") },
            { name: "drawerLabel", type: "string", default: tr('"메뉴"', '"Menu"'), description: tr("열린 서랍(모달 대화상자)의 이름.", "The name of the open drawer (a modal dialog).") },
            { name: "menuLabel", type: "string", default: tr('"메뉴 열기"', '"Open menu"'), description: tr("폰 막대의 메뉴 버튼 이름.", "The name of the menu button in the phone bar.") },
            { name: "barActions", type: "ReactNode", description: tr("폰 위쪽 막대 오른쪽의 동작(보통 IconButton).", "Actions at the right of the phone's top bar (usually IconButton).") },
            { name: "renderLink", type: "(props: ComponentProps<\"a\"> & { href: string }) => ReactElement", description: tr("href 있는 항목을 라우터 링크로 그립니다. 기본은 <a>.", "Renders items with an href as router links. Defaults to <a>.") },
            { name: "mainAs", type: '"main" | "div"', default: '"main"', description: tr("본문 요소. 페이지에 이미 <main>이 있으면 \"div\".", "The body element. \"div\" if the page already has a <main>.") },
            { name: "shortcut", type: "boolean", default: "true", description: tr("⌘\\ / Ctrl+\\로 레일 접기(입력란 안과 서랍 레이아웃에서는 동작 안 함).", "⌘\\ / Ctrl+\\ toggles the rail (not inside inputs or in the drawer layout).") },
            { name: "embedded", type: "boolean", description: tr("100dvh 대신 부모 높이(또는 --shell-height)를 채웁니다. 900px 기준은 화면 폭 그대로.", "Fills the parent's height (or --shell-height) instead of 100dvh. The 900px breakpoint still follows the screen.") },
          ]}
        />
        <PropsTable
          title="Nav"
          note={tr("<nav>로 그립니다.", "Renders a <nav>.")}
          rows={[
            { name: "aria-label", type: "string", default: tr('"주 메뉴"', '"Main menu"'), description: tr("내비게이션 랜드마크의 이름.", "The name of the navigation landmark.") },
          ]}
        />
        <PropsTable
          title="Nav.Brand"
          rows={[
            { name: "href", type: "string", description: tr("있으면 링크(<a> 또는 renderLink), 없으면 <span>.", "A link if set (<a> or renderLink), otherwise a <span>.") },
            { name: "mark", type: "ReactNode", description: tr("이름 앞의 작은 표지.", "A small mark before the name.") },
            { name: "closeLabel", type: "string", default: tr('"메뉴 닫기"', '"Close menu"'), description: tr("AppShell 서랍(900px 이하)의 닫기 버튼 이름.", "The name of the close button in AppShell's drawer (900px and below).") },
          ]}
        />
        <PropsTable
          title="Nav.Item"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: tr("항목 글자. 레일에서는 숨고 툴팁이 됩니다.", "The item's text. Hidden in the rail, where it becomes a tooltip.") },
            { name: "icon", type: "ReactNode", description: tr("앞 아이콘(16px). 레일에서는 이것만 보입니다.", "A leading icon (16px). The only thing shown in the rail.") },
            { name: "badge", type: "ReactNode", description: tr("글자 뒤 개수·짧은 표시.", "A count or short marker after the text.") },
            { name: "href / target / rel", type: "string", description: tr("링크(AppShell의 renderLink가 있으면 그것으로).", "A link (through AppShell's renderLink if there is one).") },
            { name: "onSelect", type: "(event: MouseEvent<HTMLElement>) => void", description: tr("href 없으면 버튼. 링크일 때도 이동 전에 불립니다.", "Without an href it's a button. On links it's called before navigating.") },
            { name: "current", type: "boolean", description: tr("지금 페이지(aria-current=\"page\").", "The current page (aria-current=\"page\").") },
            { name: "disabled", type: "boolean", description: tr("aria-disabled 링크로, 누를 수 없음.", "An aria-disabled link that can't be clicked.") },
            { name: "tooltip", type: "string", default: tr("label(문자열일 때)", "label (when a string)"), description: tr("레일에서 보이는 툴팁.", "The tooltip shown in the rail.") },
            { name: "children", type: "ReactNode", description: tr("안쪽 항목. 있으면 접히는 그룹 머리가 됩니다.", "Nested items. With them, it becomes a collapsible group header.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen = true", description: tr("그룹의 열림.", "Whether the group is open.") },
          ]}
        />
        <PropsTable
          title="Nav.Section"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: tr("구역 제목. 누르면 구역을 접습니다(레일에서는 가는 선).", "The section title. Click it to collapse the section (a thin line in the rail).") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen = true", description: tr("구역의 열림.", "Whether the section is open.") },
          ]}
        />
        <PropsTable
          title="Nav.Search"
          note={tr("Enter로 첫 항목을 엽니다. ⌘K가 CommandPalette와 겹치면 shortcut={false}.", "Enter opens the first match. If ⌘K clashes with CommandPalette, shortcut={false}.")}
          rows={[
            { name: "value / defaultValue / onValueChange", type: "string / string / (value: string) => void", default: 'defaultValue = ""', description: tr("거르는 글자(제어·비제어).", "The filter text (controlled or not).") },
            { name: "label", type: "string", default: tr('"메뉴 검색"', '"Search menu"'), description: tr("입력란의 접근 가능한 이름.", "The input's accessible name.") },
            { name: "placeholder", type: "string", default: tr('"검색 또는 이동"', '"Search or jump to"'), description: tr("자리 표시 글자.", "Placeholder text.") },
            { name: "shortcut", type: "string | false", default: '"⌘K" | "Ctrl K"', description: tr("단축키 힌트. false면 리스너도 끕니다.", "The shortcut hint. false turns off the listener too.") },
            { name: "tooltip", type: "string", default: tr('"검색"', '"Search"'), description: tr("레일에서의 툴팁.", "The tooltip in the rail.") },
          ]}
        />
        <PropsTable
          title="Nav.List · Nav.Footer · Nav.RailToggle"
          rows={[
            { name: "Nav.List", type: "ComponentProps<\"div\">", description: tr("스크롤되는 항목 목록. 화살표 키로 포커스를 옮깁니다.", "The scrolling list of items. Arrow keys move focus.") },
            { name: "Nav.Footer", type: "ComponentProps<\"div\">", description: tr("사이드바 바닥: 계정 항목, 레일 토글.", "The sidebar's bottom: account item, rail toggle.") },
            { name: "Nav.RailToggle collapseLabel", type: "string", default: tr('"사이드바 접기"', '"Collapse sidebar"'), description: tr("펼쳐져 있을 때의 이름.", "Its name while expanded.") },
            { name: "Nav.RailToggle expandLabel", type: "string", default: tr('"사이드바 펼치기"', '"Expand sidebar"'), description: tr("레일일 때의 이름.", "Its name as a rail.") },
            { name: "Nav.RailToggle shortcut", type: "string", default: '"⌘\\" | "Ctrl \\"', description: tr("툴팁의 단축키 표시. AppShell 밖에서는 그리지 않습니다.", "The shortcut shown in the tooltip. Not shown outside AppShell.") },
          ]}
        />
        <PropsTable
          title="PageHeader"
          note={tr("제목은 <h1>(level로 바꿈). AppShell 안에서는 폰 막대의 제목도 됩니다.", "The title is an <h1> (change it with level). Inside AppShell it's also the phone bar's title.")}
          rows={[
            { name: "title", type: "ReactNode", required: true, description: tr("페이지 제목.", "The page title.") },
            { name: "level", type: "1 | 2 | 3 | 4 | 5 | 6", default: "1", description: tr("제목의 머리글 수준. 문서 개요에 맞춥니다.", "The title's heading level, to fit the document outline.") },
            { name: "description", type: "ReactNode", description: tr("제목 아래 설명.", "A description under the title.") },
            { name: "breadcrumb", type: "ReactNode", description: tr("제목 위의 <Breadcrumb>.", "A <Breadcrumb> above the title.") },
            { name: "actions", type: "ReactNode", description: tr("제목 줄 끝의 버튼들.", "Buttons at the end of the title row.") },
            { name: "tabs", type: "ReactNode", description: tr("머리 아래의 탭 줄(보통 Tabs.List).", "A row of tabs under the header (usually Tabs.List).") },
          ]}
        />
        <PropsTable
          title="Breadcrumb · Breadcrumb.Item"
          rows={[
            { name: "Breadcrumb aria-label", type: "string", default: tr('"위치"', '"Breadcrumb"'), description: tr("<nav> 랜드마크의 이름. 항목은 <ol> 안에 그립니다.", "The <nav> landmark's name. Items render inside an <ol>.") },
            { name: "Breadcrumb.Item href", type: "string", description: tr("링크(AppShell의 renderLink가 있으면 그것으로). 없으면 글자.", "A link (through AppShell's renderLink if there is one); plain text without it.") },
            { name: "Breadcrumb.Item current", type: "boolean", description: tr("지금 페이지: 글자와 aria-current=\"page\".", "The current page: plain text with aria-current=\"page\".") },
          ]}
        />
        <PropsTable
          title="PageTransition"
          note={tr("<div className=\"page-content\">로 그립니다(AppShell 본문의 안쪽 여백).", "Renders a <div className=\"page-content\"> (the padding of AppShell's body).")}
          rows={[
            { name: "page", type: "string | number", required: true, description: tr("페이지 키(경로, id). 바뀌면 본문을 맨 위로 올립니다.", "The page key (a path or id). When it changes, the body scrolls to the top.") },
            { name: "stagger", type: "string", default: '"[data-stagger] > *"', description: tr("하나씩 이어 들어올 요소의 선택자(처음 12개).", "A selector for elements that enter one after another (the first 12).") },
          ]}
        />
      </Props>
    </>
  );
}
