import { useState } from "react";
import { Button, TopNav, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Mark } from "../lib/mock";

const controls = {
  sticky: ctl.bool("sticky", true, { description: "스크롤해도 위에 붙어 있습니다. 미리보기 틀을 스크롤해 보세요." }),
  blur: ctl.bool("blur", true, { description: "페이지가 밑으로 지나가면 반투명·흐림(창 스크롤 기준)." }),
  collapse: ctl.radio("collapse", ["sm", "md", "lg"], "md", { description: "이 너비(640·768·1024px) 아래에서 링크가 메뉴 버튼으로 접힙니다. 창 너비 기준입니다." }),
  size: ctl.select("size", ["sm", "md", "default", "lg", "full"], "default"),
  mark: ctl.bool("Brand mark", true),
  group: ctl.bool("TopNav.Group", true, { description: "묶은 링크를 Menu로." }),
  actions: ctl.bool("TopNav.Actions", true),
  menuFooter: ctl.bool("menuFooter", true, { description: "서랍 아래 버튼." }),
};

const sections = ["기능", "요금", "고객 사례", "보안"];

export default function TopNavPage() {
  const [page, setPage] = useState("기능");
  const link = (name: string) => (
    <TopNav.Link key={name} href="#/topnav" current={page === name} onClick={(e) => { e.preventDefault(); setPage(name); }}>{name}</TopNav.Link>
  );
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description="미리보기는 높이가 정해진 틀이라 그 안에서 스크롤됩니다. 서랍은 창을 collapse 너비보다 좁히면(또는 폰에서) 보입니다."
        render={(v) => (
          <div className="overflow-y-auto rounded-lg border bg-bg" style={{ height: 340 }} tabIndex={0} role="region" aria-label="TopNav 미리보기">
            <TopNav
              sticky={v.sticky}
              blur={v.blur}
              collapse={v.collapse}
              size={v.size}
              label="미리보기 메뉴"
              menuFooter={v.menuFooter ? <Button href="#/topnav" block>무료로 시작</Button> : undefined}
              onNavigate={(href) => toast(`메뉴에서 고른 곳: ${href}`)}
            >
              <TopNav.Brand href="#/topnav" mark={v.mark ? <Mark /> : undefined}>스트라텀</TopNav.Brand>
              <TopNav.Links>
                {link("기능")}
                {link("요금")}
                {v.group && (
                  <TopNav.Group label="자료">
                    <TopNav.Link href="/docs">문서</TopNav.Link>
                    <TopNav.Link href="/guides">가이드</TopNav.Link>
                    <TopNav.Link href="/blog">블로그</TopNav.Link>
                  </TopNav.Group>
                )}
                {link("고객 사례")}
              </TopNav.Links>
              {v.actions && (
                <TopNav.Actions>
                  <Button href="#/topnav" variant="transparent" size="sm" className="max-sm:hidden">로그인</Button>
                  <Button href="#/topnav" size="sm">시작하기</Button>
                </TopNav.Actions>
              )}
            </TopNav>
            <div className="grid gap-4 p-4">
              {sections.map((s) => (
                <section key={s} className="grid gap-2 rounded-lg border bg-surface p-4" aria-label={s}>
                  <h2 className="font-semibold">{s}</h2>
                  <p className="text-sm text-text-hint">스크롤해도 막대는 위에 붙은 채 남습니다. 일정, 파일, 결제, 알림을 한곳에서 관리하세요.</p>
                  <div className="h-10 rounded-md bg-accent-soft" />
                </section>
              ))}
            </div>
          </div>
        )}
        code={(v) => snippet(["TopNav", "Button"], jsx("TopNav", {
          sticky: v.sticky ? undefined : raw("false"), blur: v.blur ? undefined : raw("false"), collapse: unless(v.collapse, "md"), size: unless(v.size, "default"),
          menuFooter: v.menuFooter ? raw(`<Button href="/signup" block>무료로 시작</Button>`) : undefined,
        }, [
          jsx("TopNav.Brand", { href: "/", mark: v.mark ? raw("<Logo />") : undefined }, "스트라텀"),
          jsx("TopNav.Links", {}, [
            `<TopNav.Link href="/features" current>기능</TopNav.Link>`,
            `<TopNav.Link href="/pricing">요금</TopNav.Link>`,
            v.group && jsx("TopNav.Group", { label: "자료" }, [
              `<TopNav.Link href="/docs">문서</TopNav.Link>`,
              `<TopNav.Link href="/guides">가이드</TopNav.Link>`,
              `<TopNav.Link href="/blog">블로그</TopNav.Link>`,
            ]),
            `<TopNav.Link href="/customers">고객 사례</TopNav.Link>`,
          ]),
          v.actions && jsx("TopNav.Actions", {}, [
            `<Button href="/login" variant="transparent" size="sm" className="max-sm:hidden">로그인</Button>`,
            `<Button href="/signup" size="sm">시작하기</Button>`,
          ]),
        ]))}
      />

      <Examples>
        <Example
          title="라우터 링크"
          description="renderLink를 주면 막대·서랍·브랜드의 모든 링크를 앱 라우터의 링크 컴포넌트로 그립니다. 묶음(Group) 항목은 메뉴 항목(버튼)이라 onNavigate로 이동합니다."
          stage="fill"
          code={`import { Link, useNavigate } from "react-router";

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
</TopNav>`}
        >
          <TopNav
            sticky={false}
            label="라우터 예시 메뉴"
            className="rounded-lg border"
            renderLink={({ href, onClick, ...props }) => (
              <a {...props} href={href} onClick={(e) => { onClick?.(e); e.preventDefault(); toast(`라우터로 이동: ${href}`); }} />
            )}
            onNavigate={(href) => toast(`라우터로 이동: ${href}`)}
          >
            <TopNav.Brand href="/">스트라텀</TopNav.Brand>
            <TopNav.Links>
              <TopNav.Link href="/features" current>기능</TopNav.Link>
              <TopNav.Group label="자료">
                <TopNav.Link href="/docs">문서</TopNav.Link>
                <TopNav.Link href="/blog">블로그</TopNav.Link>
              </TopNav.Group>
            </TopNav.Links>
          </TopNav>
        </Example>

        <Example
          title="문서 사이트의 붙지 않는 막대"
          description="sticky={false}·blur={false}면 페이지와 함께 스크롤되는 불투명 막대입니다. 링크가 많으면 collapse=&quot;lg&quot;로 더 일찍 접습니다."
          stage="fill"
          code={`<TopNav label="문서 메뉴" sticky={false} blur={false} collapse="lg" size="full" menuTitle="문서" menuLabel="문서 메뉴 열기">
  <TopNav.Brand>문서</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/docs" current>시작하기</TopNav.Link>
    <TopNav.Link href="/docs/components">컴포넌트</TopNav.Link>
    <TopNav.Link href="/docs/tokens">토큰</TopNav.Link>
  </TopNav.Links>
</TopNav>`}
        >
          <TopNav label="문서 메뉴" sticky={false} blur={false} collapse="lg" size="full" menuTitle="문서" menuLabel="문서 메뉴 열기" className="rounded-lg border">
            <TopNav.Brand>문서</TopNav.Brand>
            <TopNav.Links>
              <TopNav.Link href="#/topnav" current onClick={(e) => e.preventDefault()}>시작하기</TopNav.Link>
              <TopNav.Link href="#/topnav" onClick={(e) => e.preventDefault()}>컴포넌트</TopNav.Link>
              <TopNav.Link href="#/topnav" onClick={(e) => e.preventDefault()}>토큰</TopNav.Link>
            </TopNav.Links>
          </TopNav>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="TopNav"
          note="<header>의 속성도 받습니다. 자식은 TopNav.Brand, TopNav.Links, TopNav.Actions 순서. TopNav.Links는 직접 자식이어야 좁은 화면의 서랍에 같은 링크가 다시 그려집니다."
          rows={[
            { name: "label", type: "string", default: '"주 메뉴"', description: "링크 nav 랜드마크의 이름(막대와 서랍)." },
            { name: "sticky", type: "boolean", default: "true", description: "페이지 위에 붙습니다(z-index --z-sticky). false면 함께 스크롤됩니다." },
            { name: "blur", type: "boolean", default: "true", description: "페이지가 밑으로 지나가면(data-scrolled) 반투명·흐림. false면 불투명. 어느 쪽이든 그때 아래 선이 생깁니다." },
            { name: "collapse", type: '"sm" | "md" | "lg"', default: '"md"', description: "이 너비(640·768·1024px) 아래에서 링크가 메뉴 버튼 + Drawer로 접힙니다. CSS 미디어 쿼리라 서버 렌더와 일치합니다." },
            { name: "size", type: '"sm" | "md" | "default" | "lg" | "full"', default: '"default"', description: "내용 폭(.container 크기: 720·960·1200·1440px·100%)." },
            { name: "menuLabel", type: "string", default: '"메뉴 열기"', description: "메뉴 버튼의 이름." },
            { name: "menuTitle", type: "ReactNode", default: '"메뉴"', description: "서랍 제목." },
            { name: "menuFooter", type: "ReactNode", description: "서랍 아래쪽 내용(로그인·가입 버튼)." },
            { name: "open / defaultOpen", type: "boolean", default: "false", description: "서랍 열림(제어·비제어). 접히는 너비보다 넓어지면 닫힙니다." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "서랍이 열리고 닫힐 때." },
            { name: "renderLink", type: "(props: ComponentProps<\"a\"> & { href: string }) => ReactElement", description: "모든 링크(막대·서랍·브랜드)를 라우터 링크로 그립니다." },
            { name: "onNavigate", type: "(href: string) => void", default: "location.assign(href)", description: "TopNav.Group 메뉴에서 고른 링크로 이동합니다(메뉴 항목은 버튼)." },
          ]}
        />
        <PropsTable
          title="TopNav.Brand"
          note="<a>의 속성도 받습니다."
          rows={[
            { name: "href", type: "string", description: "보통 홈. 없으면 링크가 아닌 글자입니다." },
            { name: "mark", type: "ReactNode", description: "이름 앞 작은 표시(svg, img, 글자 하나). 28px 강조색 타일에 들어갑니다." },
          ]}
        />
        <PropsTable
          title="TopNav.Link"
          note="<a>의 속성도 받습니다. TopNav.Links는 <ul>의 속성을 받는 링크 목록(nav 안)입니다. 서랍 안의 링크를 누르면 서랍이 닫힙니다."
          rows={[
            { name: "href", type: "string", required: true, description: "이동할 곳." },
            { name: "current", type: "boolean", description: "지금 페이지: aria-current=\"page\", 글자색과 막대 아래 강조선." },
          ]}
        />
        <PropsTable
          title="TopNav.Group"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: "막대에서는 메뉴 버튼의 글자, 서랍에서는 링크 묶음의 머리." },
            { name: "children", type: "ReactNode", required: true, description: "TopNav.Link들. 하나라도 current면 버튼이 현재 표시를 받습니다." },
            { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: "메뉴를 버튼의 어느 가장자리에 맞출지." },
          ]}
        />
        <PropsTable
          title="TopNav.Actions"
          note="<div>의 속성을 받습니다. 좁은 화면에서도 막대에 남아 메뉴 버튼 앞에 놓입니다(폰에서 숨길 것은 max-sm:hidden)."
          rows={[{ name: "children", type: "ReactNode", description: "로그인·시작하기 같은 버튼." }]}
        />
      </Props>
    </>
  );
}
