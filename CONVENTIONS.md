# Stratum 작업 규칙

**한국어** · [English](CONVENTIONS.en.md)

Stratum은 **어떤 앱에나 쓰는 범용 컴포넌트 라이브러리**입니다. PgBase 관리자 UI는 디자인 규칙(토큰, 밀도, 모션)의 출처일 뿐, 만드는 대상이 아닙니다. 이 문서는 컴포넌트를 만드는 사람(사람이든 에이전트든)이 지켜야 할 규칙입니다.

## 범용성
- API는 도메인을 모른다: "레코드", "컬렉션", "스키마" 같은 개념을 prop·클래스·동작에 넣지 않는다. Table은 열과 행을 받는 데이터 표, SplitView는 목록-상세, Dialog는 제목·본문·동작.
- 조합 가능하게: 작은 부품(`Dialog.Title`, `Menu.Item`처럼)과 합성, `className`/`style`/네이티브 속성 전달, 제어·비제어 모두 지원.
- 데모·테스트 문구는 여러 앱 상황을 섞는다(프로젝트, 팀원, 결제, 알림, 파일, 일정 등). DB 관리 화면만으로 채우지 않는다.

## 구성
- `scripts/tokens.mjs` — 토큰과 유틸리티 클래스의 유일한 원본. `npm run tokens`가 `src/css/tokens.css`, `src/css/utilities.css`, `design/tokens.json`(Pen 변수)을 만든다. 생성된 파일은 직접 고치지 않는다. 유틸리티 클래스는 여기서만 추가한다(임의값·상태 변형은 만들지 않고, 반응형 접두사는 레이아웃 계열에만).
- `src/css/` — 프레임워크 없이 쓰는 CSS. `stratum.css`(tokens + reset + base + components + utilities를 `stratum.*` 레이어로 묶음, 유틸리티가 컴포넌트를 이김), `reset.css`(컴포넌트가 기대는 최소 reset), `base.css`(공용 키프레임 `st-*`), `components/<이름>.css`. Tailwind에 의존하지 않는다. 배포본은 `npm run build`가 `scripts/bundle-css.mjs`로 `@import`를 모두 펼친 `dist/stratum.css`다(플레이그라운드는 `src/css/stratum.css`를 그대로 쓴다).
- `src/react/<이름>/` — React 19 컴포넌트와 단위 테스트(`*.test.tsx`), `index.ts`로 export.
- `src/react/internal/` — 공용 헬퍼: `motion.ts`(`reducedMotion`, `duration`, `easing`, `ms`, `animateOnce`, `replayClass`, `dropsAtOnce`: `overlay` 전환이 없는 엔진 감지), `layers.ts`(열린 모달 스택), `focus.ts`(`quietly`, `returnFocus`), `refs.ts`(`setRef`, `mergeRefs`), `controllable.ts`(`useControllable`, 열림 상태를 변경마다 한 번만 알리는 `useOpenState`), `platform.ts`(`useIsMac`), `content.ts`(`hasContent`), `typeahead.ts`(`matchesTypeahead`, 한글 초성 포함), `cx.ts`. 오버레이 위치 잡기는 `popover/place.ts`.
- 상대 import에는 확장자 `.js`를 붙인다(`./Button.js`, `./dialog/index.js`). 배포 d.ts가 `moduleResolution: nodenext`에서도 읽히게 하기 위해서다.
- `playground/pages/<이름>.tsx` — 데모 페이지. `export const title`과 default 컴포넌트만 두면 자동으로 목록에 붙는다. 레이아웃은 Stratum 유틸리티 클래스로 쓰고, 유틸리티로 안 되는 것만 페이지 전용 CSS `playground/pages/<이름>.css`(클래스는 `pg-<이름>-` 접두사)에 두어 페이지에서 import한다. 페이지 사이에 CSS를 공유하지 않는다. `playground/styles.css`는 플레이그라운드 틀(목록) 전용이다.
- `tests/e2e/<이름>.spec.ts` — Playwright 테스트(Chromium·WebKit·Firefox).
- `design/prototypes/*.html` — 동작 사양. 컴포넌트는 이 프로토타입의 동작을 옮긴다(옵션 패널, `--slow`는 옮기지 않는다. "Stratum" 표시된 효과는 모두 기본 동작).

## 공용 파일
`src/react/index.ts`, `src/css/components/index.css`, `package.json`, 설정 파일, `src/react/internal/*`, `scripts/tokens.mjs`(생성되는 `tokens.css`·`utilities.css` 포함), `playground/main.tsx`·`playground/styles.css`는 리드만 고친다. 필요한 변경(없는 유틸리티 포함)은 보고서에 적는다. 각 컴포넌트는 자기 폴더와 자기 CSS 파일, 자기 플레이그라운드 페이지(와 그 페이지 CSS), 자기 e2e 파일만 고친다.

## CSS
- 토큰만 쓴다: `var(--color-*)`, `--radius-*`, `--text-*`(+`--line-height`), `--ease-*`, `--dur-fast|dur|dur-slow`, `--control-*` 등. 하드코딩 색 금지(그림자 recipe는 `--shadow-1|2`).
- 클래스는 PgBase처럼 의미 단위(`.btn`, `.btn-secondary`, `.menu`, `.menu-item`). 접두어 없음. 상태는 ARIA/데이터 속성으로(`[aria-selected]`, `[data-state]`).
- 모션: 나타나거나 바뀌는 것 `--ease-out`, 사라지는 것은 더 짧게 `--ease-in`, 가장자리에 붙은 면(패널, 서랍, 시트) `--ease-emph`, spring(`--ease-spring`)은 작은 팝·떠 있는 것에만. 선·하이라이트는 튕기지 않고 감속. 퇴장은 입장보다 빠르게.
- 다시 열기·빠른 연속 입력에서 깜빡이지 않게: 입장은 `@starting-style` 전환이나 `animateOnce`(같은 키의 이전 애니메이션 취소)로. 다시 시작되는 keyframes로 입장을 만들지 않는다.
- 닫히는 동안 크기·배치가 바뀌지 않게: 열린 상태 전용 선택자(`[open]`, `:popover-open`)에 레이아웃을 두지 않는다.
- 예외: 높이를 접는 전환(Accordion, Tabs 프레임 높이)은 `ease-in` 대신 짧은 `ease-out`을 쓴다. `ease-in`이면 펼치다 접을 때 한동안 멈춘 것처럼 보인다.
- 동작 줄이기(`prefers-reduced-motion`, 또는 테스트용 `<html data-motion="reduce">`): 이동·확대 없이 opacity만. `base.css`의 전역 규칙과 `reducedMotion()`을 존중한다.

## React
- 함수 컴포넌트, `ref`는 prop으로(React 19). 네이티브 요소와 속성을 먼저 쓴다(`<dialog>`, `popover`, `popovertarget`, `<input type=checkbox>`).
- 접근성: 역할·이름·키보드(WAI-ARIA APG 패턴), 포커스 이동과 복귀, `aria-live`.
- 내장 문구는 컴포넌트 폴더의 `messages.ts`에 섹션으로 두고(`combobox/messages.ts`의 `comboboxMessages`: 이름, 한국어 `ko`, 영어 `en`), `useMessages(comboboxMessages)`로 읽는다(provider가 없으면 한국어). 문구를 새로 넣으면 `ko`·`en`에 함께 넣고, 섹션의 모양은 `src/react/locale/messages.ts`의 `Messages` 타입에 적는다. 새 섹션은 `locale/tables.ts`(`koMessages`·`enMessages`)에도 넣는다.
- 문구 파일은 컴포넌트를 import하지 않는다(문구 도우미 `locale/text.ts`와 같은 폴더의 순수 함수만). 그래야 번들에 쓰는 컴포넌트의 섹션만 들어간다. `npm run size`가 섹션 목록으로 이를 검사한다.
- 바꿀 수 있게 문구를 prop으로도 열고, prop이 표를 이긴다.
- 의존성 추가 금지(필요하면 보고).

## 테스트
- 단위(`npm test`): 역할·이름·상태·키보드·콜백.
- **브라우저 시험은 노트북에서 돌리지 않는다.** push CI는 타입·단위·빌드·패키지 점검만 한다. 브라우저 시험은 PR과 수동 실행에서만 돈다. 작업 중에는: `scripts/ci-e2e.sh <이름> <바꾼 파일…> -- <spec…>`가 HEAD + 그 파일들만 임시 브랜치 `ci/<이름>`에 올려 그 spec만 돌리고 결과를 보여 준다(`--all`이면 3엔진 전체). 노트북에서는 `npm run typecheck`까지만.
- **눈으로 보는 확인은 CI 스크린샷으로.** `scripts/ci-visual.sh <이름> [화면]`이 HEAD + 작업 트리 전체를 임시 브랜치 `ci/visual-<이름>`에 올리면 그 push가 `.github/workflows/visual.yml`을 돌리고(Chromium, 전체는 3개 작업으로 나눠 약 240장), 끝나면 `screens-*` 결과물을 내려받아 한 폴더로 합쳐 경로와 장수를 알려 준다(기본은 세션 스크래치패드의 `screens/<이름>`, `CI_VISUAL_DIR`로 바꾼다). 실패해도 찍힌 것은 내려받고 0이 아닌 값으로 끝난다. 이미지 읽기 도구로 PNG를 열어 레이아웃·테마·글꼴을 본다. 비교(기준 이미지와의 차이) 시험이 아니다.
  - 찍는 것(`tests/visual/screens.spec.ts`, `playwright.visual.config.ts`): 탐색기 사이트(`site/lib/registry.ts`의 모든 경로 + 홈)와 플레이그라운드(`playground/pages/*.tsx`)의 모든 페이지를 데스크톱 1280×800 라이트·다크와 폰 390×844 라이트(사이트 홈은 폰 다크도)로 전체 페이지 촬영 → `site/<경로>-<뷰포트>-<테마>.png`, `playground/…`. 열린 오버레이(Dialog·Drawer·하위 메뉴·Popover·Tooltip·Combobox 목록·DatePicker 달력·CommandPalette·펼친 토스트) → `states/<이름>.png`. 몇 가지 입장(Dialog·Menu·Toast·Drawer)을 모션 토큰 ×20으로 늘려 0·0.25·0.5·0.75·1 지점에 멈춘 프레임 → `motion/<이름>-<t>.png`. 각 장은 글꼴·애니메이션이 끝난 뒤 찍고, `index.json`에 크기·불러온 글꼴·페이지 오류를 적는다.
  - 화면 좁히기: 두 번째 인자(쉼표 구분)에 경로·페이지 id(`home`, `button`: 두 앱 모두), 앱(`site`, `playground`), 묶음(`states`, `motion`), 상태·프레임 이름(`dialog`, `toasts`, `drawer-in`). 좁히면 작업 하나로 돈다. 수동 실행은 Actions의 Visual 워크플로 `pages` 입력(기본 브랜치에 있을 때).
- 테스트 서버는 빌드된 플레이그라운드(`vite build` + `preview`)다. CSS는 압축돼 있어 시간 토큰이 `.32s`처럼 보일 수 있으니 토큰 값은 `toMs()`/`duration()`으로 읽는다.
- spec은 `@playwright/test`가 아니라 `./fixtures`에서 `test`/`expect`를 가져온다. 페이지는 필요할 때 불러오므로 fixture의 `goto`/`reload`가 `<html data-page>`(페이지가 그려졌다는 표시)를 기다린다.
- **실제 입력**(`page.mouse`, `page.keyboard`, `locator.click`)으로 시험한다. 애니메이션은 끝난 뒤만이 아니라 **중간 상태를 샘플링**한다(위치·크기·opacity). 빠른 연속 입력, 다시 열기, 닫히는 도중 크기 유지, 동작 줄이기를 확인한다. `@axe-core/playwright`로 위반 0.
- **모션은 시계 대신 멈춰서 확인한다.** 동작 전에 `stretch(page)`(모션 토큰 ×20: 느린 러너에서도 확실히 진행 중. 실제 타이머가 끝을 정하는 퇴장(WebKit·Firefox의 Dialog 닫힘 유지 등)을 훑을 때는 `stretch(page, 100)`), 동작 뒤 `seek(page, 비율 | { ms }, 선택자)`로 진행 중인 애니메이션을 멈추고 그 시점으로 옮겨 계산된 스타일을 읽는다. 모양(중간값, 넘침 없음, 단조, 앞 가장자리 먼저)은 `scrub(page, 선택자, 단계, 읽기)`가 멈춘 애니메이션을 한 시계로 처음부터 끝까지 훑어 읽는다. 끝 상태를 보기 전에 `release(page)`(끝내고 토큰 복구). 기다리는 시간이 없고 러너 속도와 무관하며 3엔진에서 돈다. 시간 자체가 대상인 시험(누르고 있으면 빨라지는 반복, 머문 뒤 표시, 스피너 반속)만 실제 시간으로 잰다.
- 애니메이션이 끝나기를 기다릴 때는 고정 `waitForTimeout` 대신 fixture의 `settled(page)`를 쓴다(시간 자체가 시험 대상일 때만 고정 대기).
- Chromium은 모든 시험을 돌린다. WebKit·Firefox는 제목에 `@cross`가 붙은 시험만 돌린다. `@cross`는 엔진마다 실제로 달라지는 것에만 붙인다: top layer 다시 열기·배경막·Esc 계층, 터치·스와이프, 파일 선택, IME, 예전 엔진 크래시 회귀. 새로 만들거나 크게 바꾼 spec은 `--full <spec>`(여러 번 가능)으로 그 파일만 3엔진 전체를 돌리고 나머지는 기본 모드로 둔다. 작업이 러너 한 번에 다 들어가 기다리지 않는다. 모든 spec의 3엔진 전체(`--all`, `all_engines`)는 작업이 러너가 한 번에 받는 수의 두 배라 오래 걸리니 배포 전에만 돌린다. 전체 모드에서도 `@chromium`(axe 검사, 실제 시간을 재는 시험)은 Chromium에서만 돈다.
- axe를 돌리기 전에는 `getByLabel`·`getByRole({ name })` 같은 이름 조회 로케이터를 쓰지 않는다. Firefox에서 Playwright의 이름 조회 뒤 axe가 `ariaLabelledByElements`를 읽으면 페이지가 크래시한다. 포커스는 CSS 로케이터나 `getByTestId`로 준다.
- 날짜에 기대는 테스트는 DOM 요소가 아니라 값(문자열)을 저장한다. 다음 달로 넘어가면 같은 버튼이 다른 날짜로 다시 쓰인다.
- 플레이그라운드 페이지는 컴포넌트 CSS를 직접 import하지 않는다(`components/index.css`를 통해 레이어 안에서 적용되어야 실제 사용 환경과 같다).
