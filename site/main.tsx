import { LANG } from "./lib/i18n";
import { lazy, StrictMode, Suspense, useEffect, useMemo, useState, type ComponentType, type LazyExoticComponent } from "react";
import { createRoot } from "react-dom/client";
import {
  AppShell, Breadcrumb, Button, CommandPalette, EmptyState, IconButton, LocaleProvider, Nav, PageHeader, PageTransition, Skeleton, Toaster,
  type CommandItem,
} from "@yakihyuk0728/stratum-ui";
import "@yakihyuk0728/stratum-ui/stratum.css";
import "./site.css";
import { LangMenu, REPO, START, SearchButton, THEMES, ThemeMenu, VERSION, goToStart } from "./lib/chrome";
import { I } from "./lib/icons";
import { CATEGORIES, PAGES, byId } from "./lib/registry";
import { PageToc } from "./lib/toc";
import { href, navigate, setTheme, useRoute } from "./lib/router";
import Home from "./pages/home";

// Two frames: the home page is a full-width landing page under a TopNav (pages/home.tsx); every component page sits in
// an AppShell with the component list in the sidebar.

// One lazy component per page, made once: only the open page's code loads.
const views = new Map<string, LazyExoticComponent<ComponentType>>(PAGES.map((p) => [p.id, lazy(p.load)]));

function SiteNav({ route }: { route: string }) {
  return (
    <Nav aria-label="컴포넌트">
      <Nav.Brand href={href("")} mark={I.mark}>Stratum</Nav.Brand>
      <Nav.List>
        <Nav.Item href={href("")} label="홈" icon={I.home} current={route === ""} />
        <Nav.Item href={START} label="시작하기" icon={I.zap} />
        {CATEGORIES.map((cat) => (
          <Nav.Section key={cat} label={cat}>
            {PAGES.filter((p) => p.category === cat).map((p) => (
              <Nav.Item key={p.id} href={href(p.id)} label={p.title} current={route === p.id} />
            ))}
          </Nav.Section>
        ))}
      </Nav.List>
      <Nav.Footer>
        <Nav.Item href={REPO} target="_blank" rel="noreferrer" icon={I.github} label="GitHub" badge={`v${VERSION}`} />
      </Nav.Footer>
    </Nav>
  );
}

function NotFound({ route }: { route: string }) {
  return (
    <EmptyState
      icon={I.search}
      title="없는 페이지입니다"
      description={`"${route}"라는 컴포넌트 페이지가 없습니다. 검색으로 찾아보세요.`}
      actions={<Button variant="secondary" onClick={() => navigate("")}>홈으로 가기</Button>}
    />
  );
}

function Loading() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="페이지를 불러오는 중">
      <Skeleton variant="rect" className="w-full" style={{ height: 240 }} />
      <Skeleton className="max-w-md" />
      <Skeleton className="max-w-sm" />
    </div>
  );
}

/** A component page in the docs frame: sidebar, header (breadcrumb, title, summary, exports) and the page. */
function Docs({ route, onSearch }: { route: string; onSearch: () => void }) {
  const page = byId.get(route);
  const View = page ? views.get(page.id)! : null;
  return (
    <div className="site-docs">
      <AppShell
        sidebar={<SiteNav route={route} />}
        shortcut={false}
        barActions={<><IconButton label="컴포넌트 검색" icon={I.search} onClick={onSearch} /><LangMenu /><ThemeMenu /></>}
      >
        <PageHeader
          title={page?.title ?? "없는 페이지"}
          description={page && (
            <>
              {page.summary}
              <span className="site-exports">
                <span className="site-exports-label">export</span>
                {page.exports.map((e) => <code key={e} className="site-chip">{e}</code>)}
              </span>
            </>
          )}
          breadcrumb={page && (
            <Breadcrumb>
              <Breadcrumb.Item href={href("")}>홈</Breadcrumb.Item>
              <Breadcrumb.Item>{page.category}</Breadcrumb.Item>
              <Breadcrumb.Item current>{page.title}</Breadcrumb.Item>
            </Breadcrumb>
          )}
          // At ≤900px the shell's top bar carries search and theme instead.
          actions={<span className="site-header-tools flex items-center gap-2"><SearchButton onOpen={onSearch} /><LangMenu /><ThemeMenu /></span>}
        />
        {/* The page column and, on wide screens, its table of contents beside it. */}
        <div className="site-doc">
          <PageTransition page={route} className="site-content">
            <Suspense fallback={<Loading />}>
              {View ? <View key={route} /> : <NotFound route={route} />}
            </Suspense>
          </PageTransition>
          <PageToc route={route} />
        </div>
      </AppShell>
    </div>
  );
}

function App() {
  const route = useRoute();
  const [palette, setPalette] = useState(false);
  const page = byId.get(route);

  useEffect(() => {
    document.title = page ? `${page.title} · Stratum` : route ? "없는 페이지 · Stratum" : "Stratum";
  }, [page, route]);

  // The landing page scrolls the document; a docs page scrolls inside its shell. Coming home starts at the top.
  useEffect(() => {
    if (!route && !location.hash.includes("#", 1)) window.scrollTo(0, 0);
  }, [route]);

  const commands = useMemo<CommandItem[]>(() => [
    { id: "home", label: "홈", group: "시작", icon: I.home, keywords: ["소개", "intro", "랜딩"], onSelect: () => navigate("") },
    { id: "start", label: "시작하기: 설치와 첫 컴포넌트", group: "시작", icon: I.zap, keywords: ["설치", "install", "npm"], onSelect: goToStart },
    ...PAGES.map((p) => ({
      id: p.id, label: p.title, group: p.category, description: p.exports.join(", "),
      keywords: [...p.exports, ...(p.keywords ?? [])], onSelect: () => navigate(p.id),
    })),
    ...THEMES.map((t) => ({ id: `theme-${t.value}`, label: `테마: ${t.label}`, group: "설정", icon: t.icon, keywords: ["theme", "다크 모드"], onSelect: () => setTheme(t.value) })),
  ], []);

  const openSearch = () => setPalette(true);
  return (
    <>
      {route ? <Docs route={route} onSearch={openSearch} /> : <Home onSearch={openSearch} />}
      <CommandPalette items={commands} open={palette} onOpenChange={setPalette} placeholder="컴포넌트나 명령 검색" />
      <Toaster />
    </>
  );
}

// The components' own text (labels, empty states, announcements) and formatting in the site's language.
createRoot(document.getElementById("root")!).render(<StrictMode><LocaleProvider locale={LANG === "en" ? "en-US" : "ko-KR"}><App /></LocaleProvider></StrictMode>);
