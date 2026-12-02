import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import {
  AnimatedNumber, Button, Calendar, CodeBlock, Combobox, ContextMenu, CopyButton, Field, Footer, Kbd, Menu, Meter, SegmentedControl,
  Stat, Stepper, Switch, Tabs, ToggleGroup, TopNav, toast, type ComboboxOption, type StepperStep,
} from "@yakihyuk0728/stratum-ui";
import { INSTALL, LangMenu, NPM, REPO, SearchButton, START, ThemeMenu, VERSION, goToSection, section, sectionInHash } from "../lib/chrome";
import { I } from "../lib/icons";
import { CATEGORIES, PAGES } from "../lib/registry";
import { href } from "../lib/router";
import { MiniApp } from "./home-app";
import "./home.css";

// The landing page: Stratum's own components on a plain, typographic page. No decoration that isn't the library
// working: the window is the real mini app, the grid below it real components, the accent swatches change the page.
// Its own layout is in home.css (site-home- classes).

const CHANGELOG = `${REPO}/blob/master/CHANGELOG.md`;

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
// Icons only this page uses (Lucide shapes), kept here rather than in the shared lib/icons.
const H = {
  mark: svg(<><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></>),
  alignLeft: svg(<><path d="M15 12H3" /><path d="M17 18H3" /><path d="M21 6H3" /></>),
  alignCenter: svg(<><path d="M17 12H7" /><path d="M19 18H5" /><path d="M21 6H3" /></>),
  alignRight: svg(<><path d="M21 12H9" /><path d="M21 18H7" /><path d="M21 6H3" /></>),
  bold: svg(<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />),
  italic: svg(<><path d="M19 4h-9" /><path d="M14 20H5" /><path d="M15 4 9 20" /></>),
  underline: svg(<><path d="M6 4v6a6 6 0 0 0 12 0V4" /><path d="M4 20h16" /></>),
  eye: svg(<><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></>),
};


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
        <LangMenu size="sm" />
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
    </div>
  );
}

/** The title, a lead and the way in; below, the mini app's window standing on the band the next section continues. */
function Hero() {
  return (
    <section className="container site-home-hero" aria-labelledby="home-title">
      <div className="site-home-intro">
        <div className="site-home-intro-main">
          <h1 id="home-title" className="site-home-title">CSS 파일 하나로 쓰는<br />React 컴포넌트</h1>
          <Install />
        </div>
        <div className="site-home-intro-side">
          <p className="site-home-lead">
            토큰, 컴포넌트, 유틸리티 클래스가 한 파일에 들어 있습니다. 키보드와 화면 읽기 프로그램, 한글 입력, 동작 줄이기까지
            처음부터 챙겼습니다.
          </p>
          <div className="site-home-actions">
            <Button href={section("components")} onClick={sectionLink("components").onClick}>컴포넌트 보기</Button>
            <Button href={REPO} target="_blank" rel="noreferrer" variant="secondary" icon={I.github}>GitHub</Button>
            <a className="site-home-release" href={CHANGELOG} target="_blank" rel="noreferrer">v{VERSION} 변경 기록</a>
          </div>
        </div>
      </div>
      <figure className="site-home-figure">
        <Showcase />
        <figcaption className="site-home-caption">눌러 보세요. 팀원 탭도 있습니다.</figcaption>
      </figure>
    </section>
  );
}

/* ---------- How it is made ---------- */

/** Accent colours to try on this page (light, dark). The first is the default: no override. */
const ACCENTS = [
  { name: "청회색(기본)", value: "" },
  { name: "보라", value: "light-dark(#6a45c2, #b9a2f0)" },
  { name: "초록", value: "light-dark(#2d7a4e, #7fcf9f)" },
  { name: "주황", value: "light-dark(#b0521c, #f0a36b)" },
  { name: "분홍", value: "light-dark(#b23a6e, #f19ac0)" },
];

function AccentSwatches() {
  const [accent, setAccent] = useState("");
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".site-home");
    if (!page) return;
    if (accent) page.style.setProperty("--color-accent", accent);
    else page.style.removeProperty("--color-accent");
  }, [accent]);
  return (
    <div className="site-home-swatches" role="radiogroup" aria-label="이 페이지의 강조색">
      {ACCENTS.map((a) => (
        <button
          key={a.name}
          type="button"
          role="radio"
          aria-checked={accent === a.value}
          aria-label={a.name}
          title={a.name}
          className="site-home-swatch"
          style={a.value ? ({ "--swatch": a.value } as CSSProperties) : undefined}
          onClick={() => setAccent(a.value)}
        />
      ))}
    </div>
  );
}

/** "동작 줄이기" for this page only: the same switch the OS setting flips (`<html data-motion="reduce">`). */
function MotionSwitch() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    if (!reduce) return;
    root.dataset.motion = "reduce";
    return () => { delete root.dataset.motion; };
  }, [reduce]);
  return <Switch size="sm" checked={reduce} onCheckedChange={setReduce} label="이 페이지에서 동작 줄이기" />;
}

const FEATURES: { title: string; text: string; proof: ReactNode }[] = [
  { title: "키보드", text: "마우스 없이 다 됩니다. 포커스는 열린 곳에 갇히고, 닫으면 제자리로 돌아옵니다.", proof: <span className="site-home-keys"><Kbd>↑</Kbd><Kbd>↓</Kbd><Kbd>Home</Kbd><Kbd>End</Kbd><Kbd>Esc</Kbd></span> },
  { title: "한글", text: "초성으로 찾고, 조합 중에 누른 Enter는 무시합니다. 한글 자판에서도 단축키가 먹습니다.", proof: <span className="site-home-ime"><code>ㄱㅎ</code><span aria-hidden>→</span><span>김하늘</span></span> },
  { title: "CSS 한 파일", text: "빌드 설정도 Tailwind도 필요 없습니다. 직접 쓴 CSS가 언제나 이깁니다.", proof: <code className="site-home-proof-code">@import "@yakihyuk0728/stratum-ui/stratum.css";</code> },
  { title: "테마", text: "--color-accent 하나로 바뀝니다. 라이트와 다크를 함께 줍니다. 눌러 보세요.", proof: <AccentSwatches /> },
  { title: "모션", text: "짧고 조용하게 움직입니다. 동작 줄이기를 켜면 이동은 빠지고 페이드만 남습니다.", proof: <MotionSwitch /> },
  { title: "React 19", text: "ref는 그냥 prop이고, 서버 컴포넌트에서 import해도 됩니다.", proof: <code className="site-home-proof-code">{"<Input ref={ref} />"}</code> },
];

function Features() {
  return (
    <section className="site-home-section site-home-band site-home-band-under" aria-labelledby="home-how">
      <div className="container">
        <header className="site-home-head">
          <h2 id="home-how">신경 쓴 것</h2>
          <p>잘 보이지 않는 곳에서 차이가 납니다.</p>
        </header>
        <ul className="site-home-features">
          {FEATURES.map((f, i) => (
            <li key={f.title} className="site-home-feature">
              <span className="site-home-feature-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
              <div className="site-home-proof">{f.proof}</div>
            </li>
          ))}
        </ul>
      </div>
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
          <h3 id="bento-stat" className="bento-cell-title">Stat · AnimatedNumber</h3>
          <p className="bento-cell-description">달을 바꿔 보세요.</p>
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
      <p className="bento-cell-description">값에 따라 색이 바뀝니다.</p>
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
      <p className="bento-cell-description">화살표 키로도 됩니다.</p>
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
      <p className="bento-cell-description">지난 단계는 눌러서 돌아갑니다.</p>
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
      <p className="bento-cell-description">"ㄱㅎ"로 찾아보세요.</p>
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
      <p className="bento-cell-description">아래 칸은 오른쪽 클릭.</p>
      <div className="bento-cell-media site-home-fill">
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
      <p className="bento-cell-description">여러 번 누르고 마우스를 올려 보세요.</p>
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
      <h3 id="bento-date" className="bento-cell-title">Calendar</h3>
      <p className="bento-cell-description">DatePicker 안의 그 달력. 방향키로 옮기고 Enter로 고릅니다.</p>
      <div className="bento-cell-media">
        <Calendar aria-label="마감일" defaultValue="2026-12-20" min="2026-01-01" className="site-home-calendar" />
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
      <p className="bento-cell-description">이 사이트의 코드 상자도 이겁니다.</p>
      <div className="bento-cell-media">
        <CodeBlock code={SAVE_SNIPPET} language="tsx" title="SaveButton.tsx" lineNumbers />
      </div>
    </article>
  );
}

function Bento() {
  return (
    <section className="site-home-section" aria-labelledby="home-live">
      <div className="container">
        <header className="site-home-head">
          <h2 id="home-live">직접 써 보기</h2>
          <p>아래는 모두 진짜 컴포넌트입니다. 눌러 보고, 키보드로도 다뤄 보세요.</p>
        </header>
        <div className="bento site-home-specimen">
          <StatCell />
          <MeterCell />
          <ToggleCell />
          <StepperCell />
          <ComboboxCell />
          <ToastCell />
          <CodeCell />
          <DateCell />
          <MenuCell />
        </div>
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
  { title: "설치", text: "npm으로." },
  { title: "CSS", text: "앱에서 한 번만." },
  { title: "쓰기", text: "import해서 씁니다." },
];
function Start() {
  const [tab, setTab] = useState("usage");
  return (
    <section id="start" className="site-home-section site-home-band site-home-start" aria-labelledby="home-start">
      <div className="container site-home-start-grid">
        <div className="grid content-start gap-8">
          <header className="site-home-head">
            <h2 id="home-start">시작하기</h2>
            <p>세 단계면 됩니다.</p>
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

/* ---------- Index ---------- */

function Index() {
  return (
    <section id="components" className="site-home-section" aria-labelledby="home-components">
      <div className="container">
        <header className="site-home-head">
          <h2 id="home-components">전체 목록</h2>
          <p>컴포넌트 {PAGES.length}개를 쓰임새별로 모았습니다.</p>
        </header>
        <div className="site-home-index">
          {CATEGORIES.map((cat) => {
            const pages = PAGES.filter((p) => p.category === cat);
            return (
              <nav key={cat} aria-label={cat} className="site-home-index-group">
                <h3>{cat}<span>{pages.length}</span></h3>
                <ul>
                  {pages.map((p) => <li key={p.id}><a href={href(p.id)} title={p.summary}>{p.title}</a></li>)}
                </ul>
              </nav>
            );
          })}
        </div>
      </div>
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
          <p>React 19 컴포넌트. Apache-2.0.</p>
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
        <p>© 2026 Stratum</p>
        <p>이 사이트도 Stratum으로 만들었습니다.</p>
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
        <Features />
        <Bento />
        <Start />
        <Index />
      </main>
      <SiteFooter />
    </div>
  );
}
