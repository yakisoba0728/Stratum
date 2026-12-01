import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import * as Stratum from "@yakihyuk0728/stratum-ui";
import {
  AnimatedNumber, Button, CodeBlock, Combobox, ContextMenu, CopyButton, DatePicker, Field, Footer, Kbd, Menu, Meter, Reveal, SegmentedControl,
  Stat, Stepper, Tabs, ToggleGroup, TopNav, toast, type ComboboxOption, type StepperStep,
} from "@yakihyuk0728/stratum-ui";
import { INSTALL, NPM, REPO, SearchButton, START, ThemeMenu, VERSION, goToSection, section, sectionInHash } from "../lib/chrome";
import { I } from "../lib/icons";
import { CATEGORIES, PAGES } from "../lib/registry";
import { href } from "../lib/router";
import { MiniApp } from "./home-app";
import "./home.css";

// The landing page: built only from Stratum's own components, landing classes (.hero, .feature-grid, .bento, .cta-band,
// .logo-cloud, .bg-grid/.bg-glow) and tokens. Its own layout bits are in home.css (site-home- classes).

const CHANGELOG = `${REPO}/blob/master/CHANGELOG.md`;

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
// Icons only this page uses (Lucide shapes), kept here rather than in the shared lib/icons.
const H = {
  mark: svg(<><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></>),
  arrow: svg(<><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>),
  accessibility: svg(<><circle cx="16" cy="4" r="1" /><path d="m18 19 1-7-6 1" /><path d="m5 8 3-3 5.5 3-2.36 3.5" /><path d="M4.24 14.5a5 5 0 0 0 6.88 6" /><path d="M13.76 17.5a5 5 0 0 0-6.88-6" /></>),
  wind: svg(<><path d="M12.8 19.6A2 2 0 1 0 14 16H2" /><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2" /><path d="M9.8 4.4A2 2 0 1 1 11 8H2" /></>),
  file: svg(<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 13H8" /><path d="M16 17H8" /><path d="M16 13h-2" /></>),
  atom: svg(<><circle cx="12" cy="12" r="1" /><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z" /><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z" /></>),
  languages: svg(<><path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" /><path d="M7 2h1" /><path d="m22 22-5-10-5 10" /><path d="M14 18h6" /></>),
  palette: svg(<><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" /></>),
  alignLeft: svg(<><path d="M15 12H3" /><path d="M17 18H3" /><path d="M21 6H3" /></>),
  alignCenter: svg(<><path d="M17 12H7" /><path d="M19 18H5" /><path d="M21 6H3" /></>),
  alignRight: svg(<><path d="M21 12H9" /><path d="M21 18H7" /><path d="M21 6H3" /></>),
  bold: svg(<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />),
  italic: svg(<><path d="M19 4h-9" /><path d="M14 20H5" /><path d="M15 4 9 20" /></>),
  underline: svg(<><path d="M6 4v6a6 6 0 0 0 12 0V4" /><path d="M4 20h16" /></>),
  eye: svg(<><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></>),
};

/* ---------- Counting the library ---------- */

// Components: the capitalised function exports that are not a part reached through another one (Tabs.List is TabsList).
const parts = new Set<unknown>();
for (const v of Object.values(Stratum)) {
  if (typeof v === "function") for (const [k, p] of Object.entries(v)) if (/^[A-Z]/.test(k)) parts.add(p);
}
const COMPONENTS = Object.entries(Stratum).filter(([k, v]) => /^[A-Z]/.test(k) && typeof v === "function" && !parts.has(v)).length;

/** True once the element has scrolled into view (at once without IntersectionObserver). */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") return setSeen(true);
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      setSeen(true);
      io.disconnect();
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

/* ---------- Top ---------- */

/** Follows #/#<id> to that section, on load and whenever the hash changes. */
function useSectionHash() {
  useEffect(() => {
    const go = () => {
      const id = sectionInHash();
      if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
}

const sectionLink = (id: string) => ({
  href: section(id),
  onClick: (e: MouseEvent) => {
    if (location.hash !== section(id)) return;
    e.preventDefault();
    goToSection(id);
  },
});

function SiteTopNav({ onSearch }: { onSearch: () => void }) {
  return (
    <TopNav label="사이트" menuTitle="Stratum" menuFooter={<Button href={section("components")} block>컴포넌트 둘러보기</Button>}>
      <TopNav.Brand href={href("")} mark={H.mark}>Stratum</TopNav.Brand>
      <TopNav.Links>
        <TopNav.Link {...sectionLink("components")}>컴포넌트</TopNav.Link>
        <TopNav.Link {...sectionLink("start")}>시작하기</TopNav.Link>
        <TopNav.Link href={REPO} target="_blank" rel="noreferrer">GitHub</TopNav.Link>
      </TopNav.Links>
      <TopNav.Actions>
        <SearchButton onOpen={onSearch} />
        <ThemeMenu size="sm" />
      </TopNav.Actions>
    </TopNav>
  );
}

/** The install command on a pill, with a copy button. */
function Install({ className }: { className?: string }) {
  return (
    <div className={`site-home-install ${className ?? ""}`}>
      <span className="site-home-install-prompt" aria-hidden>$</span>
      <code>{INSTALL}</code>
      <CopyButton value={INSTALL} label="설치 명령 복사" size="xs" />
    </div>
  );
}

/** The mini app in a browser-like window, with a (decorative) workspace sidebar beside it on wide screens. */
function Showcase() {
  const item = (icon: ReactNode, label: string, extra?: { current?: boolean; count?: number }) => (
    <span className="site-home-rail-item" data-current={extra?.current || undefined}>
      {icon}<span className="truncate">{label}</span>
      {extra?.count !== undefined && <span className="site-home-rail-count">{extra.count}</span>}
    </span>
  );
  return (
    <div className="site-home-showcase">
      <div className="site-home-window">
        <div className="site-home-window-bar" aria-hidden>
          <span className="site-home-dots"><i /><i /><i /></span>
          <span className="site-home-url">{I.lock}<span className="truncate">acme.example/projects/website/settings</span></span>
        </div>
        <div className="site-home-window-body">
          <div className="site-home-rail" aria-hidden>
            <span className="site-home-rail-brand"><span className="site-home-rail-mark">A</span>Acme 디자인팀</span>
            {item(I.home, "홈")}
            {item(I.inbox, "받은 편지함", { count: 3 })}
            {item(I.check, "내 작업")}
            <span className="site-home-rail-label">프로젝트</span>
            {item(I.folder, "웹사이트 개편", { current: true })}
            {item(I.folder, "모바일 앱 2.0")}
            {item(I.folder, "브랜드 가이드")}
            <span className="site-home-rail-label">팀</span>
            {item(I.users, "팀원과 권한")}
            {item(I.settings, "작업 공간 설정")}
          </div>
          <MiniApp />
        </div>
      </div>
      <Satellites />
    </div>
  );
}

/** Small cards floating over the window's edges on wide screens: a saved toast, an accessibility meter, the search
 * shortcut. Built from the same components, but only decoration (hidden from assistive tech and out of the tab order). */
function Satellites() {
  return (
    <div className="site-home-satellites" aria-hidden inert>
      <div className="site-home-sat site-home-sat-toast">
        <span className="site-home-sat-check">{I.check}</span>
        <span className="grid gap-0.5">
          <span className="font-medium">변경 사항을 저장했습니다</span>
          <span className="text-xs text-text-hint">방금 · 웹사이트 개편</span>
        </span>
      </div>
      <div className="site-home-sat site-home-sat-meter">
        <Meter variant="circle" value={100} aria-label="접근성 검사" low={50} high={90} optimum={100} />
        <span className="grid gap-0.5">
          <span className="font-medium">접근성 검사</span>
          <span className="text-xs text-text-hint">axe 위반 0건 · 3개 엔진</span>
        </span>
      </div>
      <div className="site-home-sat site-home-sat-search">
        {I.search}
        <span>컴포넌트 검색</span>
        <Kbd keys="mod+K" />
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="hero container bg-grid site-home-hero" aria-labelledby="home-title">
      <div className="hero-content">
        <a className="eyebrow eyebrow-pill site-home-news" href={CHANGELOG} target="_blank" rel="noreferrer">
          {I.sparkles}<span>v{VERSION} · 새 컴포넌트 18종과 RTL</span>{H.arrow}
        </a>
        <h1 id="home-title" className="hero-title text-balance">
          CSS 파일 하나로 완성하는 <span className="site-home-ink">React 컴포넌트</span>
        </h1>
        <p className="hero-lead text-pretty">
          접근성과 모션, 다크 모드까지 갖춘 컴포넌트를 Tailwind 없이 바로 씁니다. 키보드와 스크린리더, 한국어 입력을 처음부터 생각하고
          만들었습니다.
        </p>
        <div className="hero-actions">
          <Button href={section("components")} icon={H.arrow} onClick={sectionLink("components").onClick}>컴포넌트 둘러보기</Button>
          <Button href={REPO} target="_blank" rel="noreferrer" variant="secondary" icon={I.github}>GitHub</Button>
        </div>
        <Install className="site-home-hero-install" />
      </div>
      <div className="hero-media">
        <Showcase />
        <p className="site-home-caption">
          위 화면은 그림이 아니라 실제 컴포넌트입니다. 폼을 바꿔 저장하고, 팀원 탭에서 검색·정렬·선택해 보세요.
        </p>
      </div>
    </section>
  );
}

/* ---------- Figures and the component strip ---------- */

/** Every page, in two rows drifting opposite ways. The first copy of each row is the real list; the second only closes
 * the loop (hidden, inert). Hover or focus stops it; reduced motion shows one still, wrapping list instead. */
function Marquee() {
  const half = Math.ceil(PAGES.length / 2);
  const rows = [PAGES.slice(0, half), PAGES.slice(half)];
  const list = (pages: typeof PAGES, copy: boolean) => (
    <ul className="site-home-marquee-track" aria-hidden={copy || undefined} inert={copy || undefined}>
      {pages.map((p) => <li key={p.id}><a href={href(p.id)} title={p.summary}>{p.title}</a></li>)}
    </ul>
  );
  return (
    <nav className="site-home-marquee" aria-label="컴포넌트 문서">
      {rows.map((pages, i) => (
        <div key={i} className="site-home-marquee-row" data-reverse={i === 1 || undefined}>
          {list(pages, false)}
          {list(pages, true)}
        </div>
      ))}
    </nav>
  );
}

function Figures() {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const figures = [
    { label: "컴포넌트", value: COMPONENTS, help: "하위 부품을 빼고 센 export" },
    { label: "문서 페이지", value: PAGES.length, help: "미리보기·조절 패널·코드" },
    { label: "런타임 의존성", value: 0, help: "React 19 말고는 없음" },
    { label: "CSS 파일", value: 1, help: "토큰·reset·컴포넌트·유틸리티" },
  ];
  return (
    <section className="section-sm container site-home-figures" aria-label="숫자로 본 Stratum">
      <div ref={ref} className="stat-grid site-home-stats">
        {figures.map((f) => (
          <Stat key={f.label}>
            <Stat.Label>{f.label}</Stat.Label>
            <Stat.Value><AnimatedNumber value={seen ? f.value : 0} /></Stat.Value>
            <Stat.Help>{f.help}</Stat.Help>
          </Stat>
        ))}
      </div>
      <Marquee />
    </section>
  );
}

/* ---------- Why ---------- */

const FEATURES = [
  { icon: H.accessibility, title: "접근성이 기본", text: "WAI-ARIA APG 패턴대로 역할·이름·키보드를 맞추고 포커스 이동과 복귀, 라이브 영역 알림을 넣었습니다. 강제 색상 모드와 RTL 문서도 시험합니다." },
  { icon: H.wind, title: "다듬은 모션", text: "미끄러지는 강조, 높이 따라가기, 들어올 때보다 빠른 퇴장. 동작 줄이기 설정에서는 이동 없이 페이드만 남습니다." },
  { icon: H.file, title: "Tailwind 없이", text: "토큰·reset·컴포넌트·유틸리티가 stratum.css 하나에 들어 있습니다. flex gap-2 같은 유틸리티도 빌드 단계 없이 바로 씁니다." },
  { icon: H.atom, title: "React 19 그대로", text: "ref는 prop으로, 폼은 네이티브 검사와 서버 오류까지. 이름 있는 export라 서버 컴포넌트 파일에서도 불러옵니다." },
  { icon: H.languages, title: "한국어가 먼저", text: "초성 검색, IME 조합 중 입력, 낱말 단위 줄바꿈, 한국어 기본 문구. 문구는 모두 prop으로 바꿀 수 있습니다." },
  { icon: H.palette, title: "색 하나로 테마", text: "light-dark()와 color-mix() 토큰이라 --color-accent 하나만 바꾸면 hover·포커스 고리·배경이 따라옵니다. 다크 모드는 OS를 따릅니다." },
];

/** Moves the light under the pointer on the feature card it is over (--mx, --my in the card's own box). */
function spotlight(e: PointerEvent<HTMLElement>) {
  const card = (e.target as Element).closest<HTMLElement>(".feature-card");
  if (!card || e.pointerType === "touch") return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
}

function Features() {
  return (
    <section className="section container site-home-features" aria-labelledby="home-why">
      <header className="section-header">
        <p className="eyebrow">왜 Stratum인가</p>
        <h2 id="home-why" className="section-title">겉모습보다 먼저, 쓰는 사람을 생각했습니다</h2>
        <p className="section-description">보기 좋은 컴포넌트는 많습니다. Stratum은 키보드로, 화면 읽기 프로그램으로, 한국어로 쓸 때도 똑같이 잘 동작하도록 만들었습니다.</p>
      </header>
      <Reveal stagger as="ul" className="feature-grid feature-grid-3" onPointerMove={spotlight}>
        {FEATURES.map((f) => (
          <li key={f.title} className="feature feature-card">
            <span className="icon-tile">{f.icon}</span>
            <h3 className="feature-title">{f.title}</h3>
            <p className="feature-description">{f.text}</p>
          </li>
        ))}
      </Reveal>
    </section>
  );
}

/* ---------- Bento: real components ---------- */

const MONTHS = {
  oct: { revenue: 9_840_000, users: 7_612, failure: 0.021, delta: [4.2, 8.1, 0.4] },
  nov: { revenue: 12_500_000, users: 8_204, failure: 0.013, delta: [27, 7.8, 0.8] },
} as const;

function StatCell() {
  const [month, setMonth] = useState<keyof typeof MONTHS>("nov");
  const m = MONTHS[month];
  return (
    <article className="bento-cell bento-wide" aria-labelledby="bento-stat">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h3 id="bento-stat" className="bento-cell-title">굴러가는 숫자</h3>
          <p className="bento-cell-description">Stat과 AnimatedNumber. 달을 바꾸면 자리마다 굴러가고, 화면 읽기 프로그램은 마지막 값만 읽습니다.</p>
        </div>
        <SegmentedControl size="sm" aria-label="달" value={month} onValueChange={(v) => setMonth(v as keyof typeof MONTHS)} options={[{ value: "oct", label: "10월" }, { value: "nov", label: "11월" }]} />
      </div>
      <div className="bento-cell-media">
        <div className="stat-grid">
          <Stat>
            <Stat.Label>매출</Stat.Label>
            <Stat.Value><AnimatedNumber value={m.revenue} format={{ style: "currency", currency: "KRW", notation: "compact" }} /></Stat.Value>
            <Stat.Delta trend="up">{m.delta[0]}%</Stat.Delta>
          </Stat>
          <Stat>
            <Stat.Label>활성 사용자</Stat.Label>
            <Stat.Value><AnimatedNumber value={m.users} /></Stat.Value>
            <Stat.Delta trend="up">{m.delta[1]}%</Stat.Delta>
          </Stat>
          <Stat>
            <Stat.Label>결제 실패율</Stat.Label>
            <Stat.Value><AnimatedNumber value={m.failure} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
            <Stat.Delta trend="down" tone="success">{m.delta[2]}%p</Stat.Delta>
          </Stat>
        </div>
      </div>
    </article>
  );
}

function MeterCell() {
  return (
    <article className="bento-cell" aria-labelledby="bento-meter">
      <h3 id="bento-meter" className="bento-cell-title">Meter</h3>
      <p className="bento-cell-description">범위에 따라 톤이 바뀌는 측정값.</p>
      <div className="bento-cell-media grid gap-4">
        <div className="flex items-center gap-4">
          <Meter variant="circle" value={72} aria-label="저장 공간" low={60} high={90} optimum={20} />
          <div className="grid min-w-0 gap-0.5 text-sm">
            <span className="font-medium">저장 공간</span>
            <span className="text-text-hint">7.2 GB / 10 GB</span>
          </div>
        </div>
        <Meter label="CPU" value={91} low={50} high={80} optimum={20} />
      </div>
    </article>
  );
}

function ToggleCell() {
  const [align, setAlign] = useState<string | null>("left");
  const [format, setFormat] = useState<string[]>(["bold"]);
  const style: CSSProperties = {
    textAlign: (align ?? "left") as CSSProperties["textAlign"],
    fontWeight: format.includes("bold") ? 600 : 400,
    fontStyle: format.includes("italic") ? "italic" : "normal",
    textDecorationLine: format.includes("underline") ? "underline" : "none",
  };
  return (
    <article className="bento-cell" aria-labelledby="bento-toggle">
      <h3 id="bento-toggle" className="bento-cell-title">ToggleGroup</h3>
      <p className="bento-cell-description">하나 또는 여러 개, 화살표 키로 오갑니다.</p>
      <div className="bento-cell-media grid gap-3">
        <div className="flex flex-wrap gap-2">
          <ToggleGroup type="single" size="sm" aria-label="문단 정렬" value={align} onValueChange={setAlign} deselectable={false}>
            <ToggleGroup.Item value="left" icon={H.alignLeft} label="왼쪽 정렬" />
            <ToggleGroup.Item value="center" icon={H.alignCenter} label="가운데 정렬" />
            <ToggleGroup.Item value="right" icon={H.alignRight} label="오른쪽 정렬" />
          </ToggleGroup>
          <ToggleGroup type="multiple" size="sm" aria-label="글자 모양" value={format} onValueChange={setFormat}>
            <ToggleGroup.Item value="bold" icon={H.bold} label="굵게" />
            <ToggleGroup.Item value="italic" icon={H.italic} label="기울임" />
            <ToggleGroup.Item value="underline" icon={H.underline} label="밑줄" />
          </ToggleGroup>
        </div>
        <p className="site-home-sample" style={style}>다람쥐 헌 쳇바퀴에 타고파</p>
      </div>
    </article>
  );
}

const STEPS: StepperStep[] = [
  { title: "계정 만들기", description: "이메일과 비밀번호" },
  { title: "팀 초대", description: "나중에 해도 됩니다" },
  { title: "결제 정보", description: "카드 또는 계좌" },
  { title: "확인" },
];

function StepperCell() {
  const [step, setStep] = useState(1);
  return (
    <article className="bento-cell bento-wide" aria-labelledby="bento-stepper">
      <h3 id="bento-stepper" className="bento-cell-title">Stepper</h3>
      <p className="bento-cell-description">지나온 단계는 눌러서 돌아가고, 연결선이 차례로 차오릅니다. 폰에서는 "단계 2/4" 막대로 바뀝니다.</p>
      <div className="bento-cell-media grid gap-4">
        <Stepper label="가입 단계" steps={STEPS} value={step} onValueChange={setStep} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="secondary" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>이전</Button>
          <Button size="sm" onClick={() => setStep((s) => (s >= STEPS.length ? 0 : s + 1))}>
            {step >= STEPS.length ? "처음으로" : step === STEPS.length - 1 ? "완료" : "다음"}
          </Button>
        </div>
      </div>
    </article>
  );
}

const PEOPLE: ComboboxOption[] = [
  ["김하늘", "디자인"], ["최유나", "디자인"], ["이도윤", "개발"], ["박서준", "개발"], ["한지우", "개발"], ["정민재", "마케팅"], ["오세린", "마케팅"],
].map(([name, team]) => ({ value: name!, label: name!, group: team }));

function ComboboxCell() {
  return (
    <article className="bento-cell" aria-labelledby="bento-combobox">
      <h3 id="bento-combobox" className="bento-cell-title">Combobox</h3>
      <p className="bento-cell-description">여러 명 고르기, 팀별 묶음, 초성 검색("ㄱㅎ").</p>
      <div className="bento-cell-media">
        <Field label="회의 참석자">
          <Combobox multiple options={PEOPLE} defaultValue={["김하늘", "이도윤", "정민재"]} placeholder="이름 검색" />
        </Field>
      </div>
    </article>
  );
}

function MenuCell() {
  const [sidebar, setSidebar] = useState(true);
  const [preview, setPreview] = useState(false);
  return (
    <article className="bento-cell" aria-labelledby="bento-menu">
      <h3 id="bento-menu" className="bento-cell-title">Menu · ContextMenu</h3>
      <p className="bento-cell-description">체크 항목과 하위 메뉴, 미끄러지는 강조. 아래 칸은 오른쪽 클릭으로 엽니다.</p>
      <div className="bento-cell-media grid gap-3">
        <Menu trigger={<Button variant="secondary" icon={H.eye}>보기 설정</Button>}>
          <Menu.Label>패널</Menu.Label>
          <Menu.CheckboxItem checked={sidebar} onCheckedChange={setSidebar}>사이드바</Menu.CheckboxItem>
          <Menu.CheckboxItem checked={preview} onCheckedChange={setPreview}>미리 보기</Menu.CheckboxItem>
          <Menu.Separator />
          <Menu.Sub>
            <Menu.SubTrigger icon={I.share}>공유</Menu.SubTrigger>
            <Menu.SubContent>
              <Menu.Item icon={I.link} onSelect={() => toast("링크를 복사했습니다", { tone: "success" })}>링크 복사</Menu.Item>
              <Menu.Item icon={I.mail} onSelect={() => toast("메일 초안을 열었습니다")}>메일로 보내기</Menu.Item>
              <Menu.Item icon={I.download} onSelect={() => toast("PDF로 내보냈습니다", { tone: "success" })}>PDF로 내보내기</Menu.Item>
            </Menu.SubContent>
          </Menu.Sub>
          <Menu.Separator />
          <Menu.Item tone="danger" icon={I.trash} onSelect={() => toast("데모라서 지우지 않았습니다", { tone: "warning" })}>삭제</Menu.Item>
        </Menu>
        <ContextMenu
          label="파일 메뉴"
          trigger={
            <div tabIndex={0} className="site-home-context">
              {I.pointer}
              <span>오른쪽 클릭 또는 길게 누르기</span>
              <span className="text-xs text-text-hint">키보드: Shift+F10</span>
            </div>
          }
        >
          <ContextMenu.Label>시안_v3.fig</ContextMenu.Label>
          <ContextMenu.Item icon={I.edit} shortcut="F2" onSelect={() => toast("이름 바꾸기를 시작합니다")}>이름 바꾸기</ContextMenu.Item>
          <ContextMenu.Item icon={I.copy} onSelect={() => toast("복제했습니다", { tone: "success" })}>복제</ContextMenu.Item>
          <ContextMenu.Item icon={I.download} onSelect={() => toast("내려받는 중입니다")}>내려받기</ContextMenu.Item>
        </ContextMenu>
      </div>
    </article>
  );
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function ToastCell() {
  return (
    <article className="bento-cell" aria-labelledby="bento-toast">
      <h3 id="bento-toast" className="bento-cell-title">Toast</h3>
      <p className="bento-cell-description">쌓이고, 올리면 펼쳐지고, 실행 취소까지.</p>
      <div className="bento-cell-media grid gap-2">
        <Button size="sm" variant="secondary" block icon={I.check} onClick={() => toast("변경 사항을 저장했습니다", { tone: "success" })}>저장 알림</Button>
        <Button size="sm" variant="secondary" block icon={I.archive} onClick={() => toast("파일 3개를 보관했습니다", { action: { label: "실행 취소", onClick: () => toast("보관을 취소했습니다") } })}>실행 취소 알림</Button>
        <Button
          size="sm"
          variant="secondary"
          block
          icon={I.upload}
          onClick={() => void toast.promise(wait(1600), { loading: "업로드하는 중…", success: "업로드했습니다", error: "올리지 못했습니다" })}
        >
          진행 알림
        </Button>
      </div>
    </article>
  );
}

function DateCell() {
  return (
    <article className="bento-cell" aria-labelledby="bento-date">
      <h3 id="bento-date" className="bento-cell-title">DatePicker</h3>
      <p className="bento-cell-description">ARIA 날짜 격자와 직접 입력. 폰에서는 아래 시트로 열립니다.</p>
      <div className="bento-cell-media">
        <Field label="마감일">
          <DatePicker defaultValue="2026-12-20" min="2026-01-01" />
        </Field>
      </div>
    </article>
  );
}

const SAVE_SNIPPET = `export function SaveButton({ onSave }: Props) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await onSave();
    setBusy(false);
    toast("저장했습니다", { tone: "success" });
  };
  return <Button loading={busy} onClick={save}>저장</Button>;
}`;

function CodeCell() {
  return (
    <article className="bento-cell bento-wide" aria-labelledby="bento-code">
      <h3 id="bento-code" className="bento-cell-title">CodeBlock · CopyButton</h3>
      <p className="bento-cell-description">의존성 없는 색칠, 줄 번호, 복사 버튼. 이 사이트의 코드 상자도 모두 이것입니다.</p>
      <div className="bento-cell-media">
        <CodeBlock code={SAVE_SNIPPET} language="tsx" title="SaveButton.tsx" lineNumbers />
      </div>
    </article>
  );
}

function Bento() {
  return (
    <section className="section site-home-band" aria-labelledby="home-live">
      <div className="container">
        <header className="section-header">
          <p className="eyebrow">직접 만져 보세요</p>
          <h2 id="home-live" className="section-title">그림이 아니라 진짜 컴포넌트</h2>
          <p className="section-description">아래 칸은 모두 실제로 동작합니다. 누르고, 고르고, 키보드로 옮겨 다녀 보세요.</p>
        </header>
        <Reveal stagger className="bento">
          <StatCell />
          <MeterCell />
          <ToggleCell />
          <StepperCell />
          <DateCell />
          <ToastCell />
          <CodeCell />
          <ComboboxCell />
          <MenuCell />
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Getting started ---------- */

const USAGE = `import { Button, Toaster, toast } from "@yakihyuk0728/stratum-ui";
import "@yakihyuk0728/stratum-ui/stratum.css";

export function App() {
  return (
    <>
      <Button onClick={() => toast("안녕하세요", { tone: "success" })}>
        눌러 보세요
      </Button>
      <Toaster />
    </>
  );
}`;

const STEPS_START = [
  { title: "설치", text: "React 19와 함께 npm으로 설치합니다." },
  { title: "CSS 한 줄", text: "stratum.css를 한 번 불러옵니다. 토큰·reset·유틸리티가 함께 옵니다." },
  { title: "쓰기", text: "컴포넌트를 불러와 씁니다. 테마는 OS를 따릅니다." },
];

function Start() {
  const [tab, setTab] = useState("usage");
  return (
    <section id="start" className="section container site-home-start" aria-labelledby="home-start">
      <div className="site-home-start-grid">
        <div className="grid content-start gap-8">
          <header className="section-header section-header-start m-0">
            <p className="eyebrow">시작하기</p>
            <h2 id="home-start" className="section-title">세 단계면 충분합니다</h2>
            <p className="section-description">앱 쪽 빌드 설정은 필요 없습니다. 설치하고, CSS를 불러오고, 쓰면 됩니다.</p>
          </header>
          <ol className="site-home-steps">
            {STEPS_START.map((s, i) => (
              <li key={s.title}>
                <button type="button" className="site-home-step" aria-pressed={tab === ["install", "css", "usage"][i]} onClick={() => setTab(["install", "css", "usage"][i]!)}>
                  <span className="site-home-step-num" aria-hidden>{i + 1}</span>
                  <span className="grid gap-0.5 text-start">
                    <span className="font-semibold">{s.title}</span>
                    <span className="text-sm text-text-hint">{s.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="site-home-code">
          <Tabs value={tab} onValueChange={setTab}>
            <Tabs.List aria-label="시작하기 코드" className="px-2">
              <Tabs.Tab value="install">설치</Tabs.Tab>
              <Tabs.Tab value="css">CSS</Tabs.Tab>
              <Tabs.Tab value="usage">사용</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panels className="p-4">
              <Tabs.Panel value="install">
                <CodeBlock code={`${INSTALL} react react-dom`} language="sh" title="터미널" />
              </Tabs.Panel>
              <Tabs.Panel value="css">
                <CodeBlock code={`/* app.css: 토큰 + reset + 컴포넌트 + 유틸리티 */\n@import "@yakihyuk0728/stratum-ui/stratum.css";\n\n/* 강조색 하나로 테마 바꾸기 (라이트, 다크) */\n:root { --color-accent: light-dark(#6a45c2, #b9a2f0); }`} language="css" title="app.css" />
              </Tabs.Panel>
              <Tabs.Panel value="usage">
                <CodeBlock code={USAGE} language="tsx" title="App.tsx" lineNumbers />
              </Tabs.Panel>
            </Tabs.Panels>
          </Tabs>
        </div>
      </div>
    </section>
  );
}

/* ---------- Principles ---------- */

const PRINCIPLES = [
  { title: "접근성 먼저", text: "키보드로 할 수 없는 일은 마우스로도 하지 않습니다. 모든 동작에 역할과 이름, 키가 있습니다." },
  { title: "뜻이 있는 모션", text: "모션은 무엇이 어디로 갔는지 알려 줄 때만 씁니다. 줄이기를 켜면 이동 없이 바로 바뀝니다." },
  { title: "플랫폼 위에", text: "네이티브가 할 수 있으면 네이티브로. <dialog>, popover, <input>이 먼저이고 스크립트는 그다음입니다." },
];

function Principles() {
  return (
    <section className="section container" aria-labelledby="home-principles">
      <header className="section-header">
        <p className="eyebrow">만드는 원칙</p>
        <h2 id="home-principles" className="section-title">작은 약속 세 가지</h2>
      </header>
      <Reveal stagger as="ol" className="site-home-principles">
        {PRINCIPLES.map((p, i) => (
          <li key={p.title} className="site-home-principle">
            <span className="site-home-principle-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
            <h3 className="site-home-principle-title">{p.title}</h3>
            <p className="site-home-principle-text">{p.text}</p>
          </li>
        ))}
      </Reveal>
    </section>
  );
}

/* ---------- Catalog ---------- */

function Catalog() {
  return (
    <section id="components" className="section site-home-band" aria-labelledby="home-components">
      <div className="container">
        <header className="section-header">
          <p className="eyebrow">컴포넌트</p>
          <h2 id="home-components" className="section-title">무엇이 들어 있나</h2>
          <p className="section-description">페이지 {PAGES.length}개. 각 페이지에 조절 패널, 바로 복사하는 코드, 실제 쓰임 예시, props 요약이 있습니다.</p>
        </header>
        <Reveal stagger className="site-home-catalog">
          {CATEGORIES.map((cat) => {
            const pages = PAGES.filter((p) => p.category === cat);
            return (
              <nav key={cat} aria-label={cat} className="site-home-category">
                <h3 className="site-home-category-title">{cat}<span className="site-home-category-count">{pages.length}</span></h3>
                <ul>
                  {pages.map((p) => <li key={p.id}><a href={href(p.id)} title={p.summary}>{p.title}</a></li>)}
                </ul>
              </nav>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Closing ---------- */

function Cta() {
  return (
    <section className="section container" aria-labelledby="home-cta">
      <Reveal className="cta-band cta-band-accent bg-grid site-home-cta">
        <div className="cta-band-content">
          <h2 id="home-cta" className="cta-band-title">오늘 만드는 화면부터 써 보세요</h2>
          <p className="cta-band-description">설치 한 번, CSS 한 줄. 코드는 Apache-2.0이고 이 사이트도 Stratum만으로 만들었습니다.</p>
        </div>
        <div className="cta-band-actions">
          <Button href={href(PAGES[0]!.id)} icon={H.arrow}>첫 컴포넌트 보기</Button>
          <Button href={REPO} target="_blank" rel="noreferrer" variant="secondary" icon={I.github}>GitHub</Button>
        </div>
      </Reveal>
    </section>
  );
}

function SiteFooter() {
  const ext = { target: "_blank", rel: "noreferrer" };
  return (
    <Footer>
      <Footer.Columns>
        <div className="footer-brand">
          <span className="site-home-footer-brand"><span className="topnav-mark">{H.mark}</span>Stratum</span>
          <p>React 19와 CSS 파일 하나로 쓰는 범용 컴포넌트 라이브러리. 접근성과 모션, 한국어를 먼저 생각합니다.</p>
          <Install />
        </div>
        <Footer.Column title="시작하기" links={[
          { label: "설치와 사용", href: START },
          { label: "컴포넌트 목록", href: section("components") },
          { label: "모션 도구", href: href("motion") },
        ]} />
        <Footer.Column title="인기 컴포넌트" links={["button", "dialog", "combobox", "datatable", "commandpalette"].map((id) => ({ label: PAGES.find((p) => p.id === id)?.title ?? id, href: href(id) }))} />
        <Footer.Column title="자료" links={[
          { label: "GitHub", href: REPO, props: ext },
          { label: "npm", href: NPM, props: ext },
          { label: "변경 기록", href: CHANGELOG, props: ext },
          { label: "라이선스", href: `${REPO}/blob/master/LICENSE`, props: ext },
        ]} />
      </Footer.Columns>
      <Footer.Bottom>
        <p>© 2026 Stratum · Apache-2.0</p>
        <p>이 사이트는 Stratum 컴포넌트와 클래스만으로 만들었습니다.</p>
      </Footer.Bottom>
    </Footer>
  );
}

export default function Home({ onSearch }: { onSearch: () => void }) {
  useSectionHash();
  return (
    <div className="site-home">
      <SiteTopNav onSearch={onSearch} />
      <main>
        <Hero />
        <Figures />
        <Features />
        <Bento />
        <Start />
        <Principles />
        <Catalog />
        <Cta />
      </main>
      <SiteFooter />
    </div>
  );
}
