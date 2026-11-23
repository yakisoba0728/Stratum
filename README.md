# Stratum

어떤 앱에나 쓰는 범용 UI 컴포넌트 라이브러리입니다. PgBase 관리자 UI의 디자인 규칙(토큰, 밀도, 모션)을 다듬어 만들었습니다.

- **CSS만으로도 동작합니다.** 토큰, 기본 스타일, 컴포넌트 클래스(`.btn`, `.dialog`, `.menu` …)를 제공합니다.
- **Tailwind v4와 함께 쓸 수 있습니다.** 토큰이 테마 변수가 되어 `bg-accent`, `text-text-hint`, `rounded-md`, `shadow-2`, `ease-spring` 같은 유틸리티가 생깁니다.
- **React 19 컴포넌트를 함께 제공합니다.** 접근성(역할·키보드·포커스)과 모션이 들어 있고, 모든 컴포넌트가 `prefers-reduced-motion`을 지킵니다.

> 상태: 0.0.0, 아직 배포하지 않았습니다. 패키지 이름은 `stratum-ui`(npm에서 비어 있음 확인)로 잡아 두었습니다.

## 설치와 사용

```bash
npm install stratum-ui react react-dom
```

### Tailwind v4와 함께

```css
/* app.css */
@import "tailwindcss";
@import "stratum-ui/tailwind.css";
```

`tailwind.css`는 토큰을 `@theme`에 올리고, 기본 스타일을 `base` 레이어, 컴포넌트 클래스를 `components` 레이어에 넣습니다.

**주의할 점:** Stratum은 디자인 시스템이라 Tailwind 기본값 일부를 자기 값으로 바꿉니다.

| 항목 | Stratum 값 | Tailwind 기본값 |
| --- | --- | --- |
| `text-xs` / `sm` / `base` | 12 / 13 / 14px | 12 / 14 / 16px |
| `text-title`, `text-display` | 18px, 24px (새로 추가) | 없음 |
| `rounded-xs` | 3px | 2px |
| `ease-in`, `ease-out` | Stratum 곡선 | Tailwind 곡선 |
| `font-sans` | Pretendard 우선 | 시스템 글꼴 |

이미 Tailwind 기본값에 맞춰 만든 화면에 섞어 쓴다면 글자 크기가 달라지는 점을 확인하세요.

### Tailwind 없이

```css
@import "stratum-ui/stratum.css"; /* 토큰 + 최소 reset + 기본 + 컴포넌트 */
```

토큰만 필요하면 `stratum-ui/tokens.css`를 쓰세요.

### React

```tsx
import { useState } from "react";
import { Button, ConfirmDialog, Menu, Toaster, toast, Tooltip, IconButton } from "stratum-ui";

export function Example() {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Tooltip content="새로 고침" shortcut="R">
        <IconButton label="새로 고침" icon={<svg viewBox="0 0 24 24" aria-hidden>{/* … */}</svg>} />
      </Tooltip>
      <Menu trigger={<Button variant="secondary">더 보기</Button>} align="end">
        <Menu.Item onSelect={() => toast("복제했습니다")}>복제</Menu.Item>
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
        onConfirm={async () => { await deleteProject(); toast("삭제했습니다"); }}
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

## 컴포넌트

| 묶음 | export | 비고 |
| --- | --- | --- |
| Button | `Button`, `IconButton` | primary·secondary·transparent·danger, md·sm, 로딩(포커스 유지) |
| Dialog | `Dialog`(+`Title`·`Description`·`Body`·`Actions`·`Icon`), `ConfirmDialog` | 네이티브 `<dialog>`, 문구 입력 확인, 비동기 작업 중 상태, 폰에서는 아래 시트 |
| Menu | `Menu`(+`Item`·`Label`·`Separator`·`RadioGroup`·`RadioItem`) | 버튼마다 popover, 미끄러지는 강조, 한글 초성 찾기 |
| Popover | `Popover` | 비모달 패널, 폰에서는 아래 시트 |
| Tooltip | `Tooltip` | 지연·워밍업·미끄러짐, 키보드 포커스 시 바로 표시 |
| Toast | `toast()`, `toast.promise()`, `Toaster` | 카드마다 따로 세는 시간, 마우스를 올리면 펼침·멈춤, 모달 위에 표시 |
| Tabs | `Tabs`(+`List`·`Tab`·`Panels`·`Panel`), `SegmentedControl` | 감속 밑줄, 방향 전환, 높이 따라가기 |
| Selection | `Checkbox`, `CheckboxGroup`, `Radio`, `RadioGroup`, `Switch` | 네이티브 input 스타일링, 모두 선택 3상태 |
| Table | `DataTable`, `SelectionBar`, `Badge` | 정렬(FLIP), 범위 선택, 고정 열, 로딩·빈 상태 |
| Form | `Field`, `Input`, `Textarea`, `SearchInput`, `PasswordInput`, `NumberInput`, `Select`, `Fieldset`, `FormSection`, `SaveBar`, `useFormDirty` | 네이티브 제약 검사, 저장 바 |
| Shell | `AppShell`, `Nav`(+`Brand`·`Search`·`List`·`Section`·`Item`·`Footer`·`RailToggle`), `PageHeader`, `Breadcrumb`, `PageTransition` | 레일 접기, 폰 서랍, 라우터와 무관 |
| SplitView | `SplitView`(+`List`·`Pane`·`PaneHeader`·`PaneBody`·`PaneFooter`·`Status`), `useSplitViewNavigation` | 크기 조절, 미저장 확인, 폰에서는 전체 화면 시트 |

오버레이(Dialog·Popover·Menu·Tooltip)는 모두 `open`·`defaultOpen`·`onOpenChange`로 제어와 비제어를 함께 지원합니다.

## 토큰

토큰의 원본은 `scripts/tokens.mjs` 하나입니다. `npm run tokens`를 실행하면 다음 세 파일이 만들어집니다.
- `src/css/tokens.css`: `:root` 변수
- `src/css/theme.css`: Tailwind `@theme`
- `design/tokens.json`: Pencil 변수

색은 `light-dark()`와 `color-mix()` 식으로 남아 있습니다. 그래서 `--color-accent`만 바꾸면 hover·soft·배경 tint가 함께 따라옵니다. 테마는 기본으로 OS를 따르고, `<html data-theme="light|dark">`로 고정할 수 있습니다.

## 개발

```bash
npm install
npx playwright install chromium webkit firefox   # 처음 한 번
npm run dev        # 플레이그라운드 (playground/pages/*.tsx가 자동으로 목록에 붙음)
npm test           # 단위 테스트 (Vitest + Testing Library)
npm run e2e        # 브라우저 테스트 (Playwright: Chromium·WebKit·Firefox, 실제 입력과 애니메이션 중간값 측정)
npm run typecheck
npm run build      # dist/ (ESM + d.ts, "use client")
```

- 작업 규칙은 [CONVENTIONS.md](CONVENTIONS.md)에 있습니다.
- 디자인은 `design/stratum.pen`(Pencil)에 있습니다. 컴포넌트별 동작 사양 프로토타입은 `design/prototypes/*.html`입니다.

## 알려진 한계

- RTL 레이아웃, 가상 스크롤, 서버 정렬은 아직 없습니다.
- 실제 터치 기기와 스크린리더 낭독은 직접 확인하지 않았습니다. 자동 테스트와 axe 검사만 했습니다.
- WebKit·Firefox는 `overlay`·`display` 전환을 지원하지 않습니다. 그래서 닫을 때 배경막이 바로 사라지는 등 Chromium보다 퇴장이 단순합니다.
