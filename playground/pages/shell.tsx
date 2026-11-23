import { useState, type ReactNode } from "react";
import { Button, IconButton } from "../../src/react/button";
import { AppShell, Breadcrumb, Nav, PageHeader, PageTransition, type RenderLink } from "../../src/react/shell";
import { Tabs } from "../../src/react/tabs";
import "./shell.css";

export const title = "Shell";

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  home: icon(<><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>),
  folder: icon(<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />),
  calendar: icon(<><path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" /></>),
  users: icon(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  shield: icon(<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />),
  lock: icon(<><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>),
  card: icon(<><rect width="20" height="14" x="2" y="5" rx="2" /><path d="M2 10h20" /></>),
  bell: icon(<><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></>),
  settings: icon(<><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></>),
  plus: icon(<><path d="M5 12h14" /><path d="M12 5v14" /></>),
};

type Page = { title: string; crumb: string; desc: string; action: string; rows: [string, string, string][]; tabs?: boolean };
const people = ["김하늘", "이도윤", "박서준", "최유나", "정민재", "한지우"];
const tasks = ["첫 화면 시안 정리", "로그인 흐름 다시 보기", "가격 페이지 문구", "온보딩 체크리스트", "알림 설정 화면", "접근성 점검", "다크 모드 색 맞추기", "출시 공지 초안", "사용성 테스트 일정", "아이콘 세트 교체"];
const rows = (n: number, f: (i: number) => [string, string, string]) => Array.from({ length: n }, (_, i) => f(i));
const project = (name: string, desc: string, offset: number): Page => ({
  title: name, crumb: "프로젝트", desc, action: "새 작업", tabs: true,
  rows: rows(10, (i) => [tasks[(i + offset) % tasks.length], people[(i + offset) % people.length], ["진행 중", "완료", "검토", "대기"][i % 4]]),
});
const PAGES: Record<string, Page> = {
  home: { title: "홈", crumb: "작업 공간", desc: "이번 주에 맡은 작업과 마감이 가까운 일입니다.", action: "새 작업", rows: rows(12, (i) => [tasks[(i * 3) % tasks.length], ["웹사이트 개편", "모바일 앱", "브랜드 가이드"][i % 3], ["오늘", "내일", "11월 26일", "12월 2일"][i % 4]]) },
  web: project("웹사이트 개편", "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다 · 12월 20일 출시.", 0),
  app: project("모바일 앱", "iOS · Android 앱 2.0 · 베타 테스트 중입니다.", 3),
  brand: project("브랜드 가이드", "로고 · 색 · 글꼴 사용 규칙을 한곳에 모읍니다.", 5),
  roadmap: project("2027 로드맵", "내년 분기별 목표와 우선순위를 정합니다.", 7),
  calendar: { title: "일정", crumb: "작업 공간", desc: "팀 전체 회의와 마감 일정입니다.", action: "일정 추가", rows: rows(8, (i) => [["주간 계획 회의", "디자인 리뷰", "1:1 · 이도윤", "베타 피드백 공유", "분기 회고", "고객 인터뷰", "출시 점검", "팀 점심"][i], ["11월 24일", "11월 25일", "11월 27일"][i % 3], ["10:00", "14:00", "16:30"][i % 3]]) },
  members: { title: "팀원", crumb: "팀", desc: "24명 · 초대 대기 2명.", action: "팀원 초대", rows: rows(12, (i) => [people[i % people.length] + (i > 5 ? ` ${i}` : ""), ["관리자", "편집자", "멤버", "게스트"][i % 4], ["방금", "1시간 전", "어제", "3일 전"][i % 4]]) },
  roles: { title: "역할과 권한", crumb: "팀", desc: "역할마다 볼 수 있는 것과 바꿀 수 있는 것을 정합니다.", action: "역할 추가", rows: rows(4, (i) => [["관리자", "편집자", "멤버", "게스트"][i], ["결제와 설정까지 모두", "프로젝트 만들기와 편집", "맡은 프로젝트에서 작업", "공유받은 것만 보기"][i], `${[2, 5, 15, 2][i]}명`]) },
  billing: { title: "결제", crumb: "관리", desc: "Team 요금제 · 좌석 24개 · 다음 결제일 12월 1일.", action: "결제 수단 추가", rows: rows(8, (i) => [`2026년 ${11 - i}월 청구서`, `₩${(432000 - (i % 3) * 18000).toLocaleString("ko-KR")}`, i === 4 ? "실패" : "결제됨"]) },
  alerts: { title: "알림", crumb: "관리", desc: "읽지 않은 알림 3개.", action: "모두 읽음", rows: rows(8, (i) => [["이도윤 님이 작업을 맡겼습니다", "결제 카드가 곧 만료됩니다", "‘가격 페이지 문구’에 댓글 2개", "베타 빌드가 준비됐습니다", "최유나 님이 팀에 들어왔습니다", "주간 요약이 도착했습니다", "파일 3개가 공유됐습니다", "일정이 바뀌었습니다"][i], ["웹사이트 개편", "결제", "모바일 앱", "팀"][i % 4], ["방금", "12분 전", "1시간 전", "어제"][i % 4]]) },
  settings: { title: "설정", crumb: "시스템", desc: "작업 공간 전체에 적용되는 값입니다.", action: "변경 저장", rows: rows(6, (i) => [["작업 공간 이름", "주소", "기본 언어", "시간대", "주 시작 요일", "2단계 인증"][i], ["Acme", "acme.example", "한국어", "Asia/Seoul", "월요일", "모두 필수"][i], ""]) },
  account: { title: "김하늘", crumb: "계정", desc: "haneul@acme.example · 관리자", action: "프로필 저장", rows: rows(4, (i) => [["이름", "이메일", "역할", "마지막 로그인"][i], ["김하늘", "haneul@acme.example", "관리자", "오늘 09:12"][i], ""]) },
};
const TAB_ROWS: Record<string, [string, string, string][]> = {
  schedule: [["기획", "11월 4일 – 11월 15일", "완료"], ["디자인", "11월 18일 – 12월 6일", "진행 중"], ["개발", "12월 9일 – 12월 17일", "대기"], ["출시", "12월 20일", "대기"]],
  files: [["시안_v3.fig", "12.4 MB", "김하늘"], ["요구사항.pdf", "820 KB", "이도윤"], ["회의록_1121.md", "4 KB", "박서준"]],
};

function Rows({ items }: { items: [string, string, string][] }) {
  return (
    <div data-stagger className="pg-shell-rows overflow-hidden rounded-lg bg-surface ring">
      {items.map(([a, b, c]) => (
        <div key={a + b} className="flex items-center gap-4 border-b px-4" style={{ height: 48 }}>
          <span className="min-w-0 flex-1 truncate font-medium">{a}</span>
          <span className="truncate text-sm text-text-hint">{b}</span>
          {c && <span className="text-right text-sm text-text-hint max-sm:hidden" style={{ width: 96 }}>{c}</span>}
        </div>
      ))}
    </div>
  );
}

export default function ShellPage() {
  const [page, setPage] = useState("web");
  const [tab, setTab] = useState("tasks");
  const p = PAGES[page];
  const go = (id: string) => { setPage(id); setTab("tasks"); };
  // A router's link, in miniature: the href is a path, a click navigates without reloading.
  const renderLink: RenderLink = (props) => (
    <a {...props} onClick={(e) => { props.onClick?.(e); e.preventDefault(); if (!e.currentTarget.hasAttribute("aria-disabled")) go(props.href.slice(1)); }} />
  );
  const item = (id: string, label: string, icon?: ReactNode, badge?: ReactNode) => (
    <Nav.Item key={id} href={`/${id}`} label={label} icon={icon} badge={badge} current={page === id} />
  );

  const header = (
    <PageHeader
      title={p.title}
      breadcrumb={<Breadcrumb><Breadcrumb.Item href="/home">{p.crumb}</Breadcrumb.Item><Breadcrumb.Item current>{p.title}</Breadcrumb.Item></Breadcrumb>}
      description={p.desc}
      actions={<><Button size="sm" variant="secondary">공유</Button><Button size="sm" icon={I.plus}>{p.action}</Button></>}
      tabs={p.tabs && (
        <Tabs.List aria-label="보기">
          <Tabs.Tab value="tasks">작업</Tabs.Tab>
          <Tabs.Tab value="schedule">일정</Tabs.Tab>
          <Tabs.Tab value="files">파일</Tabs.Tab>
        </Tabs.List>
      )}
    />
  );

  return (
    <AppShell
      data-testid="shell"
      className="pg-shell-frame"
      mainAs="div"
      renderLink={renderLink}
      barActions={<IconButton label={p.action} icon={I.plus} />}
      sidebar={
        <Nav>
          <Nav.Brand href="/home" mark="A">Acme</Nav.Brand>
          <Nav.Search />
          <Nav.List>
            <Nav.Section label="작업 공간">
              {item("home", "홈", I.home)}
              <Nav.Item label="프로젝트" icon={I.folder}>
                {item("web", "웹사이트 개편", undefined, 12)}
                {item("app", "모바일 앱", undefined, 8)}
                {item("brand", "브랜드 가이드", undefined, 3)}
                {item("roadmap", "2027 로드맵", undefined, 5)}
              </Nav.Item>
              {item("calendar", "일정", I.calendar)}
            </Nav.Section>
            <Nav.Section label="팀">
              {item("members", "팀원", I.users, 24)}
              {item("roles", "역할과 권한", I.shield)}
              <Nav.Item label="SSO" icon={I.lock} badge="준비 중" disabled tooltip="SSO · 준비 중" />
            </Nav.Section>
            <Nav.Section label="관리">
              {item("billing", "결제", I.card)}
              {item("alerts", "알림", I.bell, 3)}
            </Nav.Section>
            <Nav.Section label="시스템">
              {item("settings", "설정", I.settings)}
            </Nav.Section>
          </Nav.List>
          <Nav.Footer>
            <Nav.Item href="/account" current={page === "account"} tooltip="김하늘 · 내 계정" icon={<span className="nav-avatar">김</span>}
              label={<span className="grid" style={{ lineHeight: "16px" }}>김하늘<small className="text-text-hint" style={{ fontSize: 11 }}>haneul@acme.example</small></span>} />
            <Nav.RailToggle />
          </Nav.Footer>
        </Nav>
      }
    >
      <Tabs value={tab} onValueChange={setTab}>
        {header}
        <PageTransition page={`${page}/${tab}`}>
          {p.tabs
            ? ["tasks", "schedule", "files"].map((v) => <Tabs.Panel key={v} value={v}>{v === tab && <Rows items={TAB_ROWS[v] ?? p.rows} />}</Tabs.Panel>)
            : <Rows items={p.rows} />}
        </PageTransition>
      </Tabs>
    </AppShell>
  );
}
