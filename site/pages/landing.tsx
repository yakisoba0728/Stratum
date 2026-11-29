import type { ReactNode } from "react";
import { Button } from "@yakihyuk0728/stratum-ui";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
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
  block: ctl.select("블록", blocks, "hero"),
  split: ctl.bool("hero-split", false, { ...on("hero"), description: "1024px 넘는 화면에서 글과 미디어를 나란히 둡니다." }),
  pill: ctl.bool("eyebrow-pill", true, on("hero")),
  heroMedia: ctl.bool("hero-media", true, on("hero")),
  bg: ctl.select("장식 배경", [
    { value: "none", label: "없음" }, { value: "bg-grid", label: "bg-grid" }, { value: "bg-dots", label: "bg-dots" },
    { value: "bg-glow", label: "bg-glow" }, { value: "bg-grid bg-glow", label: "bg-grid + bg-glow" },
  ], "bg-grid bg-glow", on("hero", "cta")),
  cols: ctl.radio("열 수", [{ value: "auto", label: "맞는 만큼" }, "2", "3", "4"], "3", on("features")),
  card: ctl.bool("feature-card", false, on("features")),
  tile: ctl.radio("icon-tile", [{ value: "default", label: "기본" }, "sm", "lg", "solid"], "default", on("features")),
  bento3: ctl.bool("bento-3", false, { ...on("bento"), description: "넓은 화면에서 4열 대신 3열." }),
  accent: ctl.bool("cta-band-accent", false, on("cta")),
  ctaSplit: ctl.bool("cta-band-split", false, { ...on("cta"), description: "768px 넘는 화면에서 버튼을 글 옆에." }),
  logosStart: ctl.bool("logo-cloud-start", false, on("logos")),
  aspect: ctl.radio("비율", ["aspect-video", "aspect-4/3", "aspect-square"], "aspect-video", on("media")),
  elevated: ctl.bool("media-elevated", true, on("media")),
  zebra: ctl.bool("table-zebra", true, on("table")),
  hover: ctl.bool("table-hover", false, on("table")),
  compact: ctl.bool("table-compact", false, on("table")),
};
type V = Values<typeof controls>;

const cls = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
const bgOf = (v: V) => (v.bg === "none" ? undefined : v.bg);

const features: [ReactNode, string, string][] = [
  [I.calendar, "일정 자동 정리", "겹치는 회의를 찾아 비어 있는 시간을 제안합니다."],
  [I.file, "파일 한곳에", "메일, 메신저, 드라이브에 흩어진 파일을 프로젝트별로 모읍니다."],
  [I.bell, "필요한 알림만", "멘션과 마감만 알리고, 나머지는 하루 한 번 요약합니다."],
  [I.card, "결제와 영수증", "카드 내역과 영수증을 맞춰 정산을 끝냅니다."],
];
const tableRows = [["프로젝트", "3개", "무제한", "무제한"], ["저장 공간", "5GB", "100GB", "1TB"], ["감사 기록", "—", "—", "1년"]];

function Preview({ v }: { v: V }) {
  switch (v.block) {
    case "hero":
      return (
        <section className={cls("hero container", v.split && "hero-split", bgOf(v))} aria-label="히어로 미리보기">
          <div className="hero-content">
            <p className={cls("eyebrow", v.pill && "eyebrow-pill")}>{v.pill && I.sparkles}새 기능</p>
            <h2 className="hero-title">팀의 일정과 파일을 한곳에서</h2>
            <p className="hero-lead">회의, 마감, 공유 문서를 따로 찾지 마세요. 필요한 것이 필요한 순간에 보이도록 정리해 드립니다.</p>
            <div className="hero-actions">
              <Button href="#/landing" icon={<Arrow />}>무료로 시작하기</Button>
              <Button href="#/landing" variant="secondary">데모 보기</Button>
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
            <h3 className="bento-cell-title">이번 주 일정</h3>
            <p className="bento-cell-description">팀 전체의 회의와 마감을 한 화면에서 봅니다.</p>
            <div className="bento-cell-media media aspect-video"><Screen /></div>
          </article>
          <article className="bento-cell bento-wide">
            <h3 className="bento-cell-title">공유 문서</h3>
            <p className="bento-cell-description">링크 하나로 외부 협력사와도 문서를 나눕니다.</p>
          </article>
          <article className="bento-cell bento-cell-accent">
            <h3 className="bento-cell-title">99.9%</h3>
            <p className="bento-cell-description">지난 12개월 가동률</p>
          </article>
          <article className="bento-cell">
            <h3 className="bento-cell-title">한국어 검색</h3>
            <p className="bento-cell-description">초성만 쳐도 찾습니다.</p>
          </article>
        </div>
      );
    case "cta":
      return (
        <div className={cls("cta-band w-full", v.accent && "cta-band-accent", v.ctaSplit && "cta-band-split", bgOf(v))}>
          <div className="cta-band-content">
            <h2 className="cta-band-title">오늘 바로 시작해 보세요</h2>
            <p className="cta-band-description">카드 등록 없이 14일 동안 모든 기능을 써 볼 수 있습니다.</p>
          </div>
          <div className="cta-band-actions">
            <Button href="#/landing">무료로 시작하기</Button>
            <Button href="#/landing" variant="secondary">영업팀에 문의</Button>
          </div>
        </div>
      );
    case "logos":
      return (
        <ul className={cls("logo-cloud w-full", v.logosStart && "logo-cloud-start")} aria-label="고객사">
          {LOGOS.map((n) => <li key={n}><Logo name={n} /></li>)}
        </ul>
      );
    case "media":
      return (
        <figure className={cls("media w-full max-w-xl", v.aspect, v.elevated && "media-elevated")}><Screen /></figure>
      );
    case "table":
      return (
        <div className="table-wrap w-full" tabIndex={0} role="region" aria-label="요금제 비교 표">
          <table className={cls("table", v.zebra && "table-zebra", v.hover && "table-hover", v.compact && "table-compact")}>
            <thead><tr><th scope="col">기능</th><th scope="col">무료</th><th scope="col">팀</th><th scope="col" className="table-num">기업</th></tr></thead>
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

function code(v: V): string {
  switch (v.block) {
    case "hero":
      return `<section className="${cls("hero container", v.split && "hero-split", bgOf(v))}">
  <div className="hero-content">
    <p className="${cls("eyebrow", v.pill && "eyebrow-pill")}">새 기능</p>
    <h1 className="hero-title">팀의 일정과 파일을 한곳에서</h1>
    <p className="hero-lead">필요한 것이 필요한 순간에 보이도록 정리해 드립니다.</p>
    <div className="hero-actions">
      <Button href="/signup" icon={<ArrowIcon />}>무료로 시작하기</Button>
      <Button href="/demo" variant="secondary">데모 보기</Button>
    </div>
  </div>${v.heroMedia ? `
  <div className="hero-media">
    <div className="media media-elevated aspect-video"><img src="/screen.png" alt="일정 화면" /></div>
  </div>` : ""}
</section>`;
    case "features":
      return `<ul className="${cls("feature-grid", v.cols !== "auto" && `feature-grid-${v.cols}`)}">
  <li className="${cls("feature", v.card && "feature-card")}">
    <span className="${cls("icon-tile", v.tile !== "default" && `icon-tile-${v.tile}`)}"><CalendarIcon /></span>
    <h3 className="feature-title">일정 자동 정리</h3>
    <p className="feature-description">겹치는 회의를 찾아 비어 있는 시간을 제안합니다.</p>
  </li>
  {/* … */}
</ul>`;
    case "bento":
      return `<div className="${cls("bento", v.bento3 && "bento-3")}">
  <article className="bento-cell bento-lg">
    <h3 className="bento-cell-title">이번 주 일정</h3>
    <p className="bento-cell-description">팀 전체의 회의와 마감을 한 화면에서 봅니다.</p>
    <div className="bento-cell-media media aspect-video"><img src="/week.png" alt="" /></div>
  </article>
  <article className="bento-cell bento-wide">…</article>
  <article className="bento-cell bento-cell-accent">…</article>
  <article className="bento-cell">…</article>
</div>`;
    case "cta":
      return `<div className="${cls("cta-band", v.accent && "cta-band-accent", v.ctaSplit && "cta-band-split", bgOf(v))}">
  <div className="cta-band-content">
    <h2 className="cta-band-title">오늘 바로 시작해 보세요</h2>
    <p className="cta-band-description">카드 등록 없이 14일 동안 모든 기능을 써 볼 수 있습니다.</p>
  </div>
  <div className="cta-band-actions">
    <Button href="/signup">무료로 시작하기</Button>
    <Button href="/contact" variant="secondary">영업팀에 문의</Button>
  </div>
</div>`;
    case "logos":
      return `<ul className="${cls("logo-cloud", v.logosStart && "logo-cloud-start")}" aria-label="고객사">
  <li><img src="/logos/nuri.svg" alt="누리랩" /></li>
  <li><a href="https://hanbit.example"><img src="/logos/hanbit.svg" alt="한빛" /></a></li>
  {/* … */}
</ul>`;
    case "media":
      return `<figure className="${cls("media", v.aspect, v.elevated && "media-elevated")}">
  <img src="/screen.png" alt="일정 화면" />
</figure>`;
    case "table":
      return `<div className="table-wrap" tabIndex={0} role="region" aria-label="요금제 비교 표">
  <table className="${cls("table", v.zebra && "table-zebra", v.hover && "table-hover", v.compact && "table-compact")}">
    <thead>
      <tr><th scope="col">기능</th><th scope="col">무료</th><th scope="col">팀</th><th scope="col" className="table-num">기업</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">프로젝트</th><td>3개</td><td>무제한</td><td className="table-num">무제한</td></tr>
      {/* … */}
    </tbody>
  </table>
</div>`;
  }
}

const wide = [
  ["기본 기능", "무료", "팀", "기업", "교육"],
  ["프로젝트", "3개", "무제한", "무제한", "무제한"],
  ["저장 공간", "5GB", "100GB", "1TB", "200GB"],
  ["팀원", "1명", "50명", "무제한", "200명"],
  ["감사 기록", "—", "—", "1년", "90일"],
  ["월 요금", "₩0", "₩12,000", "₩29,000", "₩4,000"],
];

export default function LandingPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description="모두 CSS 클래스라 React 없이도 씁니다. 반응형 단계(열 수, 나란히 두기)는 화면 너비를 따르므로, 이 미리보기 안에서는 실제 페이지보다 좁게 보일 수 있습니다."
        render={(v) => <Preview v={v} />}
        code={(v) => `import { Button } from "@yakihyuk0728/stratum-ui";\nimport "@yakihyuk0728/stratum-ui/stratum.css";\n\n${code(v)}`}
      />

      <Examples>
        <Example
          title="섹션 머리와 기능 격자"
          description=".section이 띠 사이 간격을, .section-header가 가운데 머리를 맡습니다. 머리를 시작 쪽에 붙이려면 section-header-start."
          stage="fill"
          code={`<section className="section container" aria-labelledby="features">
  <div className="section-header">
    <p className="eyebrow">기능</p>
    <h2 id="features" className="section-title">작게 시작해서 팀 전체로</h2>
    <p className="section-description">혼자 쓰는 메모부터 수십 명이 함께 보는 일정까지.</p>
  </div>
  <ul className="feature-grid feature-grid-3">
    <li className="feature feature-card">
      <span className="icon-tile icon-tile-solid"><CalendarIcon /></span>
      <h3 className="feature-title">일정 자동 정리</h3>
      <p className="feature-description">겹치는 회의를 찾아 비어 있는 시간을 제안합니다.</p>
    </li>
    {/* … */}
  </ul>
</section>`}
        >
          <section className="section section-sm container" aria-labelledby="landing-ex-features">
            <div className="section-header">
              <p className="eyebrow">기능</p>
              <h2 id="landing-ex-features" className="section-title">작게 시작해서 팀 전체로</h2>
              <p className="section-description">혼자 쓰는 메모부터 수십 명이 함께 보는 일정까지.</p>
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
          title="나란한 히어로와 로고 줄"
          description="hero-split은 넓은 화면에서 글을 시작 쪽, 미디어를 끝 쪽에 둡니다. 로고는 currentColor로 그린 svg나 이미지(흑백, 링크면 포인터를 올릴 때 색이 돌아옴)."
          stage="fill"
          code={`<section className="hero hero-split container">
  <div className="hero-content">
    <p className="eyebrow">결제</p>
    <h1 className="hero-title">영수증은 알아서 모입니다</h1>
    <p className="hero-lead">카드 결제 내역과 영수증을 자동으로 맞춰 월말 정산을 몇 분 만에.</p>
    <div className="hero-actions">
      <Button href="/signup">시작하기</Button>
      <Button href="/pricing" variant="transparent">요금 보기</Button>
    </div>
  </div>
  <figure className="hero-media media aspect-4/3"><img src="/receipts.png" alt="영수증 화면" /></figure>
</section>
<p className="text-center text-sm text-text-hint">이미 2,000개가 넘는 팀이 쓰고 있습니다</p>
<ul className="logo-cloud" aria-label="고객사">
  <li><img src="/logos/nuri.svg" alt="누리랩" /></li>
  {/* … */}
</ul>`}
        >
          <div className="grid gap-6">
            <section className="hero hero-split container" aria-label="히어로 예시">
              <div className="hero-content">
                <p className="eyebrow">결제</p>
                <h2 className="hero-title">영수증은 알아서 모입니다</h2>
                <p className="hero-lead">카드 결제 내역과 영수증을 자동으로 맞춰 월말 정산을 몇 분 만에.</p>
                <div className="hero-actions">
                  <Button href="#/landing">시작하기</Button>
                  <Button href="#/landing" variant="transparent">요금 보기</Button>
                </div>
              </div>
              <figure className="hero-media media aspect-4/3"><Screen /></figure>
            </section>
            <p className="text-center text-sm text-text-hint">이미 2,000개가 넘는 팀이 쓰고 있습니다</p>
            <ul className="logo-cloud" aria-label="고객사">
              {LOGOS.map((n) => <li key={n}><Logo name={n} /></li>)}
            </ul>
          </div>
        </Example>

        <Example
          title="넓은 비교표"
          description="좁은 화면에서 넘치는 표는 .table-wrap 안에 둡니다. 가로로 스크롤되는 틀이라 tabIndex={0}·role=&quot;region&quot;·이름을 주어 키보드로도 스크롤되게 합니다. 숫자 칸은 table-num."
          stage="fill"
          code={`<div className="table-wrap" tabIndex={0} role="region" aria-label="요금제 비교">
  <table className="table table-hover">
    <caption>요금제마다 포함된 것</caption>
    <thead>
      <tr><th scope="col">기본 기능</th><th scope="col">무료</th>…</tr>
    </thead>
    <tbody>
      <tr><th scope="row">프로젝트</th><td>3개</td>…</tr>
    </tbody>
    <tfoot>
      <tr><th scope="row">월 요금</th><td className="table-num">₩0</td>…</tr>
    </tfoot>
  </table>
</div>`}
        >
          <div className="table-wrap" tabIndex={0} role="region" aria-label="요금제 비교">
            <table className="table table-hover" style={{ minWidth: 560 }}>
              <caption className="px-4 pt-3">요금제마다 포함된 것</caption>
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
          title="제목 위 라벨"
          description=".eyebrow는 강조색 작은 라벨(라틴 문자는 대문자). eyebrow-pill은 알약 모양이고, 링크로 써서 새 소식으로 보낼 수 있습니다. 안의 svg는 16px."
          code={`<p className="eyebrow">Features</p>
<p className="eyebrow eyebrow-pill">새 기능 · 0.4</p>
<a className="eyebrow eyebrow-pill" href="/changelog"><SparklesIcon />일정 자동 정리가 나왔습니다</a>`}
        >
          <div className="flex flex-wrap items-center justify-center gap-4">
            <p className="eyebrow">Features</p>
            <p className="eyebrow eyebrow-pill">새 기능 · 0.4</p>
            <a className="eyebrow eyebrow-pill" href="#/landing">{I.sparkles}일정 자동 정리가 나왔습니다</a>
          </div>
        </Example>

        <Example
          title="장식 배경"
          description="어느 블록에나 붙습니다. 위 가운데에서 흐려지는 격자·점과 강조색 빛. 테마와 강조색을 따르고 강제 색상에서는 사라집니다. 크기는 --bg-size, 흐려지는 모양은 --bg-mask."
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

      <Props description="모두 CSS 클래스입니다. 타입 칸에는 붙이는 요소(또는 수식어가 붙는 블록)를 적었습니다. 글자 크기는 유틸리티 text-hero·text-headline·text-lead(화면 너비에 따라 커짐)와 text-balance·text-pretty로 맞춥니다.">
        <PropsTable
          title="레이아웃과 글자"
          rows={[
            { name: ".container", type: "div · section", description: "가운데 정렬, 최대 폭 1200px과 좌우 여백 16px(640px부터 24px, 1024px부터 32px). Tailwind의 같은 이름과 겹칩니다." },
            { name: ".container-sm | md | lg | full", type: ".container", description: "최대 폭 720·960·1440px 또는 100%. 직접 정하려면 --container-w." },
            { name: ".section", type: "section", description: "띠 위아래 간격(화면에 따라 56→96px)." },
            { name: ".section-sm | lg", type: ".section", description: "더 좁은(32→56px)·더 넓은(72→144px) 간격." },
            { name: ".section-header", type: "div", description: "가운데 정렬된 띠 머리(최대 720px): .eyebrow + .section-title + .section-description." },
            { name: ".section-header-start", type: ".section-header", description: "머리를 시작 쪽에 붙입니다." },
            { name: ".eyebrow", type: "p · a", description: "제목 위 작은 강조색 라벨. 라틴 문자는 대문자로." },
            { name: ".eyebrow-pill", type: ".eyebrow", description: "부드러운 강조색 알약. a라면 hover에 진해집니다." },
          ]}
        />
        <PropsTable
          title="블록"
          rows={[
            { name: ".hero", type: "section", description: "가운데 정렬 히어로. 안에 .hero-content(.eyebrow + .hero-title + .hero-lead + .hero-actions)와 .hero-media. 폰에서는 버튼이 한 줄씩 꽉 찹니다." },
            { name: ".hero-split", type: ".hero", description: "1024px부터 글(시작 쪽)과 미디어(끝 쪽)를 나란히, 그 아래는 글 먼저 쌓습니다." },
            { name: ".feature-grid", type: "ul · div", description: "기능 격자. 수식어가 없으면 맞는 만큼의 열." },
            { name: ".feature-grid-2 | 3 | 4", type: ".feature-grid", description: "폰 1열, 640px부터 2열, 1024px부터 3·4열." },
            { name: ".feature", type: "li · div", description: "기능 하나: .icon-tile + .feature-title + .feature-description." },
            { name: ".feature-card", type: ".feature", description: "테두리 있는 면 위에 둡니다." },
            { name: ".icon-tile", type: "span", description: "안의 svg를 절반 크기로 맞추는 40px 강조색 타일." },
            { name: ".icon-tile-sm | lg | solid", type: ".icon-tile", description: "32px·48px, 또는 강조색으로 채움." },
            { name: ".bento", type: "div", description: "크기가 다른 카드 격자: 폰 1열, 640px부터 2열, 1024px부터 4열. 행은 200px 이상, 빈칸은 채웁니다(dense)." },
            { name: ".bento-3", type: ".bento", description: "넓은 화면에서 3열." },
            { name: ".bento-cell", type: "article · div", description: "카드: .bento-cell-title, .bento-cell-description, 아래로 밀리는 .bento-cell-media." },
            { name: ".bento-wide | tall | lg", type: ".bento-cell", description: "두 칸 너비·두 줄 높이·둘 다. 자리가 있는 너비(640px부터)에서만." },
            { name: ".bento-cell-accent", type: ".bento-cell", description: "부드러운 강조색 면." },
            { name: ".cta-band", type: "div · section", description: "마무리 행동 유도 띠: .cta-band-content(.cta-band-title + .cta-band-description) + .cta-band-actions." },
            { name: ".cta-band-split", type: ".cta-band", description: "768px부터 버튼을 글 옆에." },
            { name: ".cta-band-accent", type: ".cta-band", description: "강조색으로 채우고 글자와 버튼을 반전(primary는 흰 알약)." },
            { name: ".logo-cloud", type: "ul", description: "로고 줄: 28px 높이, 힌트 색, 이미지는 흑백. 링크면 hover에 색이 돌아옵니다." },
            { name: ".logo-cloud-start", type: ".logo-cloud", description: "시작 쪽 정렬." },
            { name: ".media", type: "figure · div", description: "둥근 틀에 꽉 차는 img·video·iframe과 가장자리 선. 비율은 aspect-video|square|4/3|3/2 유틸리티." },
            { name: ".media-contain | elevated", type: ".media", description: "잘라내지 않고 맞춤, 또는 떠 있는 그림자." },
          ]}
        />
        <PropsTable
          title="표와 배경"
          rows={[
            { name: ".table", type: "table", description: "정적 표(비교표, props 표): 행 사이 선, 힌트 색 머리, 시작 쪽 정렬. 정렬·선택이 필요하면 DataTable." },
            { name: ".table-zebra | hover | compact", type: ".table", description: "번갈아 칠한 행, 포인터 아래 행 강조, 촘촘한 칸." },
            { name: ".table-num", type: "th · td", description: "숫자 칸: 끝 쪽 정렬, 고정폭 숫자, 줄바꿈 없음." },
            { name: ".table-wrap", type: "div", description: "넓은 표의 가로 스크롤 틀. tabIndex={0}, role=\"region\", 이름을 함께." },
            { name: ".bg-grid | bg-dots", type: "아무 블록", description: "위 가운데에서 흐려지는 격자·점 무늬(뒤에 깔린 가상 요소)." },
            { name: ".bg-glow", type: "아무 블록", description: "위에서 번지는 강조색 빛. 격자·점과 함께 쓸 수 있습니다." },
          ]}
        />
        <PropsTable
          title="CSS 변수"
          rows={[
            { name: "--container-w", type: "<length>", default: "1200px", description: ".container의 내용 폭." },
            { name: "--bento-row / --bento-cols", type: "<length> / <integer>", default: "200px / 4", description: "벤토 행의 최소 높이, 넓은 화면의 열 수." },
            { name: "--icon-tile", type: "<length>", default: "40px", description: "아이콘 타일 한 변." },
            { name: "--logo-h", type: "<length>", default: "28px", description: "로고 높이." },
            { name: "--bg-size", type: "<length>", default: "40px(격자) / 20px(점)", description: "무늬 한 칸의 크기." },
            { name: "--bg-mask", type: "<image>", description: "무늬가 흐려지는 모양(mask-image). 기본은 위 가운데 타원." },
            { name: "--table-pad-y / --table-pad-x", type: "<length>", default: "10px / 12px", description: "표 칸 여백(compact는 6px / 8px)." },
          ]}
        />
      </Props>
    </>
  );
}
