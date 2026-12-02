import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import {
  AnimatedNumber, Button, Calendar, CodeBlock, Combobox, ContextMenu, CopyButton, Field, Footer, Kbd, Menu, Meter, SegmentedControl,
  Stat, Stepper, Switch, Tabs, ToggleGroup, TopNav, toast, type ComboboxOption, type StepperStep,
} from "@yakihyuk0728/stratum-ui";
import { INSTALL, LangMenu, NPM, REPO, SearchButton, START, ThemeMenu, VERSION, goToSection, section, sectionInHash } from "../lib/chrome";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { CATEGORIES, PAGES, categoryLabel } from "../lib/registry";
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
    <TopNav label={tr("사이트", "Site")} menuTitle="Stratum" menuFooter={<Button href={section("components")} block>{tr("컴포넌트 둘러보기", "Browse components")}</Button>}>
      <TopNav.Brand href={href("")} mark={H.mark}>Stratum</TopNav.Brand>
      <TopNav.Links>
        <TopNav.Link {...sectionLink("components")}>{tr("컴포넌트", "Components")}</TopNav.Link>
        <TopNav.Link {...sectionLink("start")}>{tr("시작하기", "Get started")}</TopNav.Link>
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
      <CopyButton value={INSTALL} label={tr("설치 명령 복사", "Copy install command")} size="xs" />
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
            <span className="site-home-rail-brand"><span className="site-home-rail-mark">A</span>{tr("Acme 디자인팀", "Acme Design")}</span>
            {item(I.home, tr("홈", "Home"))}
            {item(I.inbox, tr("받은 편지함", "Inbox"), { count: 3 })}
            {item(I.check, tr("내 작업", "My tasks"))}
            <span className="site-home-rail-label">{tr("프로젝트", "Projects")}</span>
            {item(I.folder, tr("웹사이트 개편", "Website redesign"), { current: true })}
            {item(I.folder, tr("모바일 앱 2.0", "Mobile app 2.0"))}
            {item(I.folder, tr("브랜드 가이드", "Brand guide"))}
            <span className="site-home-rail-label">{tr("팀", "Team")}</span>
            {item(I.users, tr("팀원과 권한", "Members and roles"))}
            {item(I.settings, tr("작업 공간 설정", "Workspace settings"))}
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
          <h1 id="home-title" className="site-home-title">{tr(<>CSS 파일 하나로 쓰는<br />React 컴포넌트</>, <>React components in<br />a single CSS file</>)}</h1>
          <Install />
        </div>
        <div className="site-home-intro-side">
          <p className="site-home-lead">
            {tr(
              "토큰, 컴포넌트, 유틸리티 클래스가 한 파일에 들어 있습니다. 키보드와 화면 읽기 프로그램, 한글 입력, 동작 줄이기까지 처음부터 챙겼습니다.",
              "Tokens, components and utility classes in one file. Keyboards, screen readers, Korean input and reduced motion are handled from the start.",
            )}
          </p>
          <div className="site-home-actions">
            <Button href={section("components")} onClick={sectionLink("components").onClick}>{tr("컴포넌트 보기", "View components")}</Button>
            <Button href={REPO} target="_blank" rel="noreferrer" variant="secondary" icon={I.github}>GitHub</Button>
            <a className="site-home-release" href={CHANGELOG} target="_blank" rel="noreferrer">v{VERSION} {tr("변경 기록", "changelog")}</a>
          </div>
        </div>
      </div>
      <figure className="site-home-figure">
        <Showcase />
        <figcaption className="site-home-caption">{tr("눌러 보세요. 팀원 탭도 있습니다.", "Go ahead and click. There's a Members tab too.")}</figcaption>
      </figure>
    </section>
  );
}

/* ---------- How it is made ---------- */

/** Accent colours to try on this page (light, dark). The first is the default: no override. */
const ACCENTS = [
  { name: tr("청회색(기본)", "Slate (default)"), value: "" },
  { name: tr("보라", "Purple"), value: "light-dark(#6a45c2, #b9a2f0)" },
  { name: tr("초록", "Green"), value: "light-dark(#2d7a4e, #7fcf9f)" },
  { name: tr("주황", "Orange"), value: "light-dark(#b0521c, #f0a36b)" },
  { name: tr("분홍", "Pink"), value: "light-dark(#b23a6e, #f19ac0)" },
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
    <div className="site-home-swatches" role="radiogroup" aria-label={tr("이 페이지의 강조색", "Accent color for this page")}>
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
  return <Switch size="sm" checked={reduce} onCheckedChange={setReduce} label={tr("이 페이지에서 동작 줄이기", "Reduce motion on this page")} />;
}

const FEATURES: { title: string; text: string; proof: ReactNode }[] = [
  { title: tr("키보드", "Keyboard"), text: tr("마우스 없이 다 됩니다. 포커스는 열린 곳에 갇히고, 닫으면 제자리로 돌아옵니다.", "Everything works without a mouse. Focus stays inside what's open and returns when it closes."), proof: <span className="site-home-keys"><Kbd>↑</Kbd><Kbd>↓</Kbd><Kbd>Home</Kbd><Kbd>End</Kbd><Kbd>Esc</Kbd></span> },
  { title: tr("한글", "Korean input"), text: tr("초성으로 찾고, 조합 중에 누른 Enter는 무시합니다. 한글 자판에서도 단축키가 먹습니다.", "Search by initial consonants, Enter mid-composition is ignored, and shortcuts work on a Korean layout."), proof: <span className="site-home-ime"><code>ㄱㅎ</code><span aria-hidden>→</span><span>김하늘</span></span> },
  { title: tr("CSS 한 파일", "One CSS file"), text: tr("빌드 설정도 Tailwind도 필요 없습니다. 직접 쓴 CSS가 언제나 이깁니다.", "No build setup, no Tailwind. The CSS you write yourself always wins."), proof: <code className="site-home-proof-code">@import "@yakihyuk0728/stratum-ui/stratum.css";</code> },
  { title: tr("테마", "Theming"), text: tr("--color-accent 하나로 바뀝니다. 라이트와 다크를 함께 줍니다. 눌러 보세요.", "One --color-accent changes it, light and dark together. Try it."), proof: <AccentSwatches /> },
  { title: tr("모션", "Motion"), text: tr("짧고 조용하게 움직입니다. 동작 줄이기를 켜면 이동은 빠지고 페이드만 남습니다.", "Short and quiet. With reduced motion on, movement drops out and only fades remain."), proof: <MotionSwitch /> },
  { title: "React 19", text: tr("ref는 그냥 prop이고, 서버 컴포넌트에서 import해도 됩니다.", "ref is just a prop, and importing from Server Components is fine."), proof: <code className="site-home-proof-code">{"<Input ref={ref} />"}</code> },
];

function Features() {
  return (
    <section className="site-home-section site-home-band site-home-band-under" aria-labelledby="home-how">
      <div className="container">
        <header className="site-home-head">
          <h2 id="home-how">{tr("신경 쓴 것", "The details")}</h2>
          <p>{tr("잘 보이지 않는 곳에서 차이가 납니다.", "The difference is in the parts you don't see.")}</p>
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
  oct: { revenue: tr(9_840_000, 98_400), users: 7_612, failure: 0.021, delta: [4.2, 8.1, 0.4] },
  nov: { revenue: tr(12_500_000, 125_000), users: 8_204, failure: 0.013, delta: [27, 7.8, 0.8] },
} as const;
const CURRENCY = tr("KRW", "USD");

function StatCell() {
  const [month, setMonth] = useState<keyof typeof MONTHS>("nov");
  const m = MONTHS[month];
  return (
    <article className="bento-cell bento-wide" aria-labelledby="bento-stat">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h3 id="bento-stat" className="bento-cell-title">Stat · AnimatedNumber</h3>
          <p className="bento-cell-description">{tr("달을 바꿔 보세요.", "Switch the month.")}</p>
        </div>
        <SegmentedControl size="sm" aria-label={tr("달", "Month")} value={month} onValueChange={(v) => setMonth(v as keyof typeof MONTHS)} options={[{ value: "oct", label: tr("10월", "Oct") }, { value: "nov", label: tr("11월", "Nov") }]} />
      </div>
      <div className="bento-cell-media">
        <div className="stat-grid">
          <Stat>
            <Stat.Label>{tr("매출", "Revenue")}</Stat.Label>
            <Stat.Value><AnimatedNumber value={m.revenue} format={{ style: "currency", currency: CURRENCY, notation: "compact" }} /></Stat.Value>
            <Stat.Delta trend="up">{m.delta[0]}%</Stat.Delta>
          </Stat>
          <Stat>
            <Stat.Label>{tr("활성 사용자", "Active users")}</Stat.Label>
            <Stat.Value><AnimatedNumber value={m.users} /></Stat.Value>
            <Stat.Delta trend="up">{m.delta[1]}%</Stat.Delta>
          </Stat>
          <Stat>
            <Stat.Label>{tr("결제 실패율", "Payment failures")}</Stat.Label>
            <Stat.Value><AnimatedNumber value={m.failure} format={{ style: "percent", minimumFractionDigits: 1 }} /></Stat.Value>
            <Stat.Delta trend="down" tone="success">{m.delta[2]}{tr("%p", " pts")}</Stat.Delta>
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
      <p className="bento-cell-description">{tr("값에 따라 색이 바뀝니다.", "The color follows the value.")}</p>
      <div className="bento-cell-media grid gap-4">
        <div className="flex items-center gap-4">
          <Meter variant="circle" value={72} aria-label={tr("저장 공간", "Storage")} low={60} high={90} optimum={20} />
          <div className="grid min-w-0 gap-0.5 text-sm">
            <span className="font-medium">{tr("저장 공간", "Storage")}</span>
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
      <p className="bento-cell-description">{tr("화살표 키로도 됩니다.", "Arrow keys work too.")}</p>
      <div className="bento-cell-media grid gap-3">
        <div className="flex flex-wrap gap-2">
          <ToggleGroup type="single" size="sm" aria-label={tr("문단 정렬", "Text alignment")} value={align} onValueChange={setAlign} deselectable={false}>
            <ToggleGroup.Item value="left" icon={H.alignLeft} label={tr("왼쪽 정렬", "Align left")} />
            <ToggleGroup.Item value="center" icon={H.alignCenter} label={tr("가운데 정렬", "Align center")} />
            <ToggleGroup.Item value="right" icon={H.alignRight} label={tr("오른쪽 정렬", "Align right")} />
          </ToggleGroup>
          <ToggleGroup type="multiple" size="sm" aria-label={tr("글자 모양", "Text style")} value={format} onValueChange={setFormat}>
            <ToggleGroup.Item value="bold" icon={H.bold} label={tr("굵게", "Bold")} />
            <ToggleGroup.Item value="italic" icon={H.italic} label={tr("기울임", "Italic")} />
            <ToggleGroup.Item value="underline" icon={H.underline} label={tr("밑줄", "Underline")} />
          </ToggleGroup>
        </div>
        <p className="site-home-sample" style={style}>{tr("다람쥐 헌 쳇바퀴에 타고파", "The quick brown fox jumps over the lazy dog")}</p>
      </div>
    </article>
  );
}

const STEPS: StepperStep[] = [
  { title: tr("계정 만들기", "Create account"), description: tr("이메일과 비밀번호", "Email and password") },
  { title: tr("팀 초대", "Invite team"), description: tr("나중에 해도 됩니다", "You can do this later") },
  { title: tr("결제 정보", "Billing"), description: tr("카드 또는 계좌", "Card or bank account") },
  { title: tr("확인", "Review") },
];

function StepperCell() {
  const [step, setStep] = useState(1);
  return (
    <article className="bento-cell bento-wide" aria-labelledby="bento-stepper">
      <h3 id="bento-stepper" className="bento-cell-title">Stepper</h3>
      <p className="bento-cell-description">{tr("지난 단계는 눌러서 돌아갑니다.", "Click a finished step to go back.")}</p>
      <div className="bento-cell-media grid gap-4">
        <Stepper label={tr("가입 단계", "Sign-up steps")} steps={STEPS} value={step} onValueChange={setStep} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="secondary" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>{tr("이전", "Back")}</Button>
          <Button size="sm" onClick={() => setStep((s) => (s >= STEPS.length ? 0 : s + 1))}>
            {step >= STEPS.length ? tr("처음으로", "Start over") : step === STEPS.length - 1 ? tr("완료", "Finish") : tr("다음", "Next")}
          </Button>
        </div>
      </div>
    </article>
  );
}

// Korean names in both languages: the point of the demo is finding them by their initial consonants ("ㄱㅎ" → 김하늘).
const PEOPLE: ComboboxOption[] = [
  ["김하늘", "디자인"], ["최유나", "디자인"], ["이도윤", "개발"], ["박서준", "개발"], ["한지우", "개발"], ["정민재", "마케팅"], ["오세린", "마케팅"],
].map(([name, team]) => ({ value: name!, label: name!, group: tr(team!, { "디자인": "Design", "개발": "Engineering", "마케팅": "Marketing" }[team!]!) }));

function ComboboxCell() {
  return (
    <article className="bento-cell" aria-labelledby="bento-combobox">
      <h3 id="bento-combobox" className="bento-cell-title">Combobox</h3>
      <p className="bento-cell-description">{tr("\"ㄱㅎ\"로 찾아보세요.", "Type \"ㄱㅎ\", the initials of 김하늘.")}</p>
      <div className="bento-cell-media">
        <Field label={tr("회의 참석자", "Attendees")}>
          <Combobox multiple options={PEOPLE} defaultValue={["김하늘", "이도윤", "정민재"]} placeholder={tr("이름 검색", "Search names")} />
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
      <p className="bento-cell-description">{tr("아래 칸은 오른쪽 클릭.", "Right-click the area below.")}</p>
      <div className="bento-cell-media site-home-fill">
        <Menu trigger={<Button variant="secondary" icon={H.eye}>{tr("보기 설정", "View options")}</Button>}>
          <Menu.Label>{tr("패널", "Panels")}</Menu.Label>
          <Menu.CheckboxItem checked={sidebar} onCheckedChange={setSidebar}>{tr("사이드바", "Sidebar")}</Menu.CheckboxItem>
          <Menu.CheckboxItem checked={preview} onCheckedChange={setPreview}>{tr("미리 보기", "Preview")}</Menu.CheckboxItem>
          <Menu.Separator />
          <Menu.Sub>
            <Menu.SubTrigger icon={I.share}>{tr("공유", "Share")}</Menu.SubTrigger>
            <Menu.SubContent>
              <Menu.Item icon={I.link} onSelect={() => toast(tr("링크를 복사했습니다", "Link copied"), { tone: "success" })}>{tr("링크 복사", "Copy link")}</Menu.Item>
              <Menu.Item icon={I.mail} onSelect={() => toast(tr("메일 초안을 열었습니다", "Opened an email draft"))}>{tr("메일로 보내기", "Send by email")}</Menu.Item>
              <Menu.Item icon={I.download} onSelect={() => toast(tr("PDF로 내보냈습니다", "Exported as PDF"), { tone: "success" })}>{tr("PDF로 내보내기", "Export as PDF")}</Menu.Item>
            </Menu.SubContent>
          </Menu.Sub>
          <Menu.Separator />
          <Menu.Item tone="danger" icon={I.trash} onSelect={() => toast(tr("데모라서 지우지 않았습니다", "It's a demo, so nothing was deleted"), { tone: "warning" })}>{tr("삭제", "Delete")}</Menu.Item>
        </Menu>
        <ContextMenu
          label={tr("파일 메뉴", "File menu")}
          trigger={
            <div tabIndex={0} className="site-home-context">
              {I.pointer}
              <span>{tr("오른쪽 클릭 또는 길게 누르기", "Right-click or long-press")}</span>
              <span className="text-xs text-text-hint">{tr("키보드: Shift+F10", "Keyboard: Shift+F10")}</span>
            </div>
          }
        >
          <ContextMenu.Label>{tr("시안_v3.fig", "mockup_v3.fig")}</ContextMenu.Label>
          <ContextMenu.Item icon={I.edit} shortcut="F2" onSelect={() => toast(tr("이름 바꾸기를 시작합니다", "Renaming…"))}>{tr("이름 바꾸기", "Rename")}</ContextMenu.Item>
          <ContextMenu.Item icon={I.copy} onSelect={() => toast(tr("복제했습니다", "Duplicated"), { tone: "success" })}>{tr("복제", "Duplicate")}</ContextMenu.Item>
          <ContextMenu.Item icon={I.download} onSelect={() => toast(tr("내려받는 중입니다", "Downloading…"))}>{tr("내려받기", "Download")}</ContextMenu.Item>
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
      <p className="bento-cell-description">{tr("여러 번 누르고 마우스를 올려 보세요.", "Click a few times, then hover.")}</p>
      <div className="bento-cell-media grid gap-2">
        <Button size="sm" variant="secondary" block icon={I.check} onClick={() => toast(tr("변경 사항을 저장했습니다", "Changes saved"), { tone: "success" })}>{tr("저장 알림", "Saved")}</Button>
        <Button size="sm" variant="secondary" block icon={I.archive} onClick={() => toast(tr("파일 3개를 보관했습니다", "Archived 3 files"), { action: { label: tr("실행 취소", "Undo"), onClick: () => toast(tr("보관을 취소했습니다", "Archive undone")) } })}>{tr("실행 취소 알림", "With undo")}</Button>
        <Button
          size="sm"
          variant="secondary"
          block
          icon={I.upload}
          onClick={() => void toast.promise(wait(1600), { loading: tr("업로드하는 중…", "Uploading…"), success: tr("업로드했습니다", "Uploaded"), error: tr("올리지 못했습니다", "Upload failed") })}
        >
          {tr("진행 알림", "With progress")}
        </Button>
      </div>
    </article>
  );
}

function DateCell() {
  return (
    <article className="bento-cell" aria-labelledby="bento-date">
      <h3 id="bento-date" className="bento-cell-title">Calendar</h3>
      <p className="bento-cell-description">{tr("DatePicker 안의 그 달력. 방향키로 옮기고 Enter로 고릅니다.", "The calendar inside DatePicker. Move with the arrow keys, pick with Enter.")}</p>
      <div className="bento-cell-media">
        <Calendar aria-label={tr("마감일", "Due date")} defaultValue="2026-12-20" min="2026-01-01" className="site-home-calendar" />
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
    toast(${tr('"저장했습니다"', '"Saved"')}, { tone: "success" });
  };
  return <Button loading={busy} onClick={save}>${tr("저장", "Save")}</Button>;
}`;

function CodeCell() {
  return (
    <article className="bento-cell bento-wide" aria-labelledby="bento-code">
      <h3 id="bento-code" className="bento-cell-title">CodeBlock · CopyButton</h3>
      <p className="bento-cell-description">{tr("이 사이트의 코드 상자도 이겁니다.", "The code boxes on this site are this one too.")}</p>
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
          <h2 id="home-live">{tr("직접 써 보기", "Try them")}</h2>
          <p>{tr("아래는 모두 진짜 컴포넌트입니다. 눌러 보고, 키보드로도 다뤄 보세요.", "Everything below is a real component. Click around, and try the keyboard too.")}</p>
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
      <Button onClick={() => toast(${tr('"안녕하세요"', '"Hello"')}, { tone: "success" })}>
        ${tr("눌러 보세요", "Click me")}
      </Button>
      <Toaster />
    </>
  );
}`;

const CSS_SNIPPET = tr(
  `/* app.css: 토큰 + reset + 컴포넌트 + 유틸리티 */\n@import "@yakihyuk0728/stratum-ui/stratum.css";\n\n/* 강조색 하나로 테마 바꾸기 (라이트, 다크) */\n:root { --color-accent: light-dark(#6a45c2, #b9a2f0); }`,
  `/* app.css: tokens + reset + components + utilities */\n@import "@yakihyuk0728/stratum-ui/stratum.css";\n\n/* Theme with one accent color (light, dark) */\n:root { --color-accent: light-dark(#6a45c2, #b9a2f0); }`,
);

const STEPS_START = [
  { title: tr("설치", "Install"), text: tr("npm으로.", "With npm.") },
  { title: "CSS", text: tr("앱에서 한 번만.", "Once, in your app.") },
  { title: tr("쓰기", "Use"), text: tr("import해서 씁니다.", "Import and go.") },
];
function Start() {
  const [tab, setTab] = useState("usage");
  return (
    <section id="start" className="site-home-section site-home-band site-home-start" aria-labelledby="home-start">
      <div className="container site-home-start-grid">
        <div className="grid content-start gap-8">
          <header className="site-home-head">
            <h2 id="home-start">{tr("시작하기", "Get started")}</h2>
            <p>{tr("세 단계면 됩니다.", "Three steps.")}</p>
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
            <Tabs.List aria-label={tr("시작하기 코드", "Getting started code")} className="px-2">
              <Tabs.Tab value="install">{tr("설치", "Install")}</Tabs.Tab>
              <Tabs.Tab value="css">CSS</Tabs.Tab>
              <Tabs.Tab value="usage">{tr("사용", "Usage")}</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panels className="p-4">
              <Tabs.Panel value="install">
                <CodeBlock code={`${INSTALL} react react-dom`} language="sh" title={tr("터미널", "Terminal")} />
              </Tabs.Panel>
              <Tabs.Panel value="css">
                <CodeBlock code={CSS_SNIPPET} language="css" title="app.css" />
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
          <h2 id="home-components">{tr("전체 목록", "All components")}</h2>
          <p>{tr(`컴포넌트 ${PAGES.length}개를 쓰임새별로 모았습니다.`, `${PAGES.length} components, grouped by what they're for.`)}</p>
        </header>
        <div className="site-home-index">
          {CATEGORIES.map((cat) => {
            const pages = PAGES.filter((p) => p.category === cat);
            return (
              <nav key={cat} aria-label={categoryLabel(cat)} className="site-home-index-group">
                <h3>{categoryLabel(cat)}<span>{pages.length}</span></h3>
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
          <p>{tr("React 19 컴포넌트. Apache-2.0.", "React 19 components. Apache-2.0.")}</p>
          <Install />
        </div>
        <Footer.Column title={tr("시작하기", "Get started")} links={[
          { label: tr("설치와 사용", "Install and use"), href: START },
          { label: tr("컴포넌트 목록", "Component list"), href: section("components") },
          { label: tr("모션 도구", "Motion tools"), href: href("motion") },
        ]} />
        <Footer.Column title={tr("인기 컴포넌트", "Popular")} links={["button", "dialog", "combobox", "datatable", "commandpalette"].map((id) => ({ label: PAGES.find((p) => p.id === id)?.title ?? id, href: href(id) }))} />
        <Footer.Column title={tr("자료", "Resources")} links={[
          { label: "GitHub", href: REPO, props: ext },
          { label: "npm", href: NPM, props: ext },
          { label: tr("변경 기록", "Changelog"), href: CHANGELOG, props: ext },
          { label: tr("라이선스", "License"), href: `${REPO}/blob/master/LICENSE`, props: ext },
        ]} />
      </Footer.Columns>
      <Footer.Bottom>
        <p>© 2026 Stratum</p>
        <p>{tr("이 사이트도 Stratum으로 만들었습니다.", "This site is built with Stratum too.")}</p>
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
