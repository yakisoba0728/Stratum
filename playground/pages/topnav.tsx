import { useState } from "react";
import { Button } from "../../src/react/button";
import { TopNav } from "../../src/react/topnav";

export const title = "TopNav";

const Mark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" />
  </svg>
);

const sections = ["기능", "요금", "고객 사례", "보안", "변경 기록", "채용"];

export default function TopNavPage() {
  // The demo links all point at this page; the one last followed is the current one.
  const [page, setPage] = useState("기능");
  const [went, setWent] = useState("");
  const link = (name: string) => (
    <TopNav.Link href="#topnav" current={page === name} onClick={() => setPage(name)}>{name}</TopNav.Link>
  );
  return (
    <div className="grid gap-8">
      <header className="grid max-w-3xl gap-1">
        <h1 className="text-display font-semibold">TopNav</h1>
        <p className="text-text-hint">
          사이트 위쪽 막대: 브랜드·링크·동작. 위에 붙고(--z-sticky), 페이지가 밑으로 지나가면 반투명·흐림과 아래 선이 생깁니다(data-scrolled).
          768px 아래에서는 링크가 메뉴 버튼으로 접히고 같은 링크가 서랍(Drawer)에 열립니다. 묶은 링크는 Menu로.
        </p>
      </header>

      <div data-testid="site">
        <TopNav
          data-testid="topnav"
          menuFooter={<Button href="#topnav" block>무료로 시작</Button>}
          onNavigate={(href) => setWent(href)}
        >
          <TopNav.Brand href="#topnav" mark={<Mark />}>스트라텀</TopNav.Brand>
          <TopNav.Links>
            {link("기능")}
            {link("요금")}
            <TopNav.Group label="자료">
              <TopNav.Link href="/docs">문서</TopNav.Link>
              <TopNav.Link href="/guides">가이드</TopNav.Link>
              <TopNav.Link href="/blog">블로그</TopNav.Link>
            </TopNav.Group>
            {link("고객 사례")}
          </TopNav.Links>
          <TopNav.Actions>
            <Button href="#topnav" variant="transparent" className="max-sm:hidden">로그인</Button>
            <Button href="#topnav" size="sm">시작하기</Button>
          </TopNav.Actions>
        </TopNav>
        <p className="mt-4 text-sm text-text-hint" data-testid="went" aria-live="polite">{went ? `메뉴에서 고른 곳: ${went}` : "자료 메뉴에서 고르면 여기 표시됩니다."}</p>
        <div className="grid gap-6 py-8">
          {sections.map((s) => (
            <section key={s} className="grid gap-2 rounded-lg border bg-surface p-6" aria-label={s}>
              <h2 className="text-title font-semibold">{s}</h2>
              <p className="text-text-hint">페이지를 스크롤하면 막대가 위에 붙은 채 남고, 밑으로 지나가는 내용이 흐리게 비칩니다. 일정, 파일, 결제, 알림을 한곳에서 관리하세요.</p>
              <div className="h-16 rounded-md bg-accent-soft" />
            </section>
          ))}
        </div>
      </div>

      <section className="grid gap-3" aria-labelledby="tn-plain">
        <h2 id="tn-plain" className="text-title font-semibold">붙지 않는 불투명 막대, lg에서 접힘</h2>
        <TopNav label="문서 메뉴" sticky={false} blur={false} collapse="lg" size="full" menuTitle="문서" menuLabel="문서 메뉴 열기" data-testid="topnav-plain" className="rounded-lg border">
          <TopNav.Brand>문서</TopNav.Brand>
          <TopNav.Links>
            <TopNav.Link href="#topnav" current>시작하기</TopNav.Link>
            <TopNav.Link href="#topnav">컴포넌트</TopNav.Link>
            <TopNav.Link href="#topnav">토큰</TopNav.Link>
          </TopNav.Links>
        </TopNav>
      </section>
    </div>
  );
}
