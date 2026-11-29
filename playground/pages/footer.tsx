import { Footer } from "../../src/react/footer";

export const title = "Footer";

const columns = [
  { title: "제품", links: ["기능", "요금", "변경 기록", "로드맵"] },
  { title: "자료", links: ["문서", "가이드", "블로그", "고객 사례"] },
  { title: "회사", links: ["소개", "채용", "보도 자료"] },
  { title: "지원", links: ["도움말 센터", "서비스 상태", "문의하기"] },
];

export default function FooterPage() {
  return (
    <div className="grid gap-8">
      <header className="grid max-w-3xl gap-1">
        <h1 className="text-display font-semibold">Footer</h1>
        <p className="text-text-hint">
          사이트 바닥글: <code className="font-mono">&lt;footer&gt;</code> 안에 브랜드 소개와 제목 붙은 링크 열(각 열이 그 제목으로 이름 붙은 <code className="font-mono">nav</code>), 아래 줄에 저작권과 약관.
          열은 120px 이상으로 줄바꿈되어 폰에서는 두 개씩 놓입니다.
        </p>
      </header>

      <div className="rounded-lg border bg-surface">
        <Footer data-testid="footer" className="border-0">
          <Footer.Columns>
            <div className="footer-brand" data-testid="footer-brand">
              <span className="text-title font-bold text-text">스트라텀</span>
              <p>팀의 일정, 파일, 결제를 한곳에서. 작은 팀부터 큰 조직까지.</p>
            </div>
            {columns.map((c) => (
              <Footer.Column key={c.title} title={c.title} links={c.links.map((label) => ({ label, href: "#footer" }))} data-testid={`col-${c.title}`} />
            ))}
          </Footer.Columns>
          <Footer.Bottom data-testid="footer-bottom">
            <p>© 2026 스트라텀. 모든 권리 보유.</p>
            <nav aria-label="약관">
              <ul className="footer-legal">
                <li><a href="#footer">이용약관</a></li>
                <li><a href="#footer">개인정보 처리방침</a></li>
                <li><a href="#footer">쿠키 설정</a></li>
              </ul>
            </nav>
          </Footer.Bottom>
        </Footer>
      </div>
    </div>
  );
}
