import { useState } from "react";
import { Button, TopNav, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Mark } from "../lib/mock";
import { tr } from "../lib/i18n";

const controls = {
  sticky: ctl.bool("sticky", true, { description: tr("미리보기 틀을 스크롤해 보세요.", "Scroll the preview frame.") }),
  blur: ctl.bool("blur", true, { description: tr("페이지가 밑으로 지나가면 반투명·흐림(창 스크롤 기준).", "Translucent and blurred as the page scrolls under it (based on window scroll).") }),
  collapse: ctl.radio("collapse", ["sm", "md", "lg"], "md", { description: tr("이 너비 아래에서 링크가 메뉴로 접힙니다(창 너비 기준).", "Below this width, links collapse into a menu (based on window width).") }),
  size: ctl.select("size", ["sm", "md", "default", "lg", "full"], "default"),
  mark: ctl.bool("Brand mark", true),
  group: ctl.bool("TopNav.Group", true, { description: tr("묶은 링크를 Menu로.", "Grouped links in a Menu.") }),
  actions: ctl.bool("TopNav.Actions", true),
  menuFooter: ctl.bool("menuFooter", true, { description: tr("서랍 아래 버튼.", "Buttons at the bottom of the drawer.") }),
};

const sections = [tr("기능", "Features"), tr("요금", "Pricing"), tr("고객 사례", "Customers"), tr("보안", "Security")];

export default function TopNavPage() {
  const [page, setPage] = useState(tr("기능", "Features"));
  const link = (name: string) => (
    <TopNav.Link key={name} href="#/topnav" current={page === name} onClick={(e) => { e.preventDefault(); setPage(name); }}>{name}</TopNav.Link>
  );
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("서랍은 창을 collapse 너비보다 좁혀야 보입니다.", "The drawer appears only when the window is narrower than the collapse width.")}
        render={(v) => (
          <div className="overflow-y-auto rounded-lg border bg-bg" style={{ height: 340 }} tabIndex={0} role="region" aria-label={tr("TopNav 미리보기", "TopNav preview")}>
            <TopNav
              sticky={v.sticky}
              blur={v.blur}
              collapse={v.collapse}
              size={v.size}
              label={tr("미리보기 메뉴", "Preview menu")}
              menuFooter={v.menuFooter ? <Button href="#/topnav" block>{tr("무료로 시작", "Start for free")}</Button> : undefined}
              onNavigate={(href) => toast(tr(`메뉴에서 고른 곳: ${href}`, `Chosen from the menu: ${href}`))}
            >
              <TopNav.Brand href="#/topnav" mark={v.mark ? <Mark /> : undefined}>{tr("스트라텀", "Stratum")}</TopNav.Brand>
              <TopNav.Links>
                {link(tr("기능", "Features"))}
                {link(tr("요금", "Pricing"))}
                {v.group && (
                  <TopNav.Group label={tr("자료", "Resources")}>
                    <TopNav.Link href="/docs">{tr("문서", "Docs")}</TopNav.Link>
                    <TopNav.Link href="/guides">{tr("가이드", "Guides")}</TopNav.Link>
                    <TopNav.Link href="/blog">{tr("블로그", "Blog")}</TopNav.Link>
                  </TopNav.Group>
                )}
                {link(tr("고객 사례", "Customers"))}
              </TopNav.Links>
              {v.actions && (
                <TopNav.Actions>
                  <Button href="#/topnav" variant="transparent" size="sm" className="max-sm:hidden">{tr("로그인", "Log in")}</Button>
                  <Button href="#/topnav" size="sm">{tr("시작하기", "Get started")}</Button>
                </TopNav.Actions>
              )}
            </TopNav>
            <div className="grid gap-4 p-4">
              {sections.map((s) => (
                <section key={s} className="grid gap-2 rounded-lg border bg-surface p-4" aria-label={s}>
                  <h2 className="font-semibold">{s}</h2>
                  <p className="text-sm text-text-hint">{tr("스크롤해도 막대는 위에 붙은 채 남습니다. 일정, 파일, 결제, 알림을 한곳에서 관리하세요.", "The bar stays stuck to the top as you scroll. Manage schedules, files, billing and notifications in one place.")}</p>
                  <div className="h-10 rounded-md bg-accent-soft" />
                </section>
              ))}
            </div>
          </div>
        )}
        code={(v) => snippet(["TopNav", "Button"], jsx("TopNav", {
          sticky: v.sticky ? undefined : raw("false"), blur: v.blur ? undefined : raw("false"), collapse: unless(v.collapse, "md"), size: unless(v.size, "default"),
          menuFooter: v.menuFooter ? raw(tr(`<Button href="/signup" block>무료로 시작</Button>`, `<Button href="/signup" block>Start for free</Button>`)) : undefined,
        }, [
          jsx("TopNav.Brand", { href: "/", mark: v.mark ? raw("<Logo />") : undefined }, tr("스트라텀", "Stratum")),
          jsx("TopNav.Links", {}, [
            tr(`<TopNav.Link href="/features" current>기능</TopNav.Link>`, `<TopNav.Link href="/features" current>Features</TopNav.Link>`),
            tr(`<TopNav.Link href="/pricing">요금</TopNav.Link>`, `<TopNav.Link href="/pricing">Pricing</TopNav.Link>`),
            v.group && jsx("TopNav.Group", { label: tr("자료", "Resources") }, [
              tr(`<TopNav.Link href="/docs">문서</TopNav.Link>`, `<TopNav.Link href="/docs">Docs</TopNav.Link>`),
              tr(`<TopNav.Link href="/guides">가이드</TopNav.Link>`, `<TopNav.Link href="/guides">Guides</TopNav.Link>`),
              tr(`<TopNav.Link href="/blog">블로그</TopNav.Link>`, `<TopNav.Link href="/blog">Blog</TopNav.Link>`),
            ]),
            tr(`<TopNav.Link href="/customers">고객 사례</TopNav.Link>`, `<TopNav.Link href="/customers">Customers</TopNav.Link>`),
          ]),
          v.actions && jsx("TopNav.Actions", {}, [
            tr(`<Button href="/login" variant="transparent" size="sm" className="max-sm:hidden">로그인</Button>`, `<Button href="/login" variant="transparent" size="sm" className="max-sm:hidden">Log in</Button>`),
            tr(`<Button href="/signup" size="sm">시작하기</Button>`, `<Button href="/signup" size="sm">Get started</Button>`),
          ]),
        ]))}
      />

      <Examples>
        <Example
          title={tr("라우터 링크", "Router links")}
          description={tr("Group 항목은 버튼이라 renderLink 대신 onNavigate로 이동합니다.", "Group items are buttons, so they navigate through onNavigate instead of renderLink.")}
          stage="fill"
          code={tr(`import { Link, useNavigate } from "react-router";

const navigate = useNavigate();

<TopNav
  renderLink={({ href, ...props }) => <Link to={href} {...props} />}
  onNavigate={(href) => navigate(href)}
>
  <TopNav.Brand href="/">스트라텀</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/features" current={pathname === "/features"}>기능</TopNav.Link>
    <TopNav.Group label="자료">
      <TopNav.Link href="/docs">문서</TopNav.Link>
      <TopNav.Link href="/blog">블로그</TopNav.Link>
    </TopNav.Group>
  </TopNav.Links>
</TopNav>`, `import { Link, useNavigate } from "react-router";

const navigate = useNavigate();

<TopNav
  renderLink={({ href, ...props }) => <Link to={href} {...props} />}
  onNavigate={(href) => navigate(href)}
>
  <TopNav.Brand href="/">Stratum</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/features" current={pathname === "/features"}>Features</TopNav.Link>
    <TopNav.Group label="Resources">
      <TopNav.Link href="/docs">Docs</TopNav.Link>
      <TopNav.Link href="/blog">Blog</TopNav.Link>
    </TopNav.Group>
  </TopNav.Links>
</TopNav>`)}
        >
          <TopNav
            sticky={false}
            label={tr("라우터 예시 메뉴", "Router example menu")}
            className="rounded-lg border"
            renderLink={({ href, onClick, ...props }) => (
              <a {...props} href={href} onClick={(e) => { onClick?.(e); e.preventDefault(); toast(tr(`라우터로 이동: ${href}`, `Router navigates to ${href}`)); }} />
            )}
            onNavigate={(href) => toast(tr(`라우터로 이동: ${href}`, `Router navigates to ${href}`))}
          >
            <TopNav.Brand href="/">{tr("스트라텀", "Stratum")}</TopNav.Brand>
            <TopNav.Links>
              <TopNav.Link href="/features" current>{tr("기능", "Features")}</TopNav.Link>
              <TopNav.Group label={tr("자료", "Resources")}>
                <TopNav.Link href="/docs">{tr("문서", "Docs")}</TopNav.Link>
                <TopNav.Link href="/blog">{tr("블로그", "Blog")}</TopNav.Link>
              </TopNav.Group>
            </TopNav.Links>
          </TopNav>
        </Example>

        <Example
          title={tr("붙지 않는 막대", "A non-sticky bar")}
          description={tr("링크가 많으면 collapse=\"lg\"로 더 일찍 접습니다.", "With many links, collapse=\"lg\" folds them earlier.")}
          stage="fill"
          code={tr(`<TopNav label="문서 메뉴" sticky={false} blur={false} collapse="lg" size="full" menuTitle="문서" menuLabel="문서 메뉴 열기">
  <TopNav.Brand>문서</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/docs" current>시작하기</TopNav.Link>
    <TopNav.Link href="/docs/components">컴포넌트</TopNav.Link>
    <TopNav.Link href="/docs/tokens">토큰</TopNav.Link>
  </TopNav.Links>
</TopNav>`, `<TopNav label="Docs menu" sticky={false} blur={false} collapse="lg" size="full" menuTitle="Docs" menuLabel="Open docs menu">
  <TopNav.Brand>Docs</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/docs" current>Get started</TopNav.Link>
    <TopNav.Link href="/docs/components">Components</TopNav.Link>
    <TopNav.Link href="/docs/tokens">Tokens</TopNav.Link>
  </TopNav.Links>
</TopNav>`)}
        >
          <TopNav label={tr("문서 메뉴", "Docs menu")} sticky={false} blur={false} collapse="lg" size="full" menuTitle={tr("문서", "Docs")} menuLabel={tr("문서 메뉴 열기", "Open docs menu")} className="rounded-lg border">
            <TopNav.Brand>{tr("문서", "Docs")}</TopNav.Brand>
            <TopNav.Links>
              <TopNav.Link href="#/topnav" current onClick={(e) => e.preventDefault()}>{tr("시작하기", "Get started")}</TopNav.Link>
              <TopNav.Link href="#/topnav" onClick={(e) => e.preventDefault()}>{tr("컴포넌트", "Components")}</TopNav.Link>
              <TopNav.Link href="#/topnav" onClick={(e) => e.preventDefault()}>{tr("토큰", "Tokens")}</TopNav.Link>
            </TopNav.Links>
          </TopNav>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="TopNav"
          note={tr("<header>의 속성도 받습니다. TopNav.Links는 직접 자식이어야 서랍에도 그려집니다.", "Also accepts <header> props. TopNav.Links must be a direct child to render in the drawer too.")}
          rows={[
            { name: "label", type: "string", default: tr('"주 메뉴"', '"Main"'), description: tr("링크 nav 랜드마크의 이름(막대와 서랍).", "The name of the links' nav landmark (bar and drawer).") },
            { name: "sticky", type: "boolean", default: "true", description: tr("페이지 위에 붙습니다(z-index --z-sticky). false면 함께 스크롤됩니다.", "Sticks to the top of the page (z-index --z-sticky). false scrolls with the page.") },
            { name: "blur", type: "boolean", default: "true", description: tr("스크롤되면(data-scrolled) 반투명·흐림. false면 불투명.", "Translucent and blurred once scrolled (data-scrolled). false keeps it opaque.") },
            { name: "collapse", type: '"sm" | "md" | "lg"', default: '"md"', description: tr("이 너비(640·768·1024px) 아래에서 메뉴 버튼 + Drawer로 접힙니다.", "Below this width (640, 768, 1024px), collapses into a menu button + Drawer.") },
            { name: "size", type: '"sm" | "md" | "default" | "lg" | "full"', default: '"default"', description: tr("내용 폭(.container 크기: 720·960·1200·1440px·100%).", "Content width (.container sizes: 720, 960, 1200, 1440px, 100%).") },
            { name: "menuLabel", type: "string", default: tr('"메뉴 열기"', '"Open menu"'), description: tr("메뉴 버튼의 이름.", "The menu button's name.") },
            { name: "menuTitle", type: "ReactNode", default: tr('"메뉴"', '"Menu"'), description: tr("서랍 제목.", "The drawer's title.") },
            { name: "menuFooter", type: "ReactNode", description: tr("서랍 아래쪽 내용(로그인·가입 버튼).", "Content at the bottom of the drawer (log-in and sign-up buttons).") },
            { name: "open / defaultOpen", type: "boolean", default: "false", description: tr("서랍 열림(제어·비제어). 접히는 너비보다 넓어지면 닫힙니다.", "Whether the drawer is open (controlled or uncontrolled). Closes when the window grows past the collapse width.") },
            { name: "onOpenChange", type: "(open: boolean) => void", description: tr("서랍이 열리고 닫힐 때.", "Called when the drawer opens or closes.") },
            { name: "renderLink", type: "(props: ComponentProps<\"a\"> & { href: string }) => ReactElement", description: tr("모든 링크(막대·서랍·브랜드)를 라우터 링크로 그립니다.", "Renders every link (bar, drawer, brand) as a router link.") },
            { name: "onNavigate", type: "(href: string) => void", default: "location.assign(href)", description: tr("TopNav.Group 메뉴에서 고른 링크로 이동합니다(메뉴 항목은 버튼).", "Navigates to a link chosen from a TopNav.Group menu (menu items are buttons).") },
          ]}
        />
        <PropsTable
          title="TopNav.Brand"
          note={tr("<a>의 속성도 받습니다.", "Also accepts <a> props.")}
          rows={[
            { name: "href", type: "string", description: tr("보통 홈. 없으면 링크가 아닌 글자입니다.", "Usually home. Without it, it's plain text, not a link.") },
            { name: "mark", type: "ReactNode", description: tr("이름 앞 표시. 28px 강조색 타일에 들어갑니다.", "A mark before the name, set in a 28px accent tile.") },
          ]}
        />
        <PropsTable
          title="TopNav.Link"
          note={tr("<a>의 속성도 받습니다. TopNav.Links는 <ul>의 속성을 받습니다.", "Also accepts <a> props. TopNav.Links accepts <ul> props.")}
          rows={[
            { name: "href", type: "string", required: true, description: tr("이동할 곳.", "Where it goes.") },
            { name: "current", type: "boolean", description: tr("지금 페이지(aria-current=\"page\").", "The current page (aria-current=\"page\").") },
          ]}
        />
        <PropsTable
          title="TopNav.Group"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: tr("막대에서는 메뉴 버튼의 글자, 서랍에서는 링크 묶음의 머리.", "The menu button's text in the bar; the link group's heading in the drawer.") },
            { name: "children", type: "ReactNode", required: true, description: tr("TopNav.Link들. 하나라도 current면 버튼이 현재 표시를 받습니다.", "TopNav.Links. If any is current, the button is marked current.") },
            { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: tr("메뉴를 버튼의 어느 가장자리에 맞출지.", "Which edge of the button to align the menu with.") },
          ]}
        />
        <PropsTable
          title="TopNav.Actions"
          note={tr("<div>의 속성을 받습니다. 좁은 화면에서도 막대에 남습니다.", "Accepts <div> props. Stays in the bar on narrow screens.")}
          rows={[{ name: "children", type: "ReactNode", description: tr("로그인·시작하기 같은 버튼.", "Buttons like Log in and Get started.") }]}
        />
      </Props>
    </>
  );
}
