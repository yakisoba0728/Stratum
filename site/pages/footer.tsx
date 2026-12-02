import { Footer } from "@yakihyuk0728/stratum-ui";
import { indent, jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Mark } from "../lib/mock";

const columns = tr([
  { title: "제품", links: ["기능", "요금", "변경 기록", "로드맵"], slugs: ["/features", "/pricing"] },
  { title: "자료", links: ["문서", "가이드", "블로그"], slugs: ["/docs", "/guides"] },
  { title: "회사", links: ["소개", "채용", "보도 자료"], slugs: ["/about", "/careers"] },
  { title: "지원", links: ["도움말 센터", "서비스 상태", "문의하기"], slugs: ["/help", "/status"] },
], [
  { title: "Product", links: ["Features", "Pricing", "Changelog", "Roadmap"], slugs: ["/features", "/pricing"] },
  { title: "Resources", links: ["Docs", "Guides", "Blog"], slugs: ["/docs", "/guides"] },
  { title: "Company", links: ["About", "Careers", "Press"], slugs: ["/about", "/careers"] },
  { title: "Support", links: ["Help center", "Status", "Contact us"], slugs: ["/help", "/status"] },
]);

const BRAND = tr("스트라텀", "Stratum");
const TAGLINE = tr("팀의 일정, 파일, 결제를 한곳에서.", "Your team's schedule, files and billing in one place.");
const TERMS = tr("이용약관", "Terms");
const PRIVACY = tr("개인정보 처리방침", "Privacy");
const LEGAL = tr("약관", "Legal");

const controls = {
  size: ctl.select("size", ["sm", "md", "default", "lg", "full"], "default"),
  brand: ctl.bool(".footer-brand", true, { description: tr("로고와 한 줄 소개를 첫 열에.", "A logo and one-line intro in the first column.") }),
  count: ctl.radio(tr("열 수", "Columns"), ["2", "3", "4"], "3"),
  level: ctl.radio("level", ["2", "3", "4"], "2", { description: tr("열 제목의 제목 수준.", "The heading level of column titles.") }),
  bottom: ctl.bool("Footer.Bottom", true),
};

const Brand = () => (
  <div className="footer-brand">
    <span className="flex items-center gap-2 text-title font-bold text-text">
      <span className="icon-tile icon-tile-sm icon-tile-solid"><Mark /></span>{BRAND}
    </span>
    <p>{tr("팀의 일정, 파일, 결제를 한곳에서. 작은 팀부터 큰 조직까지.", "Your team's schedule, files and billing in one place. For small teams and large orgs alike.")}</p>
  </div>
);

const Legal = () => (
  <Footer.Bottom>
    <p>{tr("© 2026 스트라텀. 모든 권리 보유.", "© 2026 Stratum. All rights reserved.")}</p>
    <nav aria-label={LEGAL}>
      <ul className="footer-legal">
        <li><a href="#/footer">{TERMS}</a></li>
        <li><a href="#/footer">{PRIVACY}</a></li>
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
            v.brand && `<div className="footer-brand">\n  <Logo />\n  <p>${TAGLINE}</p>\n</div>`,
            ...columns.slice(0, Number(v.count)).map((c) => jsx("Footer.Column", {
              title: c.title, level: v.level === "2" ? undefined : Number(v.level),
              links: raw(`[\n${indent([...c.slugs.map((href, i) => `{ label: "${c.links[i]}", href: "${href}" },`), "// …"].join("\n"))}\n]`),
            })),
          ]),
          v.bottom && `<Footer.Bottom>
  <p>${tr("© 2026 스트라텀. 모든 권리 보유.", "© 2026 Stratum. All rights reserved.")}</p>
  <nav aria-label="${LEGAL}">
    <ul className="footer-legal">
      <li><a href="/terms">${TERMS}</a></li>
      <li><a href="/privacy">${PRIVACY}</a></li>
    </ul>
  </nav>
</Footer.Bottom>`,
        ]))}
      />

      <Examples>
        <Example
          title={tr("링크를 자식으로", "Links as children")}
          description={tr("속성이 필요한 링크는 Footer.Link 자식으로 둡니다.", "Links that need attributes go in as Footer.Link children.")}
          stage="fill"
          code={tr(`<Footer size="md">
  <Footer.Columns>
    <Footer.Column title="개발자">
      <Footer.Link href="/docs" aria-current="page">문서</Footer.Link>
      <Footer.Link href="https://github.com/…" target="_blank" rel="noreferrer">GitHub</Footer.Link>
    </Footer.Column>
    <Footer.Column title="커뮤니티" links={[{ label: "포럼", href: "/forum" }]}>
      <Footer.Link href="/discord">디스코드</Footer.Link>
    </Footer.Column>
  </Footer.Columns>
</Footer>`, `<Footer size="md">
  <Footer.Columns>
    <Footer.Column title="Developers">
      <Footer.Link href="/docs" aria-current="page">Docs</Footer.Link>
      <Footer.Link href="https://github.com/…" target="_blank" rel="noreferrer">GitHub</Footer.Link>
    </Footer.Column>
    <Footer.Column title="Community" links={[{ label: "Forum", href: "/forum" }]}>
      <Footer.Link href="/discord">Discord</Footer.Link>
    </Footer.Column>
  </Footer.Columns>
</Footer>`)}
        >
          <div className="overflow-hidden rounded-lg border bg-bg">
            <Footer size="md" className="border-0">
              <Footer.Columns>
                <Footer.Column title={tr("개발자", "Developers")}>
                  <Footer.Link href="#/footer" aria-current="page">{tr("문서", "Docs")}</Footer.Link>
                  <Footer.Link href="https://github.com/yakisoba0728/Stratum" target="_blank" rel="noreferrer">GitHub</Footer.Link>
                </Footer.Column>
                <Footer.Column title={tr("커뮤니티", "Community")} links={[{ label: tr("포럼", "Forum"), href: "#/footer" }]}>
                  <Footer.Link href="#/footer">{tr("디스코드", "Discord")}</Footer.Link>
                </Footer.Column>
              </Footer.Columns>
            </Footer>
          </div>
        </Example>

        <Example
          title={tr("아래 줄만", "Bottom row only")}
          description={tr("열 없이 저작권과 약관만 두는 짧은 바닥글.", "A short footer with just the copyright and legal links.")}
          stage="fill"
          code={`<Footer size="full">
  <Footer.Bottom>
    <p>© 2026 ${BRAND}</p>
    <nav aria-label="${LEGAL}">
      <ul className="footer-legal">
        <li><a href="/terms">${TERMS}</a></li>
        <li><a href="/privacy">${PRIVACY}</a></li>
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
          note={tr("<footer> 속성을 받습니다. <main>이나 <section> 밖에 두면 contentinfo 랜드마크가 됩니다.", "Takes <footer> attributes. Outside <main> or <section>, it's the contentinfo landmark.")}
          rows={[
            { name: "size", type: '"sm" | "md" | "default" | "lg" | "full"', default: '"default"', description: tr("내용 폭(.container 크기: 720·960·1200·1440px·100%).", "Content width (.container sizes: 720, 960, 1200, 1440px, 100%).") },
          ]}
        />
        <PropsTable
          title="Footer.Column"
          note={tr("<nav> 속성을 받고 제목이 nav의 이름이 됩니다. 열은 최소 120px라 폰에서는 두 개씩 놓입니다.", "Takes <nav> attributes; the title names the nav. Columns are at least 120px, so phones show two per row.")}
          rows={[
            { name: "title", type: "ReactNode", required: true, description: tr("열 제목.", "The column title.") },
            { name: "links", type: "FooterLinkItem[]", description: tr("{ label, href, props? } 목록. props는 <a> 속성. children은 그 뒤에 붙습니다.", "A list of { label, href, props? }; props are <a> attributes. children come after them.") },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "2", description: tr("열 제목의 제목 수준.", "The heading level of the title.") },
          ]}
        />
        <PropsTable
          title="Footer.Columns · Footer.Link · Footer.Bottom"
          rows={[
            { name: "Footer.Columns", type: "ComponentProps<\"div\">", description: tr("열들이 놓이는 줄. 첫 자식으로 <div className=\"footer-brand\">를 둘 수 있습니다.", "The row of columns. Can start with a <div className=\"footer-brand\">.") },
            { name: "Footer.Link", type: "ComponentProps<\"a\">", description: tr("열 안의 링크 하나(목록 항목).", "One link in a column (a list item).") },
            { name: "Footer.Bottom", type: "ComponentProps<\"div\">", description: tr("가는 선 아래 줄. 저작권과 약관(ul.footer-legal)을 양쪽에 둡니다.", "The row under a hairline: copyright on one side, legal links (ul.footer-legal) on the other.") },
          ]}
        />
      </Props>
    </>
  );
}
