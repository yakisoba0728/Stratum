import type { ReactNode } from "react";
import { Button } from "@yakihyuk0728/stratum-ui";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { Arrow, Logo, LOGOS, Screen } from "../lib/mock";

const blocks = [
  { value: "hero", label: ".hero" },
  { value: "features", label: ".feature-grid" },
  { value: "bento", label: ".bento" },
  { value: "cta", label: ".cta-band" },
  { value: "logos", label: ".logo-cloud" },
  { value: "media", label: ".media" },
  { value: "table", label: ".table" },
] as const;
type Block = (typeof blocks)[number]["value"];
const on = (...b: Block[]) => ({ when: (v: Record<string, unknown>) => b.includes(v.block as Block) });

const controls = {
  block: ctl.select(tr("블록", "Block"), blocks, "hero"),
  split: ctl.bool("hero-split", false, { ...on("hero"), description: tr("1024px 넘는 화면에서 글과 미디어를 나란히 둡니다.", "Puts text and media side by side on screens wider than 1024px.") }),
  pill: ctl.bool("eyebrow-pill", true, on("hero")),
  heroMedia: ctl.bool("hero-media", true, on("hero")),
  bg: ctl.select(tr("장식 배경", "Background"), [
    { value: "none", label: tr("없음", "None") }, { value: "bg-grid", label: "bg-grid" }, { value: "bg-dots", label: "bg-dots" },
    { value: "bg-glow", label: "bg-glow" }, { value: "bg-grid bg-glow", label: "bg-grid + bg-glow" },
  ], "bg-grid bg-glow", on("hero", "cta")),
  cols: ctl.radio(tr("열 수", "Columns"), [{ value: "auto", label: tr("맞는 만큼", "Auto") }, "2", "3", "4"], "3", on("features")),
  card: ctl.bool("feature-card", false, on("features")),
  tile: ctl.radio("icon-tile", [{ value: "default", label: tr("기본", "Default") }, "sm", "lg", "solid"], "default", on("features")),
  bento3: ctl.bool("bento-3", false, { ...on("bento"), description: tr("넓은 화면에서 4열 대신 3열.", "Three columns instead of four on wide screens.") }),
  accent: ctl.bool("cta-band-accent", false, on("cta")),
  ctaSplit: ctl.bool("cta-band-split", false, { ...on("cta"), description: tr("768px 넘는 화면에서 버튼을 글 옆에.", "Buttons beside the text on screens wider than 768px.") }),
  logosStart: ctl.bool("logo-cloud-start", false, on("logos")),
  aspect: ctl.radio(tr("비율", "Aspect ratio"), ["aspect-video", "aspect-4/3", "aspect-square"], "aspect-video", on("media")),
  elevated: ctl.bool("media-elevated", true, on("media")),
  zebra: ctl.bool("table-zebra", true, on("table")),
  hover: ctl.bool("table-hover", false, on("table")),
  compact: ctl.bool("table-compact", false, on("table")),
};
type V = Values<typeof controls>;

const cls = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
const bgOf = (v: V) => (v.bg === "none" ? undefined : v.bg);

// The demo product's copy, shared by the previews and their code.
const C = tr({
  newFeature: "새 기능",
  heroTitle: "팀의 일정과 파일을 한곳에서",
  heroLead: "회의, 마감, 공유 문서를 따로 찾지 마세요. 필요한 것이 필요한 순간에 보이도록 정리해 드립니다.",
  heroLeadShort: "필요한 것이 필요한 순간에 보이도록 정리해 드립니다.",
  startFree: "무료로 시작하기",
  demo: "데모 보기",
  scheduleAlt: "일정 화면",
  weekTitle: "이번 주 일정",
  weekText: "팀 전체의 회의와 마감을 한 화면에서 봅니다.",
  docsTitle: "공유 문서",
  docsText: "링크 하나로 외부 협력사와도 문서를 나눕니다.",
  uptime: "지난 12개월 가동률",
  searchTitle: "한국어 검색",
  searchText: "초성만 쳐도 찾습니다.",
  ctaTitle: "오늘 바로 시작해 보세요",
  ctaText: "카드 등록 없이 14일 동안 모든 기능을 써 볼 수 있습니다.",
  sales: "영업팀에 문의",
  customers: "고객사",
  tableLabel: "요금제 비교 표",
  head: ["기능", "무료", "팀", "기업"],
  projectsRow: ["프로젝트", "3개", "무제한", "무제한"],
  sectionEyebrow: "기능",
  sectionTitle: "작게 시작해서 팀 전체로",
  sectionText: "혼자 쓰는 메모부터 수십 명이 함께 보는 일정까지.",
  billing: "결제",
  receiptsTitle: "영수증은 알아서 모입니다",
  receiptsLead: "카드 결제 내역과 영수증을 자동으로 맞춰 월말 정산을 몇 분 만에.",
  start: "시작하기",
  pricing: "요금 보기",
  receiptsAlt: "영수증 화면",
  socialProof: "이미 2,000개가 넘는 팀이 쓰고 있습니다",
  compare: "요금제 비교",
  caption: "요금제마다 포함된 것",
  perMonth: "월 요금",
  free: "₩0",
  newPill: "새 기능 · 0.4",
  announce: "일정 자동 정리가 나왔습니다",
}, {
  newFeature: "New",
  heroTitle: "Your team's schedule and files in one place",
  heroLead: "Stop hunting for meetings, deadlines and shared docs. What you need shows up the moment you need it.",
  heroLeadShort: "What you need shows up the moment you need it.",
  startFree: "Start for free",
  demo: "Watch demo",
  scheduleAlt: "Schedule screen",
  weekTitle: "This week",
  weekText: "Every meeting and deadline for the whole team on one screen.",
  docsTitle: "Shared docs",
  docsText: "Share docs with outside partners through a single link.",
  uptime: "Uptime over the last 12 months",
  searchTitle: "Instant search",
  searchText: "Finds things from the first few letters.",
  ctaTitle: "Get started today",
  ctaText: "Try every feature free for 14 days. No card required.",
  sales: "Contact sales",
  customers: "Customers",
  tableLabel: "Plan comparison table",
  head: ["Feature", "Free", "Team", "Enterprise"],
  projectsRow: ["Projects", "3", "Unlimited", "Unlimited"],
  sectionEyebrow: "Features",
  sectionTitle: "Start small, grow to the whole team",
  sectionText: "From personal notes to schedules shared by dozens.",
  billing: "Billing",
  receiptsTitle: "Receipts that collect themselves",
  receiptsLead: "Card charges matched to receipts automatically, so month-end takes minutes.",
  start: "Get started",
  pricing: "See pricing",
  receiptsAlt: "Receipts screen",
  socialProof: "Already used by more than 2,000 teams",
  compare: "Plan comparison",
  caption: "What each plan includes",
  perMonth: "Per month",
  free: "$0",
  newPill: "New · 0.4",
  announce: "Automatic scheduling is here",
});

const features: [ReactNode, string, string][] = tr<[ReactNode, string, string][]>([
  [I.calendar, "일정 자동 정리", "겹치는 회의를 찾아 비어 있는 시간을 제안합니다."],
  [I.file, "파일 한곳에", "메일, 메신저, 드라이브에 흩어진 파일을 프로젝트별로 모읍니다."],
  [I.bell, "필요한 알림만", "멘션과 마감만 알리고, 나머지는 하루 한 번 요약합니다."],
  [I.card, "결제와 영수증", "카드 내역과 영수증을 맞춰 정산을 끝냅니다."],
], [
  [I.calendar, "Automatic scheduling", "Finds clashing meetings and suggests open times."],
  [I.file, "Files in one place", "Gathers files scattered across email, chat and drives by project."],
  [I.bell, "Only the alerts you need", "Mentions and deadlines right away, everything else in a daily digest."],
  [I.card, "Payments and receipts", "Matches card charges to receipts so expenses close themselves."],
]);
const tableRows = tr(
  [["프로젝트", "3개", "무제한", "무제한"], ["저장 공간", "5GB", "100GB", "1TB"], ["감사 기록", "—", "—", "1년"]],
  [["Projects", "3", "Unlimited", "Unlimited"], ["Storage", "5GB", "100GB", "1TB"], ["Audit log", "—", "—", "1 year"]],
);

function Preview({ v }: { v: V }) {
  switch (v.block) {
    case "hero":
      return (
        <section className={cls("hero container", v.split && "hero-split", bgOf(v))} aria-label={tr("히어로 미리보기", "Hero preview")}>
          <div className="hero-content">
            <p className={cls("eyebrow", v.pill && "eyebrow-pill")}>{v.pill && I.sparkles}{C.newFeature}</p>
            <h2 className="hero-title">{C.heroTitle}</h2>
            <p className="hero-lead">{C.heroLead}</p>
            <div className="hero-actions">
              <Button href="#/landing" icon={<Arrow />}>{C.startFree}</Button>
              <Button href="#/landing" variant="secondary">{C.demo}</Button>
            </div>
          </div>
          {v.heroMedia && <div className="hero-media"><div className="media media-elevated aspect-video"><Screen /></div></div>}
        </section>
      );
    case "features":
      return (
        <ul className={cls("feature-grid", v.cols !== "auto" && `feature-grid-${v.cols}`)}>
          {features.slice(0, v.cols === "3" ? 3 : 4).map(([icon, t, d]) => (
            <li key={t} className={cls("feature", v.card && "feature-card")}>
              <span className={cls("icon-tile", v.tile !== "default" && `icon-tile-${v.tile}`)}>{icon}</span>
              <h3 className="feature-title">{t}</h3>
              <p className="feature-description">{d}</p>
            </li>
          ))}
        </ul>
      );
    case "bento":
      return (
        <div className={cls("bento", v.bento3 && "bento-3")}>
          <article className="bento-cell bento-lg">
            <span className="icon-tile icon-tile-sm">{I.calendar}</span>
            <h3 className="bento-cell-title">{C.weekTitle}</h3>
            <p className="bento-cell-description">{C.weekText}</p>
            <div className="bento-cell-media media aspect-video"><Screen /></div>
          </article>
          <article className="bento-cell bento-wide">
            <h3 className="bento-cell-title">{C.docsTitle}</h3>
            <p className="bento-cell-description">{C.docsText}</p>
          </article>
          <article className="bento-cell bento-cell-accent">
            <h3 className="bento-cell-title">99.9%</h3>
            <p className="bento-cell-description">{C.uptime}</p>
          </article>
          <article className="bento-cell">
            <h3 className="bento-cell-title">{C.searchTitle}</h3>
            <p className="bento-cell-description">{C.searchText}</p>
          </article>
        </div>
      );
    case "cta":
      return (
        <div className={cls("cta-band w-full", v.accent && "cta-band-accent", v.ctaSplit && "cta-band-split", bgOf(v))}>
          <div className="cta-band-content">
            <h2 className="cta-band-title">{C.ctaTitle}</h2>
            <p className="cta-band-description">{C.ctaText}</p>
          </div>
          <div className="cta-band-actions">
            <Button href="#/landing">{C.startFree}</Button>
            <Button href="#/landing" variant="secondary">{C.sales}</Button>
          </div>
        </div>
      );
    case "logos":
      return (
        <ul className={cls("logo-cloud w-full", v.logosStart && "logo-cloud-start")} aria-label={C.customers}>
          {LOGOS.map((n) => <li key={n}><Logo name={n} /></li>)}
        </ul>
      );
    case "media":
      return (
        <figure className={cls("media w-full max-w-xl", v.aspect, v.elevated && "media-elevated")}><Screen /></figure>
      );
    case "table":
      return (
        <div className="table-wrap w-full" tabIndex={0} role="region" aria-label={C.tableLabel}>
          <table className={cls("table", v.zebra && "table-zebra", v.hover && "table-hover", v.compact && "table-compact")}>
            <thead><tr><th scope="col">{C.head[0]}</th><th scope="col">{C.head[1]}</th><th scope="col">{C.head[2]}</th><th scope="col" className="table-num">{C.head[3]}</th></tr></thead>
            <tbody>
              {tableRows.map(([h, ...cells]) => (
                <tr key={h}><th scope="row">{h}</th><td>{cells[0]}</td><td>{cells[1]}</td><td className="table-num">{cells[2]}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

// The customer logos in code: a file name and a link that read like the logos shown.
const [logo1, logo2] = LOGOS;
const slug = (name: string) => tr({ "누리랩": "nuri", "한빛": "hanbit" }[name] ?? name, name.toLowerCase());

function code(v: V): string {
  switch (v.block) {
    case "hero":
      return `<section className="${cls("hero container", v.split && "hero-split", bgOf(v))}">
  <div className="hero-content">
    <p className="${cls("eyebrow", v.pill && "eyebrow-pill")}">${C.newFeature}</p>
    <h1 className="hero-title">${C.heroTitle}</h1>
    <p className="hero-lead">${C.heroLeadShort}</p>
    <div className="hero-actions">
      <Button href="/signup" icon={<ArrowIcon />}>${C.startFree}</Button>
      <Button href="/demo" variant="secondary">${C.demo}</Button>
    </div>
  </div>${v.heroMedia ? `
  <div className="hero-media">
    <div className="media media-elevated aspect-video"><img src="/screen.png" alt="${C.scheduleAlt}" /></div>
  </div>` : ""}
</section>`;
    case "features":
      return `<ul className="${cls("feature-grid", v.cols !== "auto" && `feature-grid-${v.cols}`)}">
  <li className="${cls("feature", v.card && "feature-card")}">
    <span className="${cls("icon-tile", v.tile !== "default" && `icon-tile-${v.tile}`)}"><CalendarIcon /></span>
    <h3 className="feature-title">${features[0]![1]}</h3>
    <p className="feature-description">${features[0]![2]}</p>
  </li>
  {/* … */}
</ul>`;
    case "bento":
      return `<div className="${cls("bento", v.bento3 && "bento-3")}">
  <article className="bento-cell bento-lg">
    <h3 className="bento-cell-title">${C.weekTitle}</h3>
    <p className="bento-cell-description">${C.weekText}</p>
    <div className="bento-cell-media media aspect-video"><img src="/week.png" alt="" /></div>
  </article>
  <article className="bento-cell bento-wide">…</article>
  <article className="bento-cell bento-cell-accent">…</article>
  <article className="bento-cell">…</article>
</div>`;
    case "cta":
      return `<div className="${cls("cta-band", v.accent && "cta-band-accent", v.ctaSplit && "cta-band-split", bgOf(v))}">
  <div className="cta-band-content">
    <h2 className="cta-band-title">${C.ctaTitle}</h2>
    <p className="cta-band-description">${C.ctaText}</p>
  </div>
  <div className="cta-band-actions">
    <Button href="/signup">${C.startFree}</Button>
    <Button href="/contact" variant="secondary">${C.sales}</Button>
  </div>
</div>`;
    case "logos":
      return `<ul className="${cls("logo-cloud", v.logosStart && "logo-cloud-start")}" aria-label="${C.customers}">
  <li><img src="/logos/${slug(logo1!)}.svg" alt="${logo1}" /></li>
  <li><a href="https://${slug(logo2!)}.example"><img src="/logos/${slug(logo2!)}.svg" alt="${logo2}" /></a></li>
  {/* … */}
</ul>`;
    case "media":
      return `<figure className="${cls("media", v.aspect, v.elevated && "media-elevated")}">
  <img src="/screen.png" alt="${C.scheduleAlt}" />
</figure>`;
    case "table":
      return `<div className="table-wrap" tabIndex={0} role="region" aria-label="${C.tableLabel}">
  <table className="${cls("table", v.zebra && "table-zebra", v.hover && "table-hover", v.compact && "table-compact")}">
    <thead>
      <tr><th scope="col">${C.head[0]}</th><th scope="col">${C.head[1]}</th><th scope="col">${C.head[2]}</th><th scope="col" className="table-num">${C.head[3]}</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">${C.projectsRow[0]}</th><td>${C.projectsRow[1]}</td><td>${C.projectsRow[2]}</td><td className="table-num">${C.projectsRow[3]}</td></tr>
      {/* … */}
    </tbody>
  </table>
</div>`;
  }
}

const wide = tr([
  ["기본 기능", "무료", "팀", "기업", "교육"],
  ["프로젝트", "3개", "무제한", "무제한", "무제한"],
  ["저장 공간", "5GB", "100GB", "1TB", "200GB"],
  ["팀원", "1명", "50명", "무제한", "200명"],
  ["감사 기록", "—", "—", "1년", "90일"],
  ["월 요금", "₩0", "₩12,000", "₩29,000", "₩4,000"],
], [
  ["Features", "Free", "Team", "Enterprise", "Education"],
  ["Projects", "3", "Unlimited", "Unlimited", "Unlimited"],
  ["Storage", "5GB", "100GB", "1TB", "200GB"],
  ["Members", "1", "50", "Unlimited", "200"],
  ["Audit log", "—", "—", "1 year", "90 days"],
  ["Per month", "$0", "$10", "$24", "$3"],
]);

export default function LandingPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("모두 CSS 클래스입니다. 반응형 단계는 화면 너비를 따릅니다.", "These are all CSS classes. Responsive steps follow the screen width.")}
        render={(v) => <Preview v={v} />}
        code={(v) => `import { Button } from "@yakihyuk0728/stratum-ui";\nimport "@yakihyuk0728/stratum-ui/stratum.css";\n\n${code(v)}`}
      />

      <Examples>
        <Example
          title={tr("섹션 머리와 기능 격자", "Section header and feature grid")}
          description={tr("머리를 시작 쪽에 붙이려면 section-header-start.", "Use section-header-start to align the header to the start.")}
          stage="fill"
          code={`<section className="section container" aria-labelledby="features">
  <div className="section-header">
    <p className="eyebrow">${C.sectionEyebrow}</p>
    <h2 id="features" className="section-title">${C.sectionTitle}</h2>
    <p className="section-description">${C.sectionText}</p>
  </div>
  <ul className="feature-grid feature-grid-3">
    <li className="feature feature-card">
      <span className="icon-tile icon-tile-solid"><CalendarIcon /></span>
      <h3 className="feature-title">${features[0]![1]}</h3>
      <p className="feature-description">${features[0]![2]}</p>
    </li>
    {/* … */}
  </ul>
</section>`}
        >
          <section className="section section-sm container" aria-labelledby="landing-ex-features">
            <div className="section-header">
              <p className="eyebrow">{C.sectionEyebrow}</p>
              <h2 id="landing-ex-features" className="section-title">{C.sectionTitle}</h2>
              <p className="section-description">{C.sectionText}</p>
            </div>
            <ul className="feature-grid feature-grid-3">
              {features.slice(0, 3).map(([icon, t, d]) => (
                <li key={t} className="feature feature-card">
                  <span className="icon-tile icon-tile-solid">{icon}</span>
                  <h3 className="feature-title">{t}</h3>
                  <p className="feature-description">{d}</p>
                </li>
              ))}
            </ul>
          </section>
        </Example>

        <Example
          title={tr("나란한 히어로와 로고 줄", "Split hero and logo row")}
          description={tr("로고는 흑백으로 보이고, 링크면 hover에 색이 돌아옵니다.", "Logos show in grayscale; linked ones regain their color on hover.")}
          stage="fill"
          code={`<section className="hero hero-split container">
  <div className="hero-content">
    <p className="eyebrow">${C.billing}</p>
    <h1 className="hero-title">${C.receiptsTitle}</h1>
    <p className="hero-lead">${C.receiptsLead}</p>
    <div className="hero-actions">
      <Button href="/signup">${C.start}</Button>
      <Button href="/pricing" variant="transparent">${C.pricing}</Button>
    </div>
  </div>
  <figure className="hero-media media aspect-4/3"><img src="/receipts.png" alt="${C.receiptsAlt}" /></figure>
</section>
<p className="text-center text-sm text-text-hint">${C.socialProof}</p>
<ul className="logo-cloud" aria-label="${C.customers}">
  <li><img src="/logos/${slug(logo1!)}.svg" alt="${logo1}" /></li>
  {/* … */}
</ul>`}
        >
          <div className="grid gap-6">
            <section className="hero hero-split container" aria-label={tr("히어로 예시", "Hero example")}>
              <div className="hero-content">
                <p className="eyebrow">{C.billing}</p>
                <h2 className="hero-title">{C.receiptsTitle}</h2>
                <p className="hero-lead">{C.receiptsLead}</p>
                <div className="hero-actions">
                  <Button href="#/landing">{C.start}</Button>
                  <Button href="#/landing" variant="transparent">{C.pricing}</Button>
                </div>
              </div>
              <figure className="hero-media media aspect-4/3"><Screen /></figure>
            </section>
            <p className="text-center text-sm text-text-hint">{C.socialProof}</p>
            <ul className="logo-cloud" aria-label={C.customers}>
              {LOGOS.map((n) => <li key={n}><Logo name={n} /></li>)}
            </ul>
          </div>
        </Example>

        <Example
          title={tr("넓은 비교표", "Wide comparison table")}
          description={tr("넘치는 표는 .table-wrap에 넣고 tabIndex={0}과 이름을 줍니다.", "Put an overflowing table in .table-wrap with tabIndex={0} and a name.")}
          stage="fill"
          code={`<div className="table-wrap" tabIndex={0} role="region" aria-label="${C.compare}">
  <table className="table table-hover">
    <caption>${C.caption}</caption>
    <thead>
      <tr><th scope="col">${wide[0]![0]}</th><th scope="col">${wide[0]![1]}</th>…</tr>
    </thead>
    <tbody>
      <tr><th scope="row">${wide[1]![0]}</th><td>${wide[1]![1]}</td>…</tr>
    </tbody>
    <tfoot>
      <tr><th scope="row">${C.perMonth}</th><td className="table-num">${C.free}</td>…</tr>
    </tfoot>
  </table>
</div>`}
        >
          <div className="table-wrap" tabIndex={0} role="region" aria-label={C.compare}>
            <table className="table table-hover" style={{ minWidth: 560 }}>
              <caption className="px-4 pt-3">{C.caption}</caption>
              <thead><tr>{wide[0]!.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {wide.slice(1, -1).map(([h, ...c]) => <tr key={h}><th scope="row">{h}</th>{c.map((x, i) => <td key={i}>{x}</td>)}</tr>)}
              </tbody>
              <tfoot>
                <tr><th scope="row">{wide.at(-1)![0]}</th>{wide.at(-1)!.slice(1).map((x, i) => <td key={i} className="table-num">{x}</td>)}</tr>
              </tfoot>
            </table>
          </div>
        </Example>

        <Example
          title={tr("제목 위 라벨", "Eyebrow labels")}
          description={tr("eyebrow-pill은 링크로 써서 새 소식으로 보낼 수 있습니다.", "Make an eyebrow-pill a link to point at what's new.")}
          code={`<p className="eyebrow">Features</p>
<p className="eyebrow eyebrow-pill">${C.newPill}</p>
<a className="eyebrow eyebrow-pill" href="/changelog"><SparklesIcon />${C.announce}</a>`}
        >
          <div className="flex flex-wrap items-center justify-center gap-4">
            <p className="eyebrow">Features</p>
            <p className="eyebrow eyebrow-pill">{C.newPill}</p>
            <a className="eyebrow eyebrow-pill" href="#/landing">{I.sparkles}{C.announce}</a>
          </div>
        </Example>

        <Example
          title={tr("장식 배경", "Decorative backgrounds")}
          description={tr("어느 블록에나 붙습니다. 강제 색상 모드에서는 사라집니다.", "They go on any block, and disappear in forced-colors mode.")}
          stage="fill"
          code={`<div className="bg-grid">…</div>
<div className="bg-dots" style={{ "--bg-size": "16px" }}>…</div>
<div className="bg-glow">…</div>`}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {[["bg-grid", {}], ["bg-dots", { "--bg-size": "16px" }], ["bg-glow", {}]].map(([c, style]) => (
              <div key={c as string} className={`${c as string} grid place-items-center rounded-lg border bg-surface`} style={{ minHeight: 128, ...(style as object) }}>
                <code className="font-mono text-sm">.{c as string}</code>
              </div>
            ))}
          </div>
        </Example>
      </Examples>

      <Props description={tr("타입 칸은 클래스를 붙일 요소입니다. 글자 크기는 text-hero 같은 유틸리티로 맞춥니다.", "The Type column is the element the class goes on. Set type sizes with utilities like text-hero.")}>
        <PropsTable
          title={tr("레이아웃과 글자", "Layout and type")}
          rows={[
            { name: ".container", type: "div · section", description: tr("최대 폭 1200px, 좌우 여백 16–32px. Tailwind의 같은 이름과 겹칩니다.", "Max width 1200px, side padding 16–32px. Clashes with Tailwind's class of the same name.") },
            { name: ".container-sm | md | lg | full", type: ".container", description: tr("최대 폭 720·960·1440px 또는 100%. 직접 정하려면 --container-w.", "Max width 720, 960 or 1440px, or 100%. Set your own with --container-w.") },
            { name: ".section", type: "section", description: tr("띠 위아래 간격(화면에 따라 56→96px).", "Vertical spacing for a band (56→96px with the screen).") },
            { name: ".section-sm | lg", type: ".section", description: tr("더 좁은(32→56px)·더 넓은(72→144px) 간격.", "Tighter (32→56px) or looser (72→144px) spacing.") },
            { name: ".section-header", type: "div", description: tr("가운데 정렬된 띠 머리(최대 720px): .eyebrow + .section-title + .section-description.", "A centered band header (max 720px): .eyebrow + .section-title + .section-description.") },
            { name: ".section-header-start", type: ".section-header", description: tr("머리를 시작 쪽에 붙입니다.", "Aligns the header to the start.") },
            { name: ".eyebrow", type: "p · a", description: tr("제목 위 작은 강조색 라벨. 라틴 문자는 대문자로.", "A small accent label above a title. Latin letters are uppercased.") },
            { name: ".eyebrow-pill", type: ".eyebrow", description: tr("강조색 알약. a면 hover에 진해집니다.", "An accent pill. As a link it darkens on hover.") },
          ]}
        />
        <PropsTable
          title={tr("블록", "Blocks")}
          rows={[
            { name: ".hero", type: "section", description: tr("가운데 정렬 히어로. 안에 .hero-content(.eyebrow + .hero-title + .hero-lead + .hero-actions)와 .hero-media.", "A centered hero holding .hero-content (.eyebrow + .hero-title + .hero-lead + .hero-actions) and .hero-media.") },
            { name: ".hero-split", type: ".hero", description: tr("1024px부터 글과 미디어를 나란히.", "Text and media side by side from 1024px.") },
            { name: ".feature-grid", type: "ul · div", description: tr("기능 격자. 수식어가 없으면 맞는 만큼의 열.", "A feature grid. Without a modifier, as many columns as fit.") },
            { name: ".feature-grid-2 | 3 | 4", type: ".feature-grid", description: tr("폰 1열, 640px부터 2열, 1024px부터 3·4열.", "One column on phones, two from 640px, three or four from 1024px.") },
            { name: ".feature", type: "li · div", description: tr("기능 하나: .icon-tile + .feature-title + .feature-description.", "One feature: .icon-tile + .feature-title + .feature-description.") },
            { name: ".feature-card", type: ".feature", description: tr("테두리 있는 면 위에 둡니다.", "Sets it on a bordered surface.") },
            { name: ".icon-tile", type: "span", description: tr("안의 svg를 절반 크기로 맞추는 40px 강조색 타일.", "A 40px accent tile that sizes the svg inside to half.") },
            { name: ".icon-tile-sm | lg | solid", type: ".icon-tile", description: tr("32px·48px, 또는 강조색으로 채움.", "32px, 48px, or filled with the accent.") },
            { name: ".bento", type: "div", description: tr("크기가 다른 카드 격자. 1024px부터 4열, 빈칸은 채웁니다(dense).", "A grid of mixed-size cards. Four columns from 1024px, gaps filled (dense).") },
            { name: ".bento-3", type: ".bento", description: tr("넓은 화면에서 3열.", "Three columns on wide screens.") },
            { name: ".bento-cell", type: "article · div", description: tr("카드: .bento-cell-title, .bento-cell-description, 아래로 밀리는 .bento-cell-media.", "A card: .bento-cell-title, .bento-cell-description, and .bento-cell-media pushed to the bottom.") },
            { name: ".bento-wide | tall | lg", type: ".bento-cell", description: tr("두 칸 너비·두 줄 높이·둘 다. 자리가 있는 너비(640px부터)에서만.", "Two columns wide, two rows tall, or both. Only where there's room (from 640px).") },
            { name: ".bento-cell-accent", type: ".bento-cell", description: tr("강조색 면.", "An accent surface.") },
            { name: ".cta-band", type: "div · section", description: tr("마무리 행동 유도 띠: .cta-band-content(.cta-band-title + .cta-band-description) + .cta-band-actions.", "A closing call-to-action band: .cta-band-content (.cta-band-title + .cta-band-description) + .cta-band-actions.") },
            { name: ".cta-band-split", type: ".cta-band", description: tr("768px부터 버튼을 글 옆에.", "Buttons beside the text from 768px.") },
            { name: ".cta-band-accent", type: ".cta-band", description: tr("강조색으로 채우고 글자와 버튼을 반전(primary는 흰 알약).", "Filled with the accent, text and buttons inverted (primary becomes a white pill).") },
            { name: ".logo-cloud", type: "ul", description: tr("28px 높이 로고 줄. 링크면 hover에 색이 돌아옵니다.", "A row of 28px-tall logos. Linked ones regain color on hover.") },
            { name: ".logo-cloud-start", type: ".logo-cloud", description: tr("시작 쪽 정렬.", "Aligned to the start.") },
            { name: ".media", type: "figure · div", description: tr("둥근 틀에 꽉 차는 미디어. 비율은 aspect-video 같은 유틸리티로.", "Media filling a rounded frame. Set the ratio with utilities like aspect-video.") },
            { name: ".media-contain | elevated", type: ".media", description: tr("잘라내지 않고 맞춤, 또는 떠 있는 그림자.", "Fit without cropping, or a raised shadow.") },
          ]}
        />
        <PropsTable
          title={tr("표와 배경", "Tables and backgrounds")}
          rows={[
            { name: ".table", type: "table", description: tr("정적 표. 정렬·선택이 필요하면 DataTable.", "A static table. For sorting or selection, use DataTable.") },
            { name: ".table-zebra | hover | compact", type: ".table", description: tr("번갈아 칠한 행, 포인터 아래 행 강조, 촘촘한 칸.", "Striped rows, the row under the pointer highlighted, tighter cells.") },
            { name: ".table-num", type: "th · td", description: tr("숫자 칸. 끝 쪽 정렬에 고정폭 숫자.", "A number cell: end-aligned, tabular figures.") },
            { name: ".table-wrap", type: "div", description: tr("넓은 표의 가로 스크롤 틀. tabIndex={0}, role=\"region\", 이름을 함께.", "A horizontal scroll frame for wide tables. Give it tabIndex={0}, role=\"region\" and a name.") },
            { name: ".bg-grid | bg-dots", type: tr("아무 블록", "Any block"), description: tr("위 가운데에서 흐려지는 격자·점 무늬(뒤에 깔린 가상 요소).", "A grid or dot pattern fading out from the top center (a pseudo-element behind).") },
            { name: ".bg-glow", type: tr("아무 블록", "Any block"), description: tr("위에서 번지는 강조색 빛.", "An accent glow spreading from the top.") },
          ]}
        />
        <PropsTable
          title={tr("CSS 변수", "CSS variables")}
          rows={[
            { name: "--container-w", type: "<length>", default: "1200px", description: tr(".container의 내용 폭.", "The content width of .container.") },
            { name: "--bento-row / --bento-cols", type: "<length> / <integer>", default: "200px / 4", description: tr("벤토 행의 최소 높이, 넓은 화면의 열 수.", "Minimum bento row height, and the column count on wide screens.") },
            { name: "--icon-tile", type: "<length>", default: "40px", description: tr("아이콘 타일 한 변.", "The icon tile's side.") },
            { name: "--logo-h", type: "<length>", default: "28px", description: tr("로고 높이.", "Logo height.") },
            { name: "--bg-size", type: "<length>", default: tr("40px(격자) / 20px(점)", "40px (grid) / 20px (dots)"), description: tr("무늬 한 칸의 크기.", "The size of one pattern cell.") },
            { name: "--bg-mask", type: "<image>", description: tr("무늬가 흐려지는 모양(mask-image). 기본은 위 가운데 타원.", "The shape the pattern fades by (mask-image). Defaults to an ellipse at the top center.") },
            { name: "--table-pad-y / --table-pad-x", type: "<length>", default: "10px / 12px", description: tr("표 칸 여백(compact는 6px / 8px).","Table cell padding (6px / 8px when compact).") },
          ]}
        />
      </Props>
    </>
  );
}
