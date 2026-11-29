import type { ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Footer } from "../../src/react/footer";
import { PricingTable } from "../../src/react/pricing";
import { Reveal } from "../../src/react/reveal";
import { Testimonial } from "../../src/react/testimonial";
import { TopNav } from "../../src/react/topnav";

// A Latin title, like the component pages: the list sorts in Korean order and "시작하기" must stay first.
export const title = "Landing (조합)";

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  mark: icon(<><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></>),
  calendar: icon(<><path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" /></>),
  file: icon(<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></>),
  bell: icon(<><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></>),
  arrow: icon(<><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>),
};

/** A stand-in product screenshot drawn with tokens. */
const Screen = () => (
  <div className="grid h-full w-full grid-cols-4 bg-surface" aria-hidden>
    <div className="col-span-1 grid content-start gap-2 border-r bg-surface-1 p-3">
      {[0, 1, 2, 3].map((i) => <span key={i} className={`h-4 rounded-sm ${i === 0 ? "bg-accent-soft" : "bg-surface-3"}`} />)}
    </div>
    <div className="col-span-3 grid content-start gap-3 p-4">
      <span className="h-5 w-full max-w-xs rounded-sm bg-surface-3" />
      {[0, 1, 2, 3].map((i) => <span key={i} className="h-8 rounded-md border bg-surface-1" />)}
    </div>
  </div>
);

export default function LandingPage() {
  const here = "#landing";
  return (
    <div data-testid="landing">
      <TopNav menuFooter={<Button href={here} block>무료로 시작</Button>}>
        <TopNav.Brand href={here} mark={I.mark}>스트라텀</TopNav.Brand>
        <TopNav.Links>
          <TopNav.Link href={here} current>제품</TopNav.Link>
          <TopNav.Link href={here}>요금</TopNav.Link>
          <TopNav.Link href={here}>고객 사례</TopNav.Link>
        </TopNav.Links>
        <TopNav.Actions>
          <Button href={here} variant="transparent" className="max-sm:hidden">로그인</Button>
          <Button href={here} size="sm">시작하기</Button>
        </TopNav.Actions>
      </TopNav>

      <section className="hero container bg-grid bg-glow" aria-labelledby="ld-hero">
        <div className="hero-content">
          <a className="eyebrow eyebrow-pill" href={here}>새 기능 · 일정 자동 정리</a>
          <h1 id="ld-hero" className="hero-title">팀의 일정과 파일을 한곳에서</h1>
          <p className="hero-lead">회의, 마감, 공유 문서를 따로 찾지 마세요. 필요한 것이 필요한 순간에 보이도록 정리해 드립니다.</p>
          <div className="hero-actions">
            <Button href={here} icon={I.arrow}>무료로 시작하기</Button>
            <Button href={here} variant="secondary">데모 보기</Button>
          </div>
        </div>
        <div className="hero-media"><div className="media media-elevated aspect-video"><Screen /></div></div>
      </section>

      <section className="section container" aria-labelledby="ld-features">
        <div className="section-header">
          <p className="eyebrow">기능</p>
          <h2 id="ld-features" className="section-title">작게 시작해서 팀 전체로</h2>
        </div>
        <Reveal stagger as="ul" className="feature-grid feature-grid-3 m-0 list-none p-0">
          {[[I.calendar, "일정 자동 정리", "겹치는 회의를 찾아 비어 있는 시간을 제안합니다."], [I.file, "파일 한곳에", "흩어진 파일을 프로젝트별로 모읍니다."], [I.bell, "필요한 알림만", "멘션과 마감만 알리고 나머지는 요약합니다."]].map(([ic, t, d], i) => (
            <li key={i} className="feature feature-card">
              <span className="icon-tile">{ic}</span>
              <h3 className="feature-title">{t}</h3>
              <p className="feature-description">{d}</p>
            </li>
          ))}
        </Reveal>
      </section>

      <section className="section container" aria-labelledby="ld-quotes">
        <div className="section-header"><h2 id="ld-quotes" className="section-title">팀들이 하는 말</h2></div>
        <Reveal stagger className="testimonial-grid">
          <Testimonial quote="회의 일정을 맞추느라 메신저를 뒤지던 시간이 사라졌어요." author="김하나" role="디자인 리드, 누리랩" avatar />
          <Testimonial quote="영수증 정리가 월말 행사였는데, 지금은 확인만 합니다." author="이도윤" role="재무 담당, 한빛" avatar />
          <Testimonial quote="외부 협력사와 파일을 나눌 때 권한을 프로젝트마다 나눌 수 있어 안심이 됩니다." author="박서준" role="PM, 온다" avatar />
        </Reveal>
      </section>

      <section className="section container" aria-labelledby="ld-pricing">
        <div className="section-header"><h2 id="ld-pricing" className="section-title">요금</h2></div>
        <Reveal>
          <PricingTable defaultBilling="monthly">
            <PricingTable.Plan name="무료" price="₩0" features={["프로젝트 3개", { label: "팀원 초대", included: false }]} cta={<Button href={here} variant="secondary">시작하기</Button>} />
            <PricingTable.Plan name="팀" price={{ monthly: "₩12,000", yearly: "₩120,000" }} highlighted features={["무제한 프로젝트", "팀원 초대"]} cta={<Button href={here}>14일 무료 체험</Button>} />
            <PricingTable.Plan name="기업" price={{ monthly: "₩29,000", yearly: "₩290,000" }} features={["감사 기록 1년", "전담 지원"]} cta={<Button href={here} variant="secondary">문의</Button>} />
          </PricingTable>
        </Reveal>
      </section>

      <section className="section container" aria-label="시작하기">
        <Reveal className="cta-band cta-band-accent cta-band-split">
          <div className="cta-band-content">
            <h2 className="cta-band-title">오늘 바로 시작해 보세요</h2>
            <p className="cta-band-description">카드 등록 없이 14일 동안 모든 기능을 써 볼 수 있습니다.</p>
          </div>
          <div className="cta-band-actions"><Button href={here}>무료로 시작하기</Button></div>
        </Reveal>
      </section>

      <Footer>
        <Footer.Columns>
          <div className="footer-brand"><span className="text-title font-bold text-text">스트라텀</span><p>팀의 일정, 파일, 결제를 한곳에서.</p></div>
          <Footer.Column title="제품" links={[{ label: "기능", href: here }, { label: "요금", href: here }]} />
          <Footer.Column title="회사" links={[{ label: "소개", href: here }, { label: "채용", href: here }]} />
          <Footer.Column title="지원" links={[{ label: "도움말", href: here }, { label: "문의", href: here }]} />
        </Footer.Columns>
        <Footer.Bottom><p>© 2026 스트라텀</p></Footer.Bottom>
      </Footer>
    </div>
  );
}
