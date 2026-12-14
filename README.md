# Stratum

**한국어** · [English](README.en.md)

어떤 앱에나 쓰는 범용 UI 컴포넌트 라이브러리입니다. PgBase 관리자 UI의 디자인 규칙(토큰, 밀도, 모션)을 다듬어 만들었습니다.

- **CSS 파일 하나로 동작합니다.** 토큰, 최소 reset, 기본 스타일, 컴포넌트 클래스(`.btn`, `.dialog`, `.menu` …), 유틸리티 클래스가 `stratum.css` 하나에 들어 있습니다. 앱 쪽 빌드 단계는 필요 없습니다.
- **Tailwind 같은 쓰임새, 의존성은 없습니다.** `flex items-center gap-2`, `p-4`, `text-text-hint`, `bg-surface-2`, `rounded-md`, `md:grid-cols-2` 같은 유틸리티 클래스를 Stratum이 직접 제공합니다. 값은 Stratum 토큰입니다.
- **React 19 컴포넌트를 함께 제공합니다.** 접근성(역할·키보드·포커스)과 모션이 들어 있고, 모든 컴포넌트가 `prefers-reduced-motion`을 지킵니다.

**문서·탐색 사이트: https://yaki.kr/Stratum/** (모든 컴포넌트를 직접 만져 보고 코드를 복사할 수 있습니다)

> 상태: 0.6.0. 공개 npm에 `@yakihyuk0728/stratum-ui`로 올라가 있습니다(Apache-2.0, `stratum-ui`는 npm이 기존 `stratumui`와 비슷하다며 거부).

## 설치와 사용

```bash
npm install @yakihyuk0728/stratum-ui react react-dom
```

새 버전은 `package.json`의 `version`을 올려 커밋하고 같은 이름의 태그(`v0.6.1`)를 push하면 `.github/workflows/release.yml`이 점검을 거쳐 npm에 올립니다(저장소 비밀값 `NPM_TOKEN` 필요).

### CSS 불러오기

```css
/* app.css */
@import "@yakihyuk0728/stratum-ui/stratum.css"; /* 토큰 + 최소 reset + 기본 스타일 + 컴포넌트 + 유틸리티 */
```

JS에서 불러와도 됩니다(`import "@yakihyuk0728/stratum-ui/stratum.css";`). 배포되는 `stratum.css`는 `@import`가 하나도 없는 펼쳐진 파일입니다(맨 앞에 레이어 순서 선언, 토큰은 레이어 밖, 나머지는 `@layer stratum.* { … }` 블록). webpack 같은 번들러가 `@import … layer()`를 잘못 바꿔 스타일이 사라지는 일이 없습니다. 일부만 필요하면 따로 불러옵니다.

| 파일 | 내용 |
| --- | --- |
| `@yakihyuk0728/stratum-ui/stratum.css` | 전부 (아래 레이어 순서로 묶음) |
| `@yakihyuk0728/stratum-ui/tokens.css` | `:root` 토큰 변수만 |
| `@yakihyuk0728/stratum-ui/utilities.css` | 유틸리티 클래스만 (토큰 변수를 읽으므로 `tokens.css`와 함께) |

`tokens.css`+`utilities.css`만 쓰면 reset이 없어 `box-sizing`이 브라우저 기본(content-box)입니다. `p-4 w-full`처럼 쓸 때 크기가 `stratum.css`와 같으려면 앱 CSS에 한 줄을 둡니다: `*, ::before, ::after { box-sizing: border-box; }`.

### 유틸리티 클래스

이름은 Tailwind와 비슷하고, 값은 Stratum 토큰입니다. 전체 목록은 플레이그라운드의 "유틸리티" 페이지(`npm run dev`)에서 검색할 수 있습니다.

- **간격은 4px 격자:** `p-1` = 4px, `gap-2.5` = 10px. 단계는 0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16. `p px py pt pr pb pl ps pe`, `m mx my mt mr mb ml ms me`(+`-auto`; `ps pe ms me`는 줄의 시작·끝이라 오른쪽에서 왼쪽 글에서 뒤집힘), `gap gap-x gap-y`.
- **고정 크기도 4px 격자:** `h-*`, `w-*`, `min-h-*`, `min-w-*`의 단계는 4, 5, 6, 8, 10, 11, 12, 14, 15, 16(16·20·24·32·40·44·48·56·60·64px). 정사각형은 `size-4|5|6|8|10|12`.
- **색은 토큰 이름 그대로:** `text-*`, `bg-*`, `border-*` 뒤에 색 토큰 이름이 붙습니다. `text-text-hint`, `bg-surface-2`, `border-accent`, `bg-danger-soft`. 페이지·카드·회색 면 어디에 놓여도 보여야 하는 중립 채움(칩, 키캡, 개수)은 반투명 `bg-fill`(눌림·hover는 `bg-fill-strong`, 강조색은 `bg-accent-fill`)을 씁니다.
- **글자:** `text-xs|sm|base|md|title|display`(12·13·14·16·18·24px, 줄 높이 포함), `font-medium`, `font-mono`, `leading-4|5|6|7`(16·20·24·28px), `leading-none|tight`, `tracking-wide|wider`(0.025·0.05em), `underline`, `no-underline`, `truncate`, `text-ellipsis`, `list-none`, `list-disc|decimal` 등. 클래스가 붙은 `<ul>`·`<ol>`은 reset이 들여쓰기·위아래 여백·글머리표를 지웁니다(클래스 없는 본문 목록은 그대로). 글머리표가 필요하면 `list-disc pl-5`처럼 씁니다. 랜딩 페이지용 유동 크기 `text-hero|headline|lead`(화면 너비에 따라 40→64·28→40·18→20px, 줄 높이·자간 포함, 토큰 `--text-hero` 등)와 줄바꿈 `text-balance|pretty`.
- **모양:** `rounded-xs|sm|md|lg|full`, `shadow-1|2`, `border`(1px `--color-line`, 변마다 `border-t|r|b|l`), `border-dashed`, `ring`, `divide-y`. `border border-accent`처럼 색을 함께 주면 색이 이깁니다. `border-dashed`는 네 변 `border`와 함께 씁니다(reset이 테두리 두께를 0으로 두지 않아 한 변만 그은 요소에서는 나머지 변이 기본 두께로 보입니다).
- **겹치는 클래스는 좁은 쪽이 이깁니다(Tailwind와 같은 순서):** `m-auto mt-4`의 `mt-4`, `overflow-hidden overflow-y-auto`의 `overflow-y-auto`, `place-items-center items-start`의 `items-start`. 긴 낱말 줄바꿈은 `break-words`(`overflow-wrap: break-word`)이고, flex·grid 항목까지 줄어들게 하려면 `wrap-anywhere`(`anywhere`)를 씁니다.
- **`ring`과 `shadow-*`는 둘 다 `box-shadow`라 함께 쓰면 뒤에 생성된 `shadow-*`만 남습니다.** 둘 다 필요하면 자기 CSS에서 한 `box-shadow`로 합칩니다.
- **레이아웃:** `flex`, `grid`, `grid-cols-1…6|12`, `col-span-*`, `items-*`, `justify-*`, `justify-self-start|center|end`, `justify-items-start|center`, `place-items-center`, `content-start`, `w-full`, `max-w-xs…7xl`(320…1280px), `aspect-auto|square|video|4/3|3/2`, `size-*`, `relative`, `sticky`, `overflow-*`, `overscroll-contain`, `sr-only` 등.
- **반응형 접두사는 레이아웃 계열에만:** `sm:`(640px 이상), `md:`(768px 이상), `lg:`(1024px 이상), `xl:`(1280px 이상), `max-sm:`(640px 미만), `max-md:`(768px 미만). 붙는 클래스는 display, flex 방향·줄바꿈·늘이기, `items-*`·`justify-start|center|end|between`·`self-*`, `grid-cols-*`·`col-span-*`, `gap-*`, `p|px|py-0|2|3|4|6|8`, `w-full|auto`, `text-left|center|right`입니다.
- **없는 것:** 임의값(`p-[13px]`)과 상태 변형(`hover:`, `focus:`, `dark:`)은 없습니다. 모든 클래스가 파일에 미리 들어 있어(빌드·purge 없음) 이런 것은 만들 수 없습니다. 자기 CSS나 `style`로 씁니다. 상태는 컴포넌트 클래스가 이미 처리합니다.

### 레이어 순서

`stratum.css`는 `@layer stratum.reset, stratum.base, stratum.components, stratum.utilities` 순서로 묶습니다. 뒤가 이깁니다.

- 유틸리티가 컴포넌트 클래스를 이깁니다: `<button class="btn w-full">`의 `w-full`이 적용됩니다.
- 레이어 밖의 앱 CSS는 둘 다 이깁니다: 앱 CSS에서 `.btn { … }`을 쓰면 선택자 우선순위와 상관없이 Stratum을 덮어씁니다.

### 테마

색은 `light-dark()`와 `color-mix()` 식으로 남아 있어, `--color-accent` 하나만 바꾸면 hover·active·soft·포커스 고리·배경 tint가 함께 따라옵니다.

```css
/* stratum.css를 불러온 뒤에 둡니다. 토큰도 레이어 밖이라 같은 :root 선택자끼리는 나중 것이 이깁니다. */
:root { --color-accent: light-dark(#6a45c2, #b9a2f0); } /* 라이트, 다크 */
```

- 단색 하나만 줘도 되지만, 강조색 위 글자(`--color-accent-text`)가 라이트에서 흰색, 다크에서 거의 검정이라 두 테마에서 대비가 맞는 짝을 주는 것이 좋습니다.
- 테마는 기본으로 OS를 따르고, `<html data-theme="light">` 또는 `"dark"`로 고정합니다.
- 플레이그라운드의 "테마" 페이지에서 강조색을 바꿔 보며 실제 컴포넌트와 토큰 견본을 확인할 수 있습니다.

### 지원 브라우저

Chrome·Edge 123 이상, Safari 17.5 이상, Firefox 129 이상을 기준으로 만들고 시험합니다(Playwright의 Chromium·WebKit·Firefox).

- 색 토큰은 `light-dark()`(Chrome 123, Safari 17.5, Firefox 120)와 `color-mix()`로 되어 있어 이보다 낮은 브라우저에서는 색이 깨집니다.
- 오버레이는 `popover` 속성(Firefox 125, Safari 17)과 `<dialog>`를 씁니다.
- 등장 전환은 `@starting-style`(Chrome 117, Safari 17.5, Firefox 129)로 만들어, 그 아래에서는 전환 없이 바로 나타납니다.
- 일부 효과는 지원하는 엔진에서만 움직입니다: 닫히는 오버레이의 `overlay` 전환(Chromium, 아래 "알려진 한계"), `<details>` Accordion 높이(`interpolate-size`, Chromium).

### 동작 줄이기

OS의 "동작 줄이기"(`prefers-reduced-motion: reduce`)에서는 이동·확대 없이 바로 바뀌고, 떠 있는 패널(Popover·Menu·Tooltip·HoverCard)만 짧게 페이드합니다. 진행을 알리는 표시(스피너, 진행 막대)는 멈추지 않고 느리게 돕니다. 앱이나 시험에서 같은 상태를 켜려면 `<html data-motion="reduce">`를 둡니다.

이 규칙은 `stratum.base` 레이어의 `!important`라 레이어 밖의 앱 CSS로도 덮을 수 없습니다. 앱이 직접 만든 모션을 그대로 두어야 하는 요소(예: 자체 로딩 표시)에는 `data-motion-exempt`를 붙입니다. 그 요소와 안쪽 전체가 전역 규칙에서 빠집니다(이동 거리 토큰 `--rise` 등은 그 안에서도 0입니다). 동작을 줄이는 일은 그 요소의 CSS가 직접 맡습니다.

```html
<div class="my-loader" data-motion-exempt>…</div>
```

### 랜딩 페이지 블록

앱 화면뿐 아니라 소개·랜딩 페이지도 같은 토큰으로 만듭니다. 아래는 모두 CSS 클래스라 React 없이도 씁니다(움직임이 있는 `Reveal`만 스크립트가 필요합니다). 플레이그라운드의 "Marketing blocks"와 "Landing (조합)" 페이지에서 볼 수 있습니다.

| 클래스 | 내용 |
| --- | --- |
| `.container`(`-sm\|md\|lg\|full`) | 가운데 정렬, 최대 폭(기본 1200px, 720·960·1440px, 또는 `--container-w`)과 좌우 여백 16·24·32px(640·1024px부터) |
| `.section`(`-sm\|lg`), `.section-header`(`-start`) > `.section-title` + `.section-description` | 띠 사이 세로 간격(화면에 따라 56→96px), 띠 머리(가운데 또는 시작 쪽). `.section`은 inline-size 컨테이너(이름 `section`, 아래 "좁은 틀 안에서") |
| `.eyebrow`(`-pill`) | 제목 위 작은 강조색 라벨(라틴 문자는 대문자) |
| `.hero`(`.hero-split`) > `.hero-content`(> `.eyebrow` + `.hero-title` + `.hero-lead` + `.hero-actions`) + `.hero-media` | 가운데 정렬 히어로, 또는 1024px부터 글·미디어 나란히. 폰에서는 버튼이 한 줄씩 꽉 참 |
| `.feature-grid`(`-2\|3\|4`) > `.feature`(`.feature-card`) > `.icon-tile`(`-sm\|lg\|solid`) + `.feature-title` + `.feature-description` | 기능 격자(맞는 만큼 또는 고정 열 수), 안의 svg 크기를 맞추는 아이콘 타일 |
| `.bento`(`-3`) > `.bento-cell`(`.bento-wide\|tall\|lg`, `.bento-cell-accent`, `.bento-cell-top`) | 크기가 다른 카드 격자(1·2·4열), 자리가 있을 때만 두 칸 차지. `.bento-cell-media`는 칸 아래에 붙고, `.bento-cell-top` 칸에서는 글 바로 아래 |
| `.cta-band`(`-split\|accent`) > `.cta-band-content` + `.cta-band-actions` | 마무리 행동 유도 띠. `accent`는 강조색으로 채우고 버튼을 반전(다크 테마에서는 눈부시지 않게 짙은 강조색 혼합 + 글자색, 대비 7:1 이상) |
| `ul.logo-cloud` > `li` | 고객·협력사 로고 줄(28px, 힌트 색, 이미지는 흑백) |
| `.media`(`-contain\|elevated`) + `aspect-video\|square\|4/3` | 둥근 틀에 꽉 차는 이미지·동영상·iframe, 가장자리 선 |
| `.table`(`-zebra\|hover\|compact`), `.table-num`, `.table-wrap` | 정적 표(비교표, props 표). 넓으면 `.table-wrap`(가로 스크롤, `tabindex="0"`·`role="region"`·이름) |
| `.bg-grid`, `.bg-dots`, `.bg-glow` | 장식 배경: 위에서 흐려지는 격자·점, 부드러운 강조색 빛. 테마를 따르고 강제 색상에서는 사라짐(`--bg-size`, `--bg-mask`) |
| `.reveal`, `.reveal-group` | 스크롤 나타남. 스크립트가 `data-reveal="hidden"`을 붙인 것만 숨고 `"shown"`에서 떠오름(`--reveal-i`, `--reveal-stagger` 시차). `Reveal`·`useReveal`이 붙여 줌 |

```tsx
<TopNav menuFooter={<Button href="/signup" block>무료로 시작</Button>}>
  <TopNav.Brand href="/" mark={<Logo />}>스트라텀</TopNav.Brand>
  <TopNav.Links>
    <TopNav.Link href="/features" current>기능</TopNav.Link>
    <TopNav.Link href="/pricing">요금</TopNav.Link>
    <TopNav.Group label="자료"><TopNav.Link href="/docs">문서</TopNav.Link><TopNav.Link href="/blog">블로그</TopNav.Link></TopNav.Group>
  </TopNav.Links>
  <TopNav.Actions><Button href="/signup" size="sm">시작하기</Button></TopNav.Actions>
</TopNav>
<section className="hero container bg-grid bg-glow">
  <div className="hero-content">
    <p className="eyebrow">새 기능</p>
    <h1 className="hero-title">팀의 일정과 파일을 한곳에서</h1>
    <p className="hero-lead">필요한 것이 필요한 순간에 보이도록 정리해 드립니다.</p>
    <div className="hero-actions"><Button href="/signup">무료로 시작하기</Button></div>
  </div>
</section>
<Reveal stagger as="ul" className="feature-grid feature-grid-3 container">…</Reveal>
<PricingTable defaultBilling="monthly">
  <PricingTable.Plan name="팀" price={{ monthly: "₩12,000", yearly: "₩120,000" }} highlighted features={["무제한 프로젝트", { label: "감사 기록", included: false }]} cta={<Button href="/signup">시작하기</Button>} />
</PricingTable>
```

- `TopNav.Links`는 `TopNav`의 직접 자식이어야 합니다(좁은 화면의 서랍에 같은 링크를 다시 그립니다). 접히는 너비는 `collapse="sm|md|lg"`(기본 md, 768px)이고 기준은 화면 폭입니다. 틀·미리보기 안의 막대는 `collapseOn="container"`로 막대 자신의 폭을 따르게 합니다(`data-collapse-on="container"`, 막대가 inline-size 컨테이너가 됨). `TopNav.Group`의 항목은 메뉴 항목(버튼)이라 `onNavigate`(기본 `location.assign`)로 이동합니다.
- TopNav 배경은 `--topnav-bg`(기본 `--color-bg`)입니다. 흰 랜딩 페이지에 맞추려면 막대나 그 조상에 `--topnav-bg: var(--color-surface)`를 둡니다. 스크롤되면 같은 색의 80%로 비칩니다.
- `data-scrolled`는 페이지와 가장 가까운 스크롤 조상(overflow-y auto·scroll) 둘 다 따릅니다. 막대가 스크롤 영역 밖에 있으면(막대 아래의 본문 칸만 스크롤) `scrollTarget`에 그 요소나 ref를 줍니다.
- **좁은 틀 안에서(컨테이너 쿼리):** 블록의 열 수(`.hero-split`, `.feature-grid-2|3|4`, `.bento`, `.cta-band-split`, 폰의 세로 버튼)는 화면 폭 미디어 쿼리에 더해 가장 가까운 쿼리 컨테이너의 폭으로도 줄어듭니다. `.section`이 처음부터 컨테이너이고, 문서 미리보기·옆 칸처럼 다른 틀은 `container-type: inline-size`를 주면 됩니다. 줄어들기만 하므로 컨테이너가 없으면 예전과 같고, 기준은 화면 기준에서 `.container`의 좌우 여백을 뺀 값(960·720·592px)이라 전체 폭 `.section.container` 안에서는 같은 화면 폭에서 바뀝니다. `.logo-cloud`는 원래 자기 폭으로 줄바꿈합니다.
  - 주의: inline-size 컨테이너는 내용으로 폭을 정하지 않으므로, 내용 폭에 맞추는 부모(inline-block, float, 너비 없는 absolute, flex 가로 줄의 항목, 항목을 가운데 정렬하는 grid) 안의 `.section`은 여백만 남고 납작해집니다. 그런 곳에서는 `width: 100%` 등으로 폭을 줍니다. 이름 없는 `@container` 쿼리를 쓰는 앱 CSS도 이제 `.section`을 가장 가까운 컨테이너로 볼 수 있습니다.
- `.container`와 `.table`은 Tailwind에도 같은 이름이 있습니다(함께 쓰면 겹칩니다).

### Tailwind와 함께 써야 한다면

Stratum은 Tailwind 없이 쓰도록 만들었습니다. Tailwind v4 앱에서 토큰을 쓰려면 `@yakihyuk0728/stratum-ui/tokens.css`를 Tailwind 뒤에 불러오고, 쓸 토큰을 자기 `@theme`에 같은 이름으로 등록합니다(`--color-accent: #336791;`처럼 값은 자리표시). 그러면 Tailwind의 `bg-accent`가 `var(--color-accent)`를 읽고, 실제 값은 레이어 밖에 있는 `tokens.css`의 `:root`가 정합니다. `stratum.css` 전체를 Tailwind와 섞는 경우(이름이 같은 유틸리티, 레이어 순서)와 이 방법 모두 저장소에서 시험하지 않았습니다.

### React

```tsx
import { useState } from "react";
import { Button, ConfirmDialog, Menu, Toaster, toast, Tooltip, IconButton } from "@yakihyuk0728/stratum-ui";

export function Example() {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Tooltip content="새로 고침" shortcut="R">
        <IconButton label="새로 고침" icon={<svg viewBox="0 0 24 24" aria-hidden>{/* … */}</svg>} />
      </Tooltip>
      <Menu trigger={<Button variant="secondary">더 보기</Button>} align="end">
        <Menu.Item onSelect={() => toast("복제했습니다", { tone: "success" })}>복제</Menu.Item>
        <Menu.Separator />
        <Menu.Item tone="danger" onSelect={() => setConfirm(true)}>삭제</Menu.Item>
      </Menu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        tone="danger"
        title="프로젝트를 삭제할까요?"
        description="삭제하면 되돌릴 수 없습니다."
        confirmLabel="삭제"
        onConfirm={async () => { await deleteProject(); toast("삭제했습니다", { tone: "success" }); }}
      />
      <Toaster />
    </>
  );
}
```

글꼴은 Pretendard를 권장합니다(없으면 시스템 한글 글꼴을 씁니다). 예를 들면 다음과 같습니다.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
```

### 언어

컴포넌트의 문구는 기본이 한국어입니다. 앱을 `LocaleProvider`(`@yakihyuk0728/stratum-ui`에서 export)로 감싸고 `locale="en-US"`를 주면 내장 라벨, 빈 상태, 화면 읽기 프로그램 안내, 메시지가 영어로 바뀌고, 날짜·숫자·정렬에 쓰는 `Intl`의 기본 locale도 그 값이 됩니다.

```tsx
import { LocaleProvider } from "@yakihyuk0728/stratum-ui";

export function Root() {
  return (
    <LocaleProvider locale="en-US" messages={{ combobox: { empty: "Nothing found" } }}>
      <App />
    </LocaleProvider>
  );
}
```

- `locale`은 BCP 47 태그입니다. `ko`로 시작하면 한국어 문구 표를, 그 밖의 언어는 영어 표를 씁니다. 빈 문자열이면 주지 않은 것과 같습니다(바깥 provider, 없으면 기본).
- `messages`는 문구를 컴포넌트 구역별로 덮어씁니다. 컴포넌트마다 자기 구역이 있고, 어떤 구역과 키가 있는지는 `Messages` 타입에서 봅니다.
- 컴포넌트에 직접 준 prop(예: `emptyLabel`)은 둘 다 이깁니다.
- Provider를 겹치면 안쪽 것이 바깥 것을 대신합니다.
- 문구 표 `koMessages`·`enMessages`와 타입 `Messages`·`PartialMessages`도 export합니다. 컴포넌트는 자기 문구만 가져오므로 번들에는 쓰는 컴포넌트의 문구만 들어가지만, `koMessages`·`enMessages`를 import하면 모든 컴포넌트의 문구가 함께 들어갑니다.

## 컴포넌트

| 묶음 | export | 비고 |
| --- | --- | --- |
| Button | `Button`, `IconButton` | primary·secondary·transparent·danger, md·sm(IconButton은 md·sm·xs), 로딩(포커스 유지), `href`를 주면 같은 모양의 링크 `<a>`(비활성이면 href 없는 비활성 링크) |
| Dialog | `Dialog`(+`Title`·`Description`·`Body`·`Actions`·`Icon`·`Close`), `ConfirmDialog` | 네이티브 `<dialog>`, 문구 입력 확인, 비동기 작업 중 상태, 폰에서는 아래 시트 |
| Menu | `Menu`(+`Item`·`Label`·`Separator`·`RadioGroup`·`RadioItem`·`CheckboxItem`·`Sub`·`SubTrigger`·`SubContent`·`Chevron`) | 버튼마다 popover, 미끄러지는 강조, 체크·라디오 항목, 하위 메뉴(→/Enter/Space로 열고 ←/Esc로 닫음, 머물면 열림, 폰에서는 '뒤로' 행이 있는 시트), 한글 초성 찾기 |
| Popover | `Popover` | 비모달 패널, 폰에서는 아래 시트 |
| Tooltip | `Tooltip` | 지연(`delay`, 기본 500ms)·워밍업·미끄러짐, 키보드 포커스 시 바로 표시, 글자 또는 ReactNode `content`(앵커의 설명은 그 글자), 모달 안에서는 말풍선도 모달 안 |
| Toast | `toast()`, `toast.promise()`, `Toaster` | 톤 neutral(기본)·success·info·warning·danger·loading, 카드마다 따로 세는 시간, 마우스를 올리면 펼침·멈춤, 숨은 탭에서도 멈춤, 모달 위에 표시, 라이브 영역 읽기(위험은 assertive), Alt+T로 최근 알림에 포커스(`hotkey`). 톤 없는 `handle.update()`는 톤을 유지하되 loading은 neutral로. 위치는 `:root`의 CSS 변수로: `--toaster-inset-inline-start`·`--toaster-inset-inline-end`(사이드바만큼 비운 자리의 가운데에 쌓이고 그 폭에 맞게 좁아짐, RTL에서는 시작이 오른쪽), `--toaster-offset`(아래 간격, 기본 24px). 단위 있는 길이로 줍니다 |
| Tabs | `Tabs`(+`List`·`Tab`·`Panels`·`Panel`), `SegmentedControl` | 감속 밑줄, 방향 전환, 높이 따라가기, 세로 탭(`orientation="vertical"`: ↑/↓, 표시선이 세로로), 수동 활성화(`activation="manual"`: 화살표는 포커스만, Enter/Space로 선택), 넘친 줄의 스크롤 버튼(`List scrollButtons`, 포인터 전용), 링크 탭(`List links` + `Tab href`, 라우터는 `renderLink`: tablist가 아닌 `<nav>`의 링크, 현재 페이지 `aria-current="page"`) |
| Selection | `Checkbox`, `CheckboxGroup`, `Radio`, `RadioGroup`, `Switch` | 네이티브 input 스타일링, 모두 선택 3상태 |
| Table | `DataTable`(+`ColumnsMenu`), `DataTableColumnsMenu`, `SelectionBar`, `Badge` | 정렬(FLIP), 서버 정렬(`manualSort`), 열 표시(`columnVisibility` + "열 표시" 메뉴), 열 크기 조절(끌기·키보드, 끝날 때 한 번 `onColumnSizeChange`), 범위 선택, 고정 열, 로딩·빈 상태, 개수 배지 `max`("99+") (아래 "표") |
| Form | `Field`, `Form`, `FormValidationContext`, `Input`, `Textarea`, `SearchInput`, `PasswordInput`, `NumberInput`, `Select`, `Fieldset`, `FormSection`, `SaveBar`, `useFormDirty`, `useFieldContext` | 네이티브 제약 검사, Field `validate`, 서버 오류 `validationErrors`(아래 "폼 검증"), 저장 바(⌘S·나가기 확인은 고정 막대만 기본, `docked={false}`면 켜야 함), 섹션 폭으로 쌓이는 FormSection, `.form-row`(아래), Field 밖의 SearchInput은 이름 "검색" |
| Shell | `AppShell`, `Nav`(+`Brand`·`Search`·`List`·`Section`·`Item`·`Footer`·`RailToggle`), `PageHeader`, `Breadcrumb`, `PageTransition` | 레일 접기(⌘\\ / Ctrl+\\, `shortcut={false}`로 끔), 폰 서랍, 라우터와 무관, Nav.Search ⌘K(`shortcut={false}`로 끔: CommandPalette와 함께 쓸 때), PageHeader `level`, 페이지 안에 넣기(`embedded`, `--shell-height`) |
| SplitView | `SplitView`(+`List`·`Pane`·`PaneHeader`·`PaneBody`·`PaneFooter`·`Status`), `useSplitView`, `useSplitViewNavigation` | 크기 조절(끝날 때 한 번 `onSizeCommit`), 미저장 확인, J/K 이동(한글 자판에서도, `shortcuts={false}`로 끔), 폰에서는 전체 화면 시트(틀 안에서는 `sheet="never"`로 늘 나란히). 목록은 320px을 지키되 800px보다 좁은 틀에서는 40%만 지키고 상세가 나머지 60%까지 받음(`minSize`도 그 안으로 양보) |
| Combobox | `Combobox` | 입력하며 걸러 고르는 목록: 하나 선택 또는 여러 개(`multiple`: 고른 것은 지울 수 있는 칩, 고르는 동안 목록은 열린 채, `name`이면 값마다 제출), 옵션 그룹(`group`), 한글 초성·조합 중 매칭, 비동기 로딩·빈 결과, 자유 입력(`allowCustom`) |
| CommandPalette | `CommandPalette`, 타입 `CommandFilter`·`CommandSearchContext` | ⌘K/Ctrl+K 모달(`trigger` 버튼도), 그룹·플랫폼별 단축키·최근 항목(하위 페이지의 항목도), 검색 필터, 실행하면 닫힘. 하위 페이지(`children`: 입력 앞에 경로 칩과 뒤로 버튼, 빈 입력에서 Backspace·Esc로 뒤로), 사용자 점수 함수(`filter`, `false`면 받은 순서 그대로), 제어형 검색어(`search`·`onSearchChange`), 불러오는 줄(`loading`·`loadingLabel`), 비동기 결과(`onSearch(검색어, { page, signal })`: 입력이 멈춘 뒤 `searchDelay`, 새 검색이 이전 것을 취소, 결과는 맞는 항목 뒤에) |
| TagInput | `TagInput` | Enter/쉼표/붙여넣기로 추가, Backspace로 삭제, 칩 키보드 이동, 중복 방지, 제안 목록 |
| DatePicker | `Calendar`, `DatePicker`, `DateRangePicker`, `parseISODate`, `toISODate`, `addDays`, `addMonths`, `todayISO` | ARIA 날짜 그리드, 범위·min/max·비활성 날짜, `Intl` 지역화, YYYY-MM-DD 직접 입력(하이픈 없는 여덟 자리도), 폰에서는 아래 시트, Calendar 기본 이름 "날짜 선택"(범위 "기간 선택") |
| Drawer | `Drawer`(+`Header`·`Title`·`Description`·`Body`·`Footer`·`Close`) | 네 방향 모달 시트(Dialog 기반), 크기 sm·md·lg·full, 아래 시트 끌어 닫기 |
| ContextMenu | `ContextMenu`(+`Item`·`Label`·`Separator`·`RadioGroup`·`RadioItem`·`CheckboxItem`·`Sub`·`SubTrigger`·`SubContent`) | 오른쪽 클릭·길게 누르기·Shift+F10, 포인터 위치, 가장자리 뒤집기, 체크 항목과 하위 메뉴(Menu와 같은 부품) |
| HoverCard | `HoverCard` | 지연 미리보기 카드, 카드로 옮겨도 유지, 키보드 포커스로 열림, 터치 무시 |
| Accordion | `Accordion`(+`Item`·`Trigger`·`Content`), `Disclosure` | 하나만·여러 개 열기, ↑/↓·Home/End, 높이가 현재 위치에서 이어짐, `<details name>` CSS만 버전 |
| Avatar | `Avatar`, `AvatarGroup` | 이미지 실패 시 이니셜, sm·md·lg·xl, 겹침과 +N |
| Skeleton | `Skeleton` | text·rect·circle, Avatar 크기 `size`(sm·md·lg·xl), 화면 전체가 맞춰 반짝임, 동작 줄이기에서 정지 |
| Progress | `Progress`, `Spinner` | 선형·원형(Spinner와 같은 `size`), 확정·불확정, progressbar aria |
| Pagination | `Pagination`, `pageItems` | 말줄임, 칸 수 고정, 폰에서 "3 / 18", 링크 모드(`getHref`: `onPageChange`를 함께 주면 그냥 클릭은 앱이 옮기고 Ctrl/⌘·가운데 클릭만 새 탭). `renderItem`에는 늘 `href`가 옴: 끝의 비활성 화살표도 지금 페이지 주소 + `aria-disabled="true"`이고 클릭(가운데 클릭 포함)은 막힘. 그래서 `({ href, ...props }) => <Link to={href} {...props} />`처럼 `href`가 꼭 필요한 라우터 Link도 그대로 씀 |
| EmptyState | `EmptyState` | 아이콘·제목·설명·동작 슬롯, 제목을 제목 요소로(`level`) |
| Slider | `Slider` | 네이티브 range 기반, 단일·범위, 트랙 클릭 시 미끄러짐, 값 말풍선, 눈금, 폼 제출 |
| FileUpload | `FileUpload`, `acceptsFile`, `formatBytes` | 드롭존(클릭·키보드·드래그), 형식·크기·개수 검증, 파일 목록(진행률·오류·재시도 슬롯) |
| Alert | `Alert`(+`Title`·`Description`·`Actions`) | 페이지 안 안내, neutral·info·success·warning·danger, 톤별 아이콘(`icon={null}`로 숨김), 동작 슬롯, 닫기(`onDismiss`), 알림 역할은 `live`로만, 제목 수준 `level` |
| Card | `Card`(+`Header`·`Title`·`Description`·`Body`·`Footer`) | outline·elevated, 여백 none·sm·md·lg, 그냥 상자로도, `interactive` + `.card-link`로 카드 전체가 링크 |
| Separator | `Separator` | 가로·세로 1px 선(`<span>`이라 문단 안에도), 기본은 장식(`role="none"`), `decorative={false}`면 `role="separator"` |
| Kbd | `Kbd` | 키 모양 `<kbd>`, `keys="Mod+K"`는 Mac에서 ⌘·그 밖에서 Ctrl(서버 렌더는 Ctrl 뒤 보정), `+` 키는 `Mod++`처럼 |
| Link | CSS `.link` | 본문 속 링크: 강조색, 밑줄 간격, 포인터 위 진해짐, 키보드 포커스 링 (`<a>`·`<button>` 모두) |
| OtpInput | `OtpInput`, `cleanOtp` | 인증 코드 칸(네이티브 input 하나: 붙여넣기·문자 자동 완성 `one-time-code`·IME·폼 제출), 숫자·영숫자, 전각 숫자 정리, 가리기, Field 연동 |
| RelativeTime | `RelativeTime`, `formatRelative`, `formatAbsolute` | `<time>`에 "방금·3분 전·어제", 제목에 전체 날짜, 기준 넘으면 날짜로, 타이머 하나로 갱신, 하이드레이션 안전(`now`), `formatRelative`는 서버에서도 |
| TopNav | `TopNav`(+`Brand`·`Links`·`Link`·`Group`·`Actions`) | 사이트 위쪽 막대: 위에 붙음(`--z-sticky`), 배경 `--topnav-bg`, 스크롤되면 반투명 흐림(`data-scrolled`: 페이지와 가장 가까운 스크롤 조상, 또는 `scrollTarget`), 현재 링크 `aria-current`, 좁은 화면에서 메뉴 버튼 + Drawer(같은 링크, 기준은 화면 폭 또는 `collapseOn="container"`면 막대 폭), 묶은 링크는 Menu, 라우터 링크(`renderLink`) |
| Footer | `Footer`(+`Columns`·`Column`·`Link`·`Bottom`) | `<footer>`, 제목으로 이름 붙은 nav 열, 브랜드 소개(`.footer-brand`), 아래 줄(저작권·약관) |
| PricingTable | `PricingTable`(+`Plan`), `PricingPlan` | 요금제 카드 목록, 포함·제외 기능, 추천 배지, 월간·연간 전환(`billing`·`onBillingChange`), 카드 사이 가격·버튼 줄 맞춤 |
| Testimonial | `Testimonial` | 고객 후기 `figure`(인용·사진·이름·역할), 여러 개는 CSS `.testimonial-grid` |
| Reveal | `Reveal`, `useReveal` | 스크롤 나타남: 첫 화면 아래 것만 숨겼다가 한 번 떠오름, 자식 차례대로(`stagger`), JS 없이·동작 줄이기에서는 그냥 보임 |
| 랜딩 블록 | CSS | `.container`, `.section`, `.hero`, `.feature-grid`, `.bento`, `.cta-band`, `.logo-cloud`, `.media`, `.table`, 장식 배경 (위 "랜딩 페이지 블록") |
| Stepper | `Stepper`(`steps` 배열) | `<ol>` + `aria-current="step"`, 상태 완료·현재·예정·오류를 화면 밖 낱말로, 가로·세로, `onValueChange`면 지나온 단계가 버튼(`linear={false}`면 모두), 연결선이 차례로 차오름, 완료 체크가 그려짐, 폭이 520px보다 좁은 가로는(컨테이너 쿼리) "단계 2/4 · 이름" + 막대 |
| Tag | `Tag`, `TagGroup`(+`Item`) | TagInput과 같은 칩, Badge와 같은 톤, 지우기(×)·선택(토글 버튼) 칩. TagGroup은 grid 하나의 Tab 정거장: ←/→·↑/↓·Home/End, Space/Enter로 선택(none·single·multiple), Delete/Backspace로 지우고 다음 칩으로 포커스, 지운 칩은 흐려지고 나머지는 미끄러짐 |
| Stat | `Stat`(+`Label`·`Value`·`Delta`·`Help`·`Chart`), CSS `.stat-grid` | `<dl>` 구조, 변화량은 화살표·톤에 "증가·감소" 낱말(`tone`으로 좋고 나쁨 지정), 스파크라인 자리(`Stat.Chart`: 높이 32px, 값 아래나 옆 `placement="end"`), `status`·`tone`으로 시작 쪽 색 띠와 라벨 앞 StatusDot(상태 낱말을 읽음), `.stat-grid`는 들어가는 만큼 열과 가는 선 |
| AnimatedNumber | `AnimatedNumber` | `Intl.NumberFormat`(`locale`·`format`), 자리마다 굴러감(`roll`) 또는 세어 올라감(`count`), 보조 기술과 복사에는 최종값만, 서버 렌더는 최종값(하이드레이션 일치), 동작 줄이기에서는 바로 바뀜 |
| Listbox | `Listbox` | 늘 펼쳐진 선택 목록(APG listbox), Tab 정거장 하나와 roving focus, 하나(화살표를 따라 선택)·여러 개(`selectionMode="multiple"`: Space 켜고 끄기, Shift+화살표로 넓히기, Ctrl/⌘+A), 한글 초성 찾기, Select와 같은 옵션(그룹·설명·아이콘·비활성), 가로(`orientation`), Field 연동, 폼 제출(`name`)·초기화, 옮기기 목록의 바탕 |
| Meter | `Meter`, `meterTone` | `role="meter"` + `aria-valuetext`, `low`·`high`·`optimum`(HTML `<meter>` 규칙)으로 success·warning·danger, 막대·원형(Progress와 같은 모양), 이름·값 글자, `meterTone`은 서버에서도 |
| Clipboard | `CopyButton`, `CodeBlock`, `copyText`, CSS `.code` | 클립보드 API(안 되면 copy 명령), 아이콘이 체크로 바뀌었다 돌아옴, 결과·실패를 polite 라이브 영역으로(이름은 그대로), 아이콘만·글자 모양. 코드 블록은 제목·언어·모서리 복사·줄 번호(복사·선택 안 됨)·줄바꿈·`maxHeight`, 의존성 없는 색칠(tsx·ts·js·css·sh·json·html, 색은 블록의 `--code-*` 변수: 기본은 키워드·태그 강조색, 문자열 초록, 숫자 주황, 주석·속성 힌트색, 이름은 글자색. 빨강은 오류용으로 남김. 두 테마 모두 블록 배경 대비 4.5:1 이상), 넘치면 이름 있는 포커스 영역. 본문 속 코드는 `.code` |
| Toggle | `Toggle`, `ToggleGroup`(+`Item`) | 눌린 상태가 남는 버튼(`aria-pressed`), 아이콘만·글자, md·sm·xs. 묶음은 하나(눌린 배경이 미끄러짐, `deselectable`)·여러 개, Tab 정거장 하나에 화살표(RTL 반대)·Home/End, 세로, 비활성 항목, `name`이면 폼 제출·reset(`form`으로 바깥 폼에도, 비활성이면 제출 안 함) |
| Toolbar | `Toolbar`(+`Group`·`Separator`) | APG 도구 모음: Tab 정거장 하나, 화살표·Home/End로 버튼·토글·ToggleGroup 항목·메뉴 트리거를 오감(마지막 위치 기억), 입력란은 캐럿이 끝에 닿아야 넘어가고 select는 화살표를 그대로 씀, 기본 이름 "도구 모음", 세로 |
| Tree | `Tree` | APG 트리 뷰, 데이터 배열 API, 펼침·접기 높이가 이어짐, 키보드·초성 찾기, none·single·multiple(Shift·Ctrl/⌘ 범위), 3상태 체크박스(부모가 자식을 따름), `loadChildren` 지연 로딩, 폼 `name`·reset |
| Menubar | `Menubar`(+`Menu`), `MenubarMenu` | 버튼마다 Menu, 탭 정거장 하나, ←/→로 옆 메뉴로 옮겨 열림, 하나가 열려 있으면 포인터로 바로 바뀜 |
| TableOfContents | `TableOfContents` | 제목을 주거나 selector로 모음, 스크롤 컨테이너를 따르는 지금 항목(`aria-current`), 미끄러지는 표시선, 누르면 부드럽게 스크롤·포커스 |
| Cascader | `Cascader` | 여러 단계 선택(열이 옆으로), 값은 경로 배열, 경로 검색(초성), `changeOnSelect`, 폼 `name`·reset·required, 폰에서는 단계별 시트 |
| BottomNav | `BottomNav`(+`Item`), `BottomNavItem` | 폰 하단 탭, 미끄러지는 알약, 배지, 안전 영역, 스크롤하면 숨기기, 라우터와 무관(`href`·`renderLink`·`value`), `--bottomnav-space`(붙어 있는 SaveBar·토스트가 그 위에 섬) |
| Sortable | `Sortable`(+`Item`·`Handle`·`Group`), `arrayMove`, `moveBetween` | 의존성 없는 끌어서 정렬: 세로·가로·격자, 손잡이, 터치 길게 누르기, 비켜 주기·착지, 가장자리 자동 스크롤, 키보드와 aria-live 알림, 목록 사이 옮기기 |
| Transfer | `Transfer` | 두 목록 사이 옮기기, 양쪽 검색(초성), 모두 선택 3상태, 개수, 오른쪽 순서 바꾸기(`sortable`), 폼 `name`·reset |
| Tour | `Tour` | 단계별 안내, 구멍 덮개가 미끄러짐, 대상 옆 말풍선, 화면 밖 대상 스크롤, 모달·비모달, 제어 `open`·`step` |
| Carousel | `Carousel`(+`Slide`) | scroll-snap 위의 이전·다음·점·←/→, 컨테이너 폭에 따른 여러 장, 가로·세로, 루프(끝에서 처음으로), 기본 꺼진 자동 넘김(멈춤 버튼·포인터·포커스에 멈춤·동작 줄이기에서 시작 안 함), 슬라이드는 "3 / 8" 이름의 group |
| Timeline | `Timeline`(+`Item`) | `<ol>`, 점·아이콘·톤, `active`까지 차례로 차오르는 선, 양쪽 교대(좁으면 한쪽), RelativeTime과 짝, 대기 중 항목 |
| DataList | `DataList`(+`Item`) | `<dl>` 라벨·값(키-값), 가로·세로, 열 수(자기 폭 컨테이너 쿼리로 접힘), 테두리, 칸 걸침, 빈 값 "—"(읽기는 "없음") |
| Image | `Image`, `ImageGroup`, `Lightbox` | 비율 틀·Skeleton 자리·대체·지연 로딩, Dialog 기반 전체 화면 보기(썸네일에서 커짐, ←/→, 확대·휠·두 손가락, 끌기) |
| Rating | `Rating` | 네이티브 라디오 별점, 반 개, 다시 눌러 지움, 포인터 미리보기, 읽기 전용, 폼 제출·reset, Field |
| Highlight | `Highlight`, `highlightRanges` | `<mark>`, 여러 낱말, 대소문자 무시, 정규식 안전, 한글 초성(Combobox와 같은 규칙), `highlightRanges`는 서버에서도 |
| StatusDot | `StatusDot`, `statusTone`·`worstStatus` 등 | 상태(operational·degraded·partial-outage·outage·maintenance·unknown)·톤 점과 낱말, 크기(sm은 Badge 점), 모양·아이콘 표시, 실시간 펄스, 강제 색상에서 모양 |
| StatusStrip | `StatusStrip`, `summarizeStatus`·`uptimePercent`·`uptimeStatus`·`formatUptime` | 상태 페이지 띠: 가장 나쁜 상태 요약, 서비스별 행, 일·시간 업타임 칸(이름·툴팁·←/→), 좁으면 접힘, 서버용 집계 함수 |
| IncidentBanner | `IncidentBanner`, `incidentTone` | 페이지 위 장애 띠: 심각도 톤·상태·영향 서비스·시작 시각·동작, 하나씩 넘기기·모두 펼침, 접기·숨기기 콜백, 새 알림 안내(심각하면 alert), sticky, AppShell 높이 맞춤(`--incidentbanner-height`) |
| Watermark | `Watermark` | 글·이미지를 비스듬히 반복, 토큰 색(밝음·어둠), 인쇄 유지, 포인터 통과·화면 읽기 제외, 선택적 보호(보안 아님) |
| Marquee | `Marquee` | 끝없는 띠, 가로·세로, px/s 속도, RTL 반대 방향, 가장자리 흐림, 포인터·포커스·버튼으로 멈춤, 동작 줄이기에서 멈추고 스크롤 |
| TimePicker | `TimePicker`, `DateTimePicker`, `parseTime`, `formatTime`, `parseISOTime`, `timeSlots` | 930·9:30·오후 9:30·3시 5분 직접 입력, 흐리면 locale 표기로 정리, `step` 분 간격 목록, `Intl` hourCycle(`hourCycle`로 덮음), min/max·`isTimeDisabled`·초. DateTimePicker는 날짜+시간 한 값(YYYY-MM-DDTHH:mm), 한쪽만 채우면 그 칸이 오류 |
| TimeRangePicker | `TimeRangePicker`, `resolveTimeRange`, `formatTimeRange`, `shiftTimeRange`, `zoomTimeRange`, `parseRelative`, `defaultTimeRangePresets` | 대시보드 조회 기간: `now-6h`·`now/d` 같은 상대 표현과 절대 시각, 빠른 선택·최근 사용(`onRecentRangesChange`로 앱이 저장)·범위 달력, ◀ ▶와 범위 넓히기, 로컬·UTC 전환, min/max, 거꾸로 된 범위 오류 |
| Scheduler | `Scheduler` | 월·주·일·목록 일정표, 여러 날 일정은 한 막대, `maxEvents` 넘으면 "+N개", 겹치는 일정 나란히·현재 시각 선. 빈 칸 클릭·끌기·Enter로 범위 선택(`onSelect`), 일정 끌어 옮기기·끝 늘이기·Alt+화살표(`onEventChange`, 15분 스냅), APG grid |
| ColorPicker | `ColorPicker`(+`Area`·`Slider`·`Field`·`Swatches`·`Swatch`), `ColorArea`, `ColorSlider`, `ColorSwatch`, `ColorSwatchPicker`, `ColorField`, `parseColor`, `formatColor`, `contrastRatio` | 채도×명도 영역(Tab 한 번, 화살표·Shift·PageUp/Down), 색상·불투명도 슬라이더, 추천 색(radiogroup), hex·rgb()·hsl() 입력과 붙여 넣은 CSS 정리, 표기 전환, 회색·검정에서도 색상 유지, 값은 hex |
| Chart | `ChartBase`, `TimeSeriesChart`, `BarChart`, `DonutChart`, `useChart`, `ChartPath`, 척도·단위 도우미(`scaleTime`, `timeTicks`, `formatTimestamp`, `formatUnit`, `formatDuration` 등) | 시계열(선·영역·누적)·막대(누적·묶음, 시간 축)·도넛 차트와 그 바탕 ChartBase: 축, 범례, 툴팁, 십자선, 단위, 기준선·구간, 끌어서 범위 고르기(`onRangeSelect`), `syncId`, 키보드, 표로 보기 |
| Sparkline | `Sparkline` | 표나 Stat 안의 작은 추세선(선·영역·막대), 마지막 값·최솟값·최댓값 표시 |
| Heatmap | `Heatmap` | 행 × 시간 열지도(호스트별·시간별 사용률), 색 범례, 칸 키보드 이동, `onCellClick` |
| Gantt | `Gantt`, `expandRecurrence` | 시간 축 일정표: 일·주 보기, 점검 시간 띠, 지금 선, 진행률, 이정표, 반복 일정, 키보드 이동과 확대 |
| StageBar | `StageBar` | 실행마다 단계별 시간(waterfall·비율), p95를 넘은 단계는 빗금·아이콘·글자로 표시 |
| QRCode | `QRCode`, `encodeQR`, `qrPath` | 의존성 없는 SVG QR 코드, 오류 정정 등급, 로고 자리, 불러오는 중·만료와 새로 고침 |
| SignaturePad | `SignaturePad`, `signatureToSVG`, `signatureToSVGDataURL`, `signatureToPNGDataURL` | 손으로 그리는 서명(압력·속도로 굵기), PNG·SVG data URL, 폼 `name`·required, 키보드 대안(`alternative`) |
| AngleSlider | `AngleSlider` | 각도 다이얼(APG slider, 1°·Shift 15°), 눈금과 붙기, 폼 `name`, Field 연동 |
| ButtonGroup | `ButtonGroup` | 붙은 버튼 묶음(가로·세로), 크기·변형·비활성을 안쪽 Button·IconButton에 전함 |
| SplitButton | `SplitButton` | 주 동작 + Menu 셰브론, 로딩, 메뉴만 비활성 |
| Splitter | `Splitter`(+`Panel`), `SplitterPanel` | N칸 크기 조절 틀(APG window splitter), 최소·최대·접기, 두 번 누르면 기본 크기, `onSizesCommit`으로 저장, 중첩·RTL |
| ScrollArea | `ScrollArea` | 네이티브 스크롤 위 덮개 스크롤바(auto·always·scroll·hover), 끌기·트랙 클릭, 가장자리 페이드·그림자 |
| Editable | `Editable` | 제자리 편집, Enter·Esc·밖 누르면 확인, 비동기 저장 실패 시 되돌림, 여러 줄, Field 검증·폼 |
| VirtualList | `VirtualList`, `useVirtualizer` | 의존성 없는 가상 스크롤, 크기 측정·화면 고정, 가로·RTL, `scrollToIndex`, 아래에서 시작·끝 따라가기, 양 끝 더 불러오기 |
| LogViewer | `LogViewer`, `useLogBuffer` | 10만 줄 이상 로그, 스트리밍, 줄 번호 선택, 영역 안 찾기(정규식), 레벨·ANSI 색, 끝 따라가기, `role="log"` |
| ActivityFeed | `ActivityFeed` | 실시간 활동 타임라인(WAI-ARIA feed), 새 항목 FLIP, 보는 동안 자리 고정 + "새 이벤트 N개", 날짜 묶음, 가상 스크롤 |
| Chat | `MessageList`, `Message`, `MessageBubble`, `MessageAttachment`, `TypingIndicator`, `MessageDivider`, `Composer`, `StreamingText`, `messageGroups` | 대화 화면 부품: 따라가기·이전 메시지 붙이기, 묶음·전송 상태·다시 보내기, 첨부, IME 안전 입력, 스트리밍 글자 |
| RichTextEditor | `RichTextEditor`, `sanitizeHtml`, `safeHref`, `normalizeHref` | execCommand 없는 서식 편집기(문단·제목·목록·인용·코드·링크), 허용 목록 정리, 자체 실행 취소, Markdown 입력 규칙, IME 안전, 폼·Field |
| Mentions | `Mentions`, `parseMentions` | @로 사람 부르기, 캐럿 자리 제안, 여러 접두어, 초성 거르기, 비동기 제안, IME 조합 중 열리지 않음, 폼·Field |
| Locale | `LocaleProvider`, `koMessages`, `enMessages`, 타입 `Messages`·`PartialMessages` | 내장 문구의 언어(한국어 기본, 영어)와 Intl 기본 locale, 문구 덮어쓰기(위 "언어") |
| 모션 도구 | `reducedMotion`, `duration`, `easing` | 동작 줄이기 판정(OS 설정 또는 `<html data-motion="reduce">`), 토큰과 같은 시간·곡선 값(서버에서도 호출 가능) |

하위 부품은 점 접근(`Tabs.List`)과 이름 있는 export(`TabsList`, `MenuItem`, `NavItem`, `AccordionItem`, `PopoverClose`, `BreadcrumbItem`, `ContextMenuItem` 등) 둘 다 됩니다. Next.js 서버 컴포넌트에서는 이름 있는 export를 쓰세요(점 접근은 클라이언트 경계를 넘지 못합니다). `"use client"`는 React를 쓰는 모듈에만 붙어서, `formatBytes`·`pageItems`·`toISODate`·`parseISODate`·`addDays`·`addMonths`·`reducedMotion` 같은 순수 함수는 서버에서도 부를 수 있습니다(`todayISO`는 서버의 시간대를 따르니 브라우저에서 부르세요).

오버레이(Dialog·Drawer·Popover·Menu·ContextMenu·Tooltip·HoverCard·CommandPalette)와 입력 팝업(Select·Combobox·DatePicker·DateRangePicker)은 모두 `open`·`defaultOpen`·`onOpenChange`로 제어와 비제어를 함께 지원합니다. Dialog·Drawer·Popover·Menu·CommandPalette는 `trigger`(요소 또는 렌더 함수)를 받으면 상태 없이도 열립니다.

- **트리거는 진짜 버튼으로:** `trigger`에는 `<button>`(또는 `Button`·`IconButton`)을 줍니다. 받은 props(`aria-expanded`·`aria-controls`, Popover·Menu는 `popovertarget`)와 Enter·Space·포커스를 버튼이 처리하므로, `<div onClick>`이나 `<a>`로는 키보드로 열리지 않거나 popovertarget이 동작하지 않습니다. 렌더 함수라면 받은 props를 버튼에 펼칩니다.
- **`dismissible={false}`와 비제어 `trigger`:** Dialog·Drawer는 Esc·배경·닫기 버튼을 모두 거절하므로, 상태 없이 `trigger`로만 연 대화상자는 닫을 길이 없습니다. 작업 중에만 막을 때도 `open`·`onOpenChange`로 제어하고, 끝나면 `open`을 false로 둡니다.

Tooltip `content`는 보통 짧은 글자입니다. ReactNode를 주면 말풍선에 그대로 그리고, 앵커의 설명(aria-describedby)은 그 내용의 글자입니다. 그래서 글 없는 아이콘이나 누를 수 있는 것은 넣지 않습니다(말풍선은 포커스를 받지 않습니다). `open`으로 제어하는 툴팁은 스크롤·blur·Esc에 숨으면 `onOpenChange(false)`로 알리고, 부모가 `open`을 그대로 두면 다시 뜹니다.

### 폼 배치

- `FormSection`은 왼쪽에 제목·설명, 오른쪽에 칸을 둡니다. 화면 폭이 아니라 섹션 자신의 폭을 보고, 내용이 약 650px보다 좁으면(AppShell 안, 대화상자 안) 칸이 제목 아래로 내려갑니다.
- `.form-row`는 칸 여럿을 한 줄에 둡니다. 칸마다 160px 이상이면 나란히, 모자라면 다음 줄로 넘깁니다(`grid-template-columns: repeat(auto-fit, minmax(160px, 1fr))`, 간격 20px·16px). 예: `<div className="form-row"><Field label="시">…</Field><Field label="우편번호">…</Field></div>`.
- `SaveBar`는 기본으로 화면 아래에 붙고(`docked`), 그때만 ⌘S/Ctrl+S와 나가기 전 확인(`warnOnUnload`)이 기본으로 켜집니다. 자리에 놓는 `docked={false}` 막대는 둘 다 꺼져 있고 `shortcut`·`warnOnUnload`로 켭니다. 붙은 막대가 둘 이상이어도 토스트는 가장 높은 막대 위로 뜹니다.

강제 색상 모드(Windows 고대비)에서는 가장자리·선택·현재·포커스가 시스템 색 테두리와 Highlight로 그려집니다.

### 표: 서버 정렬, 열 표시, 열 크기

```tsx
const [sort, setSort] = useState<SortState | null>(null);
const [visibility, setVisibility] = useState<ColumnVisibility>({ plan: false });
const [sizes, setSizes] = useState<ColumnSizes>(saved);
const columns: Column<Invoice>[] = [
  { key: "id", header: "청구 번호", sticky: true, width: 136, resizable: true, minWidth: 112, hideable: false },
  { key: "customer", header: "고객", sortable: true, resizable: true },
  { key: "amount", header: "금액", sortable: true, align: "end", width: 128, resizable: true },
];

<DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />
<DataTable
  columns={columns} rows={page.rows} getRowId={(r) => r.id}
  manualSort sort={sort} onSortChange={(s) => { setSort(s); fetchPage(s, 1); }}
  columnVisibility={visibility}
  columnSizes={sizes} onColumnSizeChange={(next) => { setSizes(next); save(next); }}
/>
```

- **서버 정렬(`manualSort`)**: 표는 받은 행을 다시 정렬하지 않고, 머리글을 누르면 `onSortChange`로 알리고 `aria-sort`만 바꿉니다. 정렬·페이지는 앱(서버)이 하고 그 결과를 `rows`로 줍니다. 순서가 바뀐 행은 그대로 미끄러집니다. 끄면(기본) 전처럼 표가 직접 정렬합니다.
- **열 표시(`columnVisibility`)**: `{ 열 키: false }`인 열을 머리글·행·열 틀·고정 오프셋·셀 탐색에서 뺍니다(정렬은 숨은 열로도 됩니다). `DataTable.ColumnsMenu`(이름 있는 export는 `DataTableColumnsMenu`)는 같은 객체를 고치는 "열 표시" Menu입니다. 열마다 `Menu.CheckboxItem`이 있고, 고른 뒤에도 메뉴가 열려 있습니다. `hideable: false`인 열과 마지막 남은 열은 끌 수 없습니다. 메뉴는 표 밖(툴바)에 놓이므로 상태는 앱이 들고 둘에 같이 줍니다. `trigger`·`label`·`heading`과 Menu props를 받습니다.
- **열 크기(`resizable`)**: 머리글 끝 가장자리에 손잡이(`role="separator"`, `aria-valuenow`·`aria-valuemin`·`aria-valuemax`)가 생깁니다.
  - 끌기: 손잡이가 포인터를 따라갑니다.
  - 키보드: ←/→는 8px, Shift를 누르면 32px, Home/End는 `minWidth`(기본 80)·`maxWidth`(기본 960)입니다. 오른쪽에서 왼쪽 페이지에서는 화살표가 반대로 동작합니다.
  - 두 번 누르기: 보이는 셀 중 가장 넓은 내용에 맞춥니다. 끌기 중 Esc는 되돌립니다.
  - 끄는 동안에는 루트의 CSS 변수(`--data-table-w<i>`) 하나만 바뀌어 행이 다시 그려지지 않습니다. 끝날 때(놓을 때, 키를 뗄 때) 한 번 `onColumnSizeChange(sizes, key)`가 불립니다.
  - `columnSizes`(제어)·`defaultColumnSizes`(비제어)로 줍니다. 제어하는 앱이 값을 받지 않으면 표는 원래 너비로 돌아갑니다.
  - 고정 열도 조절됩니다(뒤의 고정 열 오프셋이 같은 변수를 더해 따라옵니다). 손잡이 이름은 `"‹열› 열 너비"`이며, 머리글이 글자가 아니면 `label`을 주고, 문구는 `resizeLabel`로 바꿉니다.
  - 셀 탐색(`keyboardNavigation="cell"`)에서는 손잡이가 머리글 칸 안의 위젯입니다. F2로 들어가고(정렬하지 않는 열은 Enter로도), 화살표로 조절하고, Esc로 나옵니다. 정렬되는 머리글의 Enter는 그대로 정렬입니다.

### 폼 검증: `validate`와 서버 오류

`Field validate`는 브라우저의 제약 검사(required·type·pattern·컨트롤 자체 검사)를 통과한 뒤 도는 동기 함수입니다. 메시지를 돌려주면 컨트롤이 무효가 되고(`setCustomValidity`), 네이티브 오류와 같은 때(blur, 제출) 같은 모양으로 보입니다. 알림으로 읽히고, 상자가 한 번 흔들리고, 제출 때는 첫 칸으로 포커스가 갑니다. 그 뒤에는 입력을 따라 바뀝니다. `(value, values)`의 `value`는 컨트롤이 제출하는 값이고, 여러 값을 내는 컨트롤(TagInput, 여러 개 Combobox)은 `values`에 모두 들어 있습니다.

`Form validationErrors`(또는 다른 폼 요소를 감싸는 `FormValidationContext`)는 `{ 컨트롤 name: 메시지 | 메시지[] }`인 서버 오류입니다. 같은 이름의 컨트롤이 있는 Field에 제출 오류처럼 보이고, 첫 칸으로 포커스가 갑니다. 그 값을 고치면 사라지고, 다시 보낸 뒤 같은 오류가 오면 다시 보입니다. 고치기 전에는 그 칸이 무효라 폼을 다시 보낼 수 없습니다(보내려 하면 그 칸으로 포커스가 갑니다). 이름은 Field 안 컨트롤의 `name`에서 찾습니다. 비어 있으면 이름 있는 input을 그리지 않는 컨트롤(TagInput 등)에는 Field `name`을 줍니다.

폼을 reset하면 Field에 보이던 오류(서버 오류 포함)가 사라지고 돌아온 값으로 다시 검사합니다. 다만 폼 액션 뒤 React가 하는 자동 reset은 그 제출에 대한 서버 오류를 남깁니다. 값을 가진 컨트롤은 모두 같은 규칙으로 돌아갑니다: 제어하지 않으면 `defaultValue`로, `value`를 주면 마운트 때의 값을 `onValueChange`로 알립니다(Combobox·TagInput·ToggleGroup·DatePicker·OtpInput 포함).

두 기능 모두 Field가 따로 가진 숨은 input(이름 없음, 제출되지 않음)에 걸리므로, `useFieldControl`을 쓰는 컨트롤(Input·Textarea·NumberInput·Select·Combobox·TagInput·DatePicker·OtpInput 등)은 그대로 됩니다.

React 19 폼 액션(`useActionState`)과는 이렇게 씁니다.

```tsx
"use client";
import { useActionState } from "react";
import { Button, Field, Form, Input, type ValidationErrors } from "@yakihyuk0728/stratum-ui";

type State = { errors?: ValidationErrors; values?: { email: string } };

async function invite(_: State, data: FormData): Promise<State> {
  const values = { email: String(data.get("email")) };
  const res = await fetch("/api/invites", { method: "POST", body: data });
  if (res.status === 422) return { errors: await res.json(), values }; // { email: "이미 초대한 주소입니다." }
  return {};
}

export function InviteForm() {
  const [state, formAction, pending] = useActionState(invite, {});
  return (
    <Form action={formAction} validationErrors={state.errors}>
      <Field label="이메일" required validate={(v) => (v.endsWith("@example.com") ? null : "회사 메일만 초대할 수 있습니다.")}>
        <Input name="email" type="email" defaultValue={state.values?.email} />
      </Field>
      <Button type="submit" loading={pending}>초대 보내기</Button>
    </Form>
  );
}
```

- `action`으로 넘긴 폼은 액션이 끝나면 React가 비제어 칸을 기본값으로 되돌립니다. 그래서 보낸 값을 상태로 돌려받아 `defaultValue`에 넣습니다.
- 입력한 그대로 두려면(Combobox·TagInput처럼 자기 상태가 있는 컨트롤) `onSubmit`에서 `e.preventDefault()` 뒤 `startTransition(() => formAction(new FormData(e.currentTarget)))`로 부릅니다. 플레이그라운드 Form 페이지 맨 아래 "서버 검증" 예가 이 방식입니다.
- 진행 중에는 `pending`으로 Button `loading`을 켭니다. 저장 바가 있는 폼이면 SaveBar `onSave`가 같은 일을 합니다.

## 토큰

토큰의 원본은 `scripts/tokens.mjs` 하나입니다. `npm run tokens`를 실행하면 다음 파일이 만들어집니다(직접 고치지 않습니다). `npm run build`는 마지막에 `scripts/bundle-css.mjs`로 `src/css/stratum.css`의 `@import`를 모두 펼쳐 `dist/stratum.css`를 만들고 `tokens.css`·`utilities.css`를 `dist`로 복사합니다. 패키지의 CSS export는 모두 `dist`를 가리킵니다.
- `src/css/tokens.css`: `:root` 변수
- `src/css/utilities.css`: 유틸리티 클래스
- `design/tokens.json`: Pencil 변수

## 개발

```bash
npm install
npx playwright install chromium webkit firefox   # 처음 한 번
npm run dev        # 플레이그라운드 (시작하기·테마·유틸리티 + 컴포넌트별 페이지, playground/pages/*.tsx가 자동으로 목록에 붙음)
npm test           # 단위 테스트 (Vitest + Testing Library)
npm run e2e        # 브라우저 테스트 (Playwright: Chromium·WebKit·Firefox, 실제 입력과 애니메이션 중간값 측정)
npm run typecheck
npm run build      # dist/ (ESM + d.ts, 컴포넌트 모듈에만 "use client", @import를 펼친 stratum.css)
npm run check:pack # 배포 tarball을 빈 프로젝트에 풀어 Node import와 nodenext 타입 검사를 확인 (build 뒤)
npm run size       # Button 하나만 import한 번들과 전체 번들 크기 비교 (build 뒤)
```

- `dist`는 소스 모듈마다 한 파일이라 tree-shaking이 됩니다(`Button`만 쓰면 약 0.5 kB min).
- 모든 컴포넌트는 서버 렌더링(`react-dom/server`)에서 오류 없이 렌더됩니다(`src/react/internal/ssr.test.tsx`).
- CI(`.github/workflows/ci.yml`): master push와 PR마다 생성 파일 일치(`npm run tokens` 뒤 diff) → typecheck → test → build → check:pack → size. 브라우저 시험(e2e: Chromium은 전부, WebKit·Firefox는 `@cross` 시험)은 PR과 수동 실행에서만 돕니다. `scripts/ci-e2e.sh`가 브랜치를 올려 고른 spec만 수동 실행합니다(`--all`이면 세 엔진에서 모든 시험).

- 작업 규칙은 [CONVENTIONS.md](CONVENTIONS.md)에 있습니다.
- 디자인은 `design/stratum.pen`(Pencil)에 있습니다. 컴포넌트별 동작 사양 프로토타입은 `design/prototypes/*.html`입니다.

## 알려진 한계

- DataTable의 열 순서 바꾸기·펼치는 행·가상 스크롤(긴 목록은 `VirtualList`)은 아직 없습니다. RTL은 `dir="rtl"`로 지원합니다.
- 실제 터치 기기와 스크린리더 낭독은 직접 확인하지 않았습니다. 자동 테스트와 axe 검사만 했습니다.
- WebKit·Firefox는 `overlay` 전환이 없어 React 컴포넌트(Dialog·Popover·Menu)가 퇴장을 대신 붙잡아 보여 줍니다. CSS만 쓰는 경우, `<form method="dialog">`로 닫는 경우, 그 밖의 팝오버 기반 부품(Select 목록 등)은 여전히 바로 사라집니다. 이 엔진에서 닫히는 Popover·Menu는 잠시 top layer 밖에 그려지고, 휴대폰 시트의 배경막은 그림자로 대신합니다.
- CSS만 쓰는 `<details name>` Accordion은 Chromium에서만 높이가 움직입니다. WebKit·Firefox에서는 바로 열리고 닫힙니다.
- 유틸리티에는 임의값과 상태 변형(`hover:` 등)이 없고, 반응형 접두사는 레이아웃 계열에만 있습니다.
- AppShell(서랍)·SplitView(시트)의 900px, FormSection 여백의 760px 기준은 화면 폭입니다. 페이지 안에 넣은 셸은 `embedded`, 틀 안의 SplitView는 `sheet="never"`를 씁니다.
- `data-theme`은 `<html>`에서만 동작합니다. 한 영역만 다른 테마로 보이려면 그 요소에 `color-scheme: dark`를 거는 방법이 있지만(플레이그라운드 "테마" 페이지의 미리보기), body에 붙는 Toaster는 따라오지 않습니다.

## 라이선스

[Apache-2.0](LICENSE)
