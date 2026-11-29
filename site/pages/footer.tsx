import { Footer } from "@yakihyuk0728/stratum-ui";
import { indent, jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Mark } from "../lib/mock";

const columns = [
  { title: "제품", links: ["기능", "요금", "변경 기록", "로드맵"], slugs: ["/features", "/pricing"] },
  { title: "자료", links: ["문서", "가이드", "블로그"], slugs: ["/docs", "/guides"] },
  { title: "회사", links: ["소개", "채용", "보도 자료"], slugs: ["/about", "/careers"] },
  { title: "지원", links: ["도움말 센터", "서비스 상태", "문의하기"], slugs: ["/help", "/status"] },
];

const controls = {
  size: ctl.select("size", ["sm", "md", "default", "lg", "full"], "default"),
  brand: ctl.bool(".footer-brand", true, { description: "로고와 한 줄 소개를 첫 열에." }),
  count: ctl.radio("열 수", ["2", "3", "4"], "3"),
  level: ctl.radio("level", ["2", "3", "4"], "2", { description: "열 제목의 제목 수준." }),
  bottom: ctl.bool("Footer.Bottom", true),
};

const Brand = () => (
  <div className="footer-brand">
    <span className="flex items-center gap-2 text-title font-bold text-text">
      <span className="icon-tile icon-tile-sm icon-tile-solid"><Mark /></span>스트라텀
    </span>
    <p>팀의 일정, 파일, 결제를 한곳에서. 작은 팀부터 큰 조직까지.</p>
  </div>
);

const Legal = () => (
  <Footer.Bottom>
    <p>© 2026 스트라텀. 모든 권리 보유.</p>
    <nav aria-label="약관">
      <ul className="footer-legal">
        <li><a href="#/footer">이용약관</a></li>
        <li><a href="#/footer">개인정보 처리방침</a></li>
      </ul>
    </nav>
  </Footer.Bottom>
);

export default function FooterPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        render={(v) => (
          <div className="overflow-hidden rounded-lg border bg-bg">
            <Footer size={v.size} className="border-0">
              <Footer.Columns>
                {v.brand && <Brand />}
                {columns.slice(0, Number(v.count)).map((c) => (
                  <Footer.Column key={c.title} title={c.title} level={Number(v.level) as 2 | 3 | 4} links={c.links.map((label) => ({ label, href: "#/footer" }))} />
                ))}
              </Footer.Columns>
              {v.bottom && <Legal />}
            </Footer>
          </div>
        )}
        code={(v) => snippet(["Footer"], jsx("Footer", { size: unless(v.size, "default") }, [
          jsx("Footer.Columns", {}, [
            v.brand && `<div className="footer-brand">\n  <Logo />\n  <p>팀의 일정, 파일, 결제를 한곳에서.</p>\n</div>`,
            ...columns.slice(0, Number(v.count)).map((c) => jsx("Footer.Column", {
              title: c.title, level: v.level === "2" ? undefined : Number(v.level),
              links: raw(`[\n${indent([...c.slugs.map((href, i) => `{ label: "${c.links[i]}", href: "${href}" },`), "// …"].join("\n"))}\n]`),
            })),
          ]),
          v.bottom && `<Footer.Bottom>
  <p>© 2026 스트라텀. 모든 권리 보유.</p>
  <nav aria-label="약관">
    <ul className="footer-legal">
      <li><a href="/terms">이용약관</a></li>
      <li><a href="/privacy">개인정보 처리방침</a></li>
    </ul>
  </nav>
</Footer.Bottom>`,
        ]))}
      />

      <Examples>
        <Example
          title="링크를 자식으로"
          description="links 배열 대신(또는 뒤에) Footer.Link를 자식으로 둘 수 있습니다. 새 창으로 여는 링크처럼 속성이 필요할 때 편합니다. 지금 페이지는 aria-current=&quot;page&quot;로 표시됩니다."
          stage="fill"
          code={`<Footer size="md">
  <Footer.Columns>
    <Footer.Column title="개발자">
      <Footer.Link href="/docs" aria-current="page">문서</Footer.Link>
      <Footer.Link href="https://github.com/…" target="_blank" rel="noreferrer">GitHub</Footer.Link>
    </Footer.Column>
    <Footer.Column title="커뮤니티" links={[{ label: "포럼", href: "/forum" }]}>
      <Footer.Link href="/discord">디스코드</Footer.Link>
    </Footer.Column>
  </Footer.Columns>
</Footer>`}
        >
          <div className="overflow-hidden rounded-lg border bg-bg">
            <Footer size="md" className="border-0">
              <Footer.Columns>
                <Footer.Column title="개발자">
                  <Footer.Link href="#/footer" aria-current="page">문서</Footer.Link>
                  <Footer.Link href="https://github.com/yakisoba0728/Stratum" target="_blank" rel="noreferrer">GitHub</Footer.Link>
                </Footer.Column>
                <Footer.Column title="커뮤니티" links={[{ label: "포럼", href: "#/footer" }]}>
                  <Footer.Link href="#/footer">디스코드</Footer.Link>
                </Footer.Column>
              </Footer.Columns>
            </Footer>
          </div>
        </Example>

        <Example
          title="아래 줄만"
          description="열 없이 저작권과 약관만 두는 짧은 바닥글. Footer.Bottom은 위에 가는 선을 두고 양쪽으로 벌립니다(좁으면 줄바꿈)."
          stage="fill"
          code={`<Footer size="full">
  <Footer.Bottom>
    <p>© 2026 스트라텀</p>
    <nav aria-label="약관">
      <ul className="footer-legal">
        <li><a href="/terms">이용약관</a></li>
        <li><a href="/privacy">개인정보 처리방침</a></li>
      </ul>
    </nav>
  </Footer.Bottom>
</Footer>`}
        >
          <div className="overflow-hidden rounded-lg border bg-bg">
            <Footer size="full" className="border-0"><Legal /></Footer>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Footer"
          note="<footer>의 속성도 받습니다. <main>·<article>·<section> 밖에 두면 페이지의 contentinfo 랜드마크가 됩니다."
          rows={[
            { name: "size", type: '"sm" | "md" | "default" | "lg" | "full"', default: '"default"', description: "내용 폭(.container 크기: 720·960·1200·1440px·100%)." },
          ]}
        />
        <PropsTable
          title="Footer.Column"
          note="<nav>의 속성도 받습니다. 제목이 그 nav 랜드마크의 이름이 됩니다. 열은 120px 이상(.footer-brand는 그 두 배)으로 줄바꿈되어 폰에서는 두 개씩 놓입니다."
          rows={[
            { name: "title", type: "ReactNode", required: true, description: "열 제목." },
            { name: "links", type: "FooterLinkItem[]", description: "{ label, href, props? } 목록. props는 target·rel 같은 <a> 속성. children(Footer.Link)은 그 뒤에 붙습니다." },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "2", description: "열 제목의 제목 수준(페이지 개요에 맞춰)." },
          ]}
        />
        <PropsTable
          title="Footer.Columns · Footer.Link · Footer.Bottom"
          rows={[
            { name: "Footer.Columns", type: "ComponentProps<\"div\">", description: "열들이 놓이는 줄. 첫 자식으로 <div className=\"footer-brand\">(로고와 소개)를 둘 수 있습니다." },
            { name: "Footer.Link", type: "ComponentProps<\"a\">", description: "열 안의 링크 하나(목록 항목). 힌트 색, hover에 본문색과 밑줄." },
            { name: "Footer.Bottom", type: "ComponentProps<\"div\">", description: "가는 선 아래 줄: 한쪽에 저작권, 다른 쪽에 약관(ul.footer-legal)이나 테마 전환." },
          ]}
        />
      </Props>
    </>
  );
}
