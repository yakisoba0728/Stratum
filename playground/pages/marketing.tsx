import type { CSSProperties, ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Reveal } from "../../src/react/reveal";

// A Latin title, like the component pages: the list sorts in Korean order and "시작하기" must stay first.
export const title = "Marketing blocks";

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  calendar: icon(<><path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" /></>),
  file: icon(<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></>),
  bell: icon(<><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></>),
  card: icon(<><rect width="20" height="14" x="2" y="5" rx="2" /><path d="M2 10h20" /></>),
  users: icon(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  shield: icon(<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />),
  spark: icon(<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z" />),
  arrow: icon(<><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>),
};

/** A stand-in screenshot drawn with tokens: an app window with a sidebar and rows. */
function Screen() {
  return (
    <div className="grid h-full w-full grid-cols-4 bg-surface" aria-hidden>
      <div className="col-span-1 grid content-start gap-2 border-r bg-surface-1 p-3">
        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-4 rounded-sm ${i === 1 ? "bg-accent-soft" : "bg-surface-3"}`} />)}
      </div>
      <div className="col-span-3 grid content-start gap-3 p-4">
        <span className="h-5 w-full max-w-xs rounded-sm bg-surface-3" />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-8 rounded-md border bg-surface-1" />)}
      </div>
    </div>
  );
}

const logos = ["누리랩", "한빛", "온다", "모아", "가람", "바로"];

export default function MarketingPage() {
  return (
    <div className="grid gap-16">
      <header className="grid max-w-3xl gap-1">
        <h1 className="text-display font-semibold">마케팅 블록</h1>
        <p className="text-text-hint">
          랜딩 페이지용 CSS 패턴: <code className="font-mono">.container</code>, <code className="font-mono">.section</code>, <code className="font-mono">.hero</code>,{" "}
          <code className="font-mono">.feature-grid</code>, <code className="font-mono">.bento</code>, <code className="font-mono">.cta-band</code>, <code className="font-mono">.logo-cloud</code>,{" "}
          <code className="font-mono">.media</code>, <code className="font-mono">.table</code>, 장식 배경과 스크롤 나타남(<code className="font-mono">Reveal</code>).
        </p>
      </header>

      {/* Hero, centred: grid pattern and glow behind it. */}
      <section className="hero container bg-grid bg-glow" aria-labelledby="mk-hero" data-testid="hero">
        <div className="hero-content">
          <a className="eyebrow eyebrow-pill" href="#marketing" data-testid="eyebrow">{I.spark}새 기능 · 일정 자동 정리</a>
          <h2 id="mk-hero" className="hero-title" data-testid="hero-title">팀의 일정과 파일을 한곳에서</h2>
          <p className="hero-lead" data-testid="hero-lead">회의, 마감, 공유 문서를 따로 찾지 마세요. 필요한 것이 필요한 순간에 보이도록 정리해 드립니다.</p>
          <div className="hero-actions" data-testid="hero-actions">
            <Button href="#marketing" icon={I.arrow}>무료로 시작하기</Button>
            <Button href="#marketing" variant="secondary">데모 보기</Button>
          </div>
        </div>
        <div className="hero-media">
          <div className="media media-elevated aspect-video" data-testid="hero-media"><Screen /></div>
        </div>
      </section>

      {/* Hero, split. */}
      <section className="hero hero-split container" aria-labelledby="mk-split" data-testid="hero-split">
        <div className="hero-content">
          <p className="eyebrow">결제</p>
          <h2 id="mk-split" className="hero-title">영수증은 알아서 모입니다</h2>
          <p className="hero-lead">카드 결제 내역과 영수증을 자동으로 맞춰, 월말 정산을 몇 분 만에 끝냅니다.</p>
          <div className="hero-actions">
            <Button href="#marketing">시작하기</Button>
            <Button href="#marketing" variant="transparent">요금 보기</Button>
          </div>
        </div>
        <figure className="hero-media media aspect-4/3" data-testid="split-media"><Screen /></figure>
      </section>

      {/* Logo cloud. */}
      <section className="section section-sm container" aria-labelledby="mk-logos">
        <p id="mk-logos" className="mb-6 text-center text-sm text-text-hint">이미 2,000개가 넘는 팀이 쓰고 있습니다</p>
        <ul className="logo-cloud" data-testid="logos">
          {logos.map((name) => (
            <li key={name}>
              <svg viewBox="0 0 120 28" role="img" aria-label={name}>
                <circle cx="14" cy="14" r="10" fill="currentColor" />
                <text x="32" y="20" fontSize="16" fontWeight="700" fill="currentColor">{name}</text>
              </svg>
            </li>
          ))}
        </ul>
      </section>

      {/* Features. */}
      <section className="section container" aria-labelledby="mk-features">
        <div className="section-header">
          <p className="eyebrow">기능</p>
          <h2 id="mk-features" className="section-title text-balance">작게 시작해서 팀 전체로</h2>
          <p className="section-description">혼자 쓰는 메모부터 수십 명이 함께 보는 일정까지, 같은 도구로 이어집니다.</p>
        </div>
        <Reveal stagger as="ul" className="feature-grid feature-grid-3 list-none p-0 m-0" data-testid="features">
          {[
            [I.calendar, "일정 자동 정리", "겹치는 회의를 찾아 비어 있는 시간을 제안합니다."],
            [I.file, "파일 한곳에", "메일, 메신저, 드라이브에 흩어진 파일을 프로젝트별로 모읍니다."],
            [I.bell, "필요한 알림만", "멘션과 마감만 알리고, 나머지는 하루 한 번 요약합니다."],
            [I.card, "결제와 영수증", "카드 내역과 영수증을 맞춰 정산을 끝냅니다."],
            [I.users, "팀원 초대", "링크 하나로 초대하고, 프로젝트마다 권한을 나눕니다."],
            [I.shield, "안전한 보관", "모든 파일은 암호화되어 보관되고, 기록이 남습니다."],
          ].map(([ic, t, d], i) => (
            <li key={i} className="feature">
              <span className="icon-tile" data-testid={i === 0 ? "icon-tile" : undefined}>{ic}</span>
              <h3 className="feature-title">{t}</h3>
              <p className="feature-description">{d}</p>
            </li>
          ))}
        </Reveal>
      </section>

      {/* Bento. */}
      <section className="section container" aria-labelledby="mk-bento">
        <div className="section-header section-header-start">
          <h2 id="mk-bento" className="section-title">한눈에 보는 작업 공간</h2>
        </div>
        <Reveal stagger className="bento" data-testid="bento">
          <article className="bento-cell bento-lg" data-testid="bento-lg">
            <span className="icon-tile icon-tile-sm">{I.calendar}</span>
            <h3 className="bento-cell-title">이번 주 일정</h3>
            <p className="bento-cell-description">팀 전체의 회의와 마감을 한 화면에서 봅니다.</p>
            <div className="bento-cell-media media aspect-video"><Screen /></div>
          </article>
          <article className="bento-cell bento-wide" data-testid="bento-wide">
            <h3 className="bento-cell-title">공유 문서</h3>
            <p className="bento-cell-description">링크 하나로 외부 협력사와도 문서를 나눕니다.</p>
          </article>
          <article className="bento-cell bento-cell-accent" data-testid="bento-cell">
            <h3 className="bento-cell-title">99.9%</h3>
            <p className="bento-cell-description">지난 12개월 가동률</p>
          </article>
          <article className="bento-cell">
            <h3 className="bento-cell-title">한국어 검색</h3>
            <p className="bento-cell-description">초성만 쳐도 찾습니다.</p>
          </article>
          <article className="bento-cell bento-tall" data-testid="bento-tall">
            <h3 className="bento-cell-title">알림 요약</h3>
            <p className="bento-cell-description">하루 한 번, 놓친 것만 모아 드립니다.</p>
          </article>
          <article className="bento-cell bento-wide">
            <h3 className="bento-cell-title">결제 내역</h3>
            <p className="bento-cell-description">영수증과 카드 내역을 자동으로 맞춥니다.</p>
          </article>
        </Reveal>
      </section>

      {/* Comparison table. */}
      <section className="section container container-md" aria-labelledby="mk-table">
        <div className="section-header">
          <h2 id="mk-table" className="section-title">요금제 비교</h2>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="요금제 비교 표">
          <table className="table table-zebra table-hover" data-testid="table">
            <thead>
              <tr><th scope="col">기능</th><th scope="col">무료</th><th scope="col">팀</th><th scope="col" className="table-num">기업</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">프로젝트</th><td>3개</td><td>무제한</td><td className="table-num">무제한</td></tr>
              <tr><th scope="row">저장 공간</th><td>5GB</td><td>100GB</td><td className="table-num">1TB</td></tr>
              <tr><th scope="row">팀 공유</th><td>—</td><td><svg className="size-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg><span className="sr-only">포함</span></td><td className="table-num">포함</td></tr>
              <tr><th scope="row">감사 기록</th><td>—</td><td>—</td><td className="table-num">1년</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CTA bands. */}
      <section className="container grid gap-6" aria-label="행동 유도">
        <div className="cta-band" data-testid="cta">
          <div className="cta-band-content">
            <h2 className="cta-band-title">오늘 바로 시작해 보세요</h2>
            <p className="cta-band-description">카드 등록 없이 14일 동안 모든 기능을 써 볼 수 있습니다.</p>
          </div>
          <div className="cta-band-actions">
            <Button href="#marketing">무료로 시작하기</Button>
            <Button href="#marketing" variant="secondary">영업팀에 문의</Button>
          </div>
        </div>
        <div className="cta-band cta-band-accent cta-band-split bg-dots" data-testid="cta-accent">
          <div className="cta-band-content">
            <p className="eyebrow">팀 요금제</p>
            <h2 className="cta-band-title">팀 전체가 같은 화면을 봅니다</h2>
            <p className="cta-band-description">5명까지는 첫 달 무료입니다.</p>
          </div>
          <div className="cta-band-actions">
            <Button href="#marketing" data-testid="cta-accent-primary">팀 만들기</Button>
            <Button href="#marketing" variant="secondary">자세히</Button>
          </div>
        </div>
      </section>

      {/* Reveal, one block at a time, with a manual stagger. */}
      <section className="section container" aria-labelledby="mk-reveal">
        <div className="section-header">
          <h2 id="mk-reveal" className="section-title">스크롤하면 나타납니다</h2>
          <p className="section-description">첫 화면 아래에 있던 블록만 숨겼다가, 화면에 들어오면 한 번 떠오릅니다. 동작 줄이기에서는 처음부터 보입니다.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {["가볍게", "차례로", "한 번만"].map((t, i) => (
            <Reveal key={t} className="feature feature-card" style={{ "--reveal-i": i } as CSSProperties} data-testid={`reveal-${i}`}>
              <h3 className="feature-title">{t}</h3>
              <p className="feature-description">opacity와 작은 이동만, --reveal-stagger 간격으로.</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Media at the top of a bento cell: .bento-cell-top. */}
      <section className="container grid gap-3" aria-labelledby="mk-top">
        <h2 id="mk-top" className="text-title font-semibold">벤토 칸의 미디어 위치</h2>
        <p className="text-sm text-text-hint">기본은 미디어가 칸 아래에 붙고, <code className="font-mono">.bento-cell-top</code>은 글 바로 아래에 둡니다.</p>
        <div className="bento bento-3" data-testid="bento-top">
          <article className="bento-cell" data-testid="bento-bottom-cell">
            <h3 className="bento-cell-title">파일 공유</h3>
            <div className="bento-cell-media"><div className="h-16 rounded-md bg-accent-soft" /></div>
          </article>
          <article className="bento-cell bento-cell-top" data-testid="bento-top-cell">
            <h3 className="bento-cell-title">알림 묶음</h3>
            <div className="bento-cell-media"><div className="h-16 rounded-md bg-accent-soft" /></div>
          </article>
          <article className="bento-cell">
            <h3 className="bento-cell-title">결제 예약</h3>
            <p className="bento-cell-description">정해진 날에 자동으로 보냅니다.</p>
          </article>
        </div>
      </section>

      {/* The same blocks in a narrow frame on a wide screen: they follow the frame (a query container), not the window. */}
      <section className="container grid gap-3" aria-labelledby="mk-frame">
        <h2 id="mk-frame" className="text-title font-semibold">좁은 틀 안의 블록 (컨테이너 쿼리)</h2>
        <p className="text-sm text-text-hint">
          틀에 <code className="font-mono">container-type: inline-size</code>를 주면 블록이 화면이 아니라 틀의 폭을 따릅니다. <code className="font-mono">.section</code>은 처음부터 컨테이너입니다.
        </p>
        <div className="rounded-lg border bg-surface-1 p-4" style={{ containerType: "inline-size", width: 520, maxWidth: "100%" }} data-testid="frame">
          <div className="grid gap-6">
            <ul className="feature-grid feature-grid-3 list-none p-0 m-0" data-testid="frame-features">
              {[["일정", I.calendar], ["파일", I.file], ["알림", I.bell]].map(([t, ic]) => (
                <li key={t as string} className="feature">
                  <span className="icon-tile icon-tile-sm">{ic}</span>
                  <h3 className="feature-title">{t}</h3>
                </li>
              ))}
            </ul>
            <div className="bento" data-testid="frame-bento">
              <article className="bento-cell bento-wide"><h3 className="bento-cell-title">공유 문서</h3></article>
              <article className="bento-cell"><h3 className="bento-cell-title">검색</h3></article>
              <article className="bento-cell"><h3 className="bento-cell-title">결제</h3></article>
            </div>
            <div className="cta-band cta-band-split" data-testid="frame-cta">
              <div className="cta-band-content"><h3 className="cta-band-title">지금 시작하세요</h3></div>
              <div className="cta-band-actions"><Button href="#marketing">무료로 시작</Button></div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
