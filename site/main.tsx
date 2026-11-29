import { lazy, StrictMode, Suspense, useEffect, useMemo, useState, type ComponentType, type LazyExoticComponent } from "react";
import { createRoot } from "react-dom/client";
import {
  AppShell, Breadcrumb, Button, CommandPalette, EmptyState, IconButton, Kbd, Menu, Nav, PageHeader, PageTransition, Skeleton, Toaster,
  type CommandItem,
} from "@yakihyuk0728/stratum-ui";
import "@yakihyuk0728/stratum-ui/stratum.css";
import "./site.css";
import { I } from "./lib/icons";
import { CATEGORIES, PAGES, byId } from "./lib/registry";
import { href, navigate, setTheme, useRoute, useTheme, type Theme } from "./lib/router";
import Home from "./pages/home";

const VERSION = "0.3.0";
const REPO = "https://github.com/yakisoba0728/Stratum";

// One lazy component per page, made once: only the open page's code loads.
const views = new Map<string, LazyExoticComponent<ComponentType>>(PAGES.map((p) => [p.id, lazy(p.load)]));

const THEMES: { value: Theme; label: string; icon: typeof I.sun }[] = [
  { value: "light", label: "라이트", icon: I.sun },
  { value: "dark", label: "다크", icon: I.moon },
  { value: "system", label: "시스템 설정", icon: I.monitor },
];

function ThemeMenu() {
  const theme = useTheme();
  const current = THEMES.find((t) => t.value === theme)!;
  return (
    <Menu align="end" trigger={<IconButton label={`테마: ${current.label}`} icon={current.icon} />}>
      <Menu.Label>테마</Menu.Label>
      <Menu.RadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
        {THEMES.map((t) => <Menu.RadioItem key={t.value} value={t.value} icon={t.icon}>{t.label}</Menu.RadioItem>)}
      </Menu.RadioGroup>
    </Menu>
  );
}

function SiteNav({ route }: { route: string }) {
  return (
    <Nav aria-label="컴포넌트">
      <Nav.Brand href={href("")} mark="S">Stratum</Nav.Brand>
      <Nav.List>
        <Nav.Item href={href("")} label="소개" icon={I.home} current={route === ""} />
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
      actions={<Button variant="secondary" onClick={() => navigate("")}>소개로 가기</Button>}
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

function App() {
  const route = useRoute();
  const [palette, setPalette] = useState(false);
  const page = byId.get(route);
  const View = page ? views.get(page.id)! : null;

  useEffect(() => {
    document.title = page ? `${page.title} · Stratum` : route ? "없는 페이지 · Stratum" : "Stratum 컴포넌트 탐색기";
  }, [page, route]);

  const commands = useMemo<CommandItem[]>(() => [
    { id: "home", label: "소개", group: "시작", icon: I.home, keywords: ["홈", "설치", "intro"], onSelect: () => navigate("") },
    ...PAGES.map((p) => ({
      id: p.id, label: p.title, group: p.category, description: p.exports.join(", "),
      keywords: [...p.exports, ...(p.keywords ?? [])], onSelect: () => navigate(p.id),
    })),
    ...THEMES.map((t) => ({ id: `theme-${t.value}`, label: `테마: ${t.label}`, group: "설정", icon: t.icon, keywords: ["theme", "다크 모드"], onSelect: () => setTheme(t.value) })),
  ], []);

  const search = (
    <Button variant="secondary" size="sm" icon={I.search} onClick={() => setPalette(true)} aria-keyshortcuts="Meta+K Control+K" className="site-search">
      <span>컴포넌트 검색</span>
      <Kbd keys="Mod+K" className="max-sm:hidden" />
    </Button>
  );

  return (
    <>
      <AppShell
        sidebar={<SiteNav route={route} />}
        shortcut={false}
        barActions={<><IconButton label="컴포넌트 검색" icon={I.search} onClick={() => setPalette(true)} /><ThemeMenu /></>}
      >
        <PageHeader
          title={page?.title ?? (route ? "없는 페이지" : "Stratum")}
          description={page?.summary ?? (route ? undefined : "React 19와 CSS 파일 하나로 쓰는 범용 컴포넌트 라이브러리")}
          breadcrumb={page && (
            <Breadcrumb>
              <Breadcrumb.Item href={href("")}>컴포넌트</Breadcrumb.Item>
              <Breadcrumb.Item>{page.category}</Breadcrumb.Item>
              <Breadcrumb.Item current>{page.title}</Breadcrumb.Item>
            </Breadcrumb>
          )}
          // At ≤900px the shell's top bar carries search and theme instead.
          actions={<span className="site-header-tools flex items-center gap-2">{search}<ThemeMenu /></span>}
        />
        <PageTransition page={route} className="site-content">
          {page && (
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-text-hint">
              <span>export</span>
              {page.exports.map((e) => <code key={e} className="site-chip">{e}</code>)}
            </p>
          )}
          <Suspense fallback={<Loading />}>
            {View ? <View key={route} /> : route ? <NotFound route={route} /> : <Home />}
          </Suspense>
        </PageTransition>
      </AppShell>
      <CommandPalette items={commands} open={palette} onOpenChange={setPalette} placeholder="컴포넌트나 명령 검색" />
      <Toaster />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
