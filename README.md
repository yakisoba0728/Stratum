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
| Combobox | `Combobox` | 입력하며 걸러 고르는 단일 선택, 한글 초성·조합 중 매칭, 비동기 로딩·빈 결과, 자유 입력(`allowCustom`) |
| CommandPalette | `CommandPalette` | ⌘K/Ctrl+K 모달, 그룹·플랫폼별 단축키·최근 항목, 검색 필터, 실행하면 닫힘 |
| TagInput | `TagInput` | Enter/쉼표/붙여넣기로 추가, Backspace로 삭제, 칩 키보드 이동, 중복 방지, 제안 목록 |
| DatePicker | `Calendar`, `DatePicker`, `DateRangePicker`, `parseISODate`, `toISODate` | ARIA 날짜 그리드, 범위·min/max·비활성 날짜, `Intl` 지역화, YYYY-MM-DD 직접 입력, 폰에서는 아래 시트 |
| Drawer | `Drawer`(+`Header`·`Title`·`Description`·`Body`·`Footer`·`Close`) | 네 방향 모달 시트(Dialog 기반), 크기 sm·md·lg·full, 아래 시트 끌어 닫기 |
| ContextMenu | `ContextMenu`(+`Item`·`Label`·`Separator`·`RadioGroup`·`RadioItem`) | 오른쪽 클릭·길게 누르기·Shift+F10, 포인터 위치, 가장자리 뒤집기 |
| HoverCard | `HoverCard` | 지연 미리보기 카드, 카드로 옮겨도 유지, 키보드 포커스로 열림, 터치 무시 |
| Accordion | `Accordion`(+`Item`·`Trigger`·`Content`), `Disclosure` | 하나만·여러 개 열기, ↑/↓·Home/End, 높이가 현재 위치에서 이어짐, `<details name>` CSS만 버전 |
| Avatar | `Avatar`, `AvatarGroup` | 이미지 실패 시 이니셜, sm·md·lg·xl, 겹침과 +N |
| Skeleton | `Skeleton` | text·rect·circle, 화면 전체가 맞춰 반짝임, 동작 줄이기에서 정지 |
| Progress | `Progress`, `Spinner` | 선형·원형, 확정·불확정, progressbar aria |
| Pagination | `Pagination`, `pageItems` | 말줄임, 칸 수 고정, 폰에서 "3 / 18" |
| EmptyState | `EmptyState` | 아이콘·제목·설명·동작 슬롯 |
| Slider | `Slider` | 네이티브 range 기반, 단일·범위, 트랙 클릭 시 미끄러짐, 값 말풍선, 눈금, 폼 제출 |
| FileUpload | `FileUpload`, `acceptsFile`, `formatBytes` | 드롭존(클릭·키보드·드래그), 형식·크기·개수 검증, 파일 목록(진행률·오류·재시도 슬롯) |

오버레이(Dialog·Drawer·Popover·Menu·ContextMenu·Tooltip·HoverCard·CommandPalette)는 모두 `open`·`defaultOpen`·`onOpenChange`로 제어와 비제어를 함께 지원합니다.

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
npm run check:pack # 배포 tarball을 빈 프로젝트에 풀어 Node import와 nodenext 타입 검사를 확인 (build 뒤)
npm run size       # Button 하나만 import한 번들과 전체 번들 크기 비교 (build 뒤)
```

- `dist`는 소스 모듈마다 한 파일이라 tree-shaking이 됩니다(`Button`만 쓰면 약 0.5 kB min).
- 모든 컴포넌트는 서버 렌더링(`react-dom/server`)에서 오류 없이 렌더됩니다(`src/react/internal/ssr.test.tsx`).
- CI(`.github/workflows/ci.yml`)는 typecheck → test → build → check:pack → size → e2e(Chromium·WebKit·Firefox) 순서로 돌립니다.

- 작업 규칙은 [CONVENTIONS.md](CONVENTIONS.md)에 있습니다.
- 디자인은 `design/stratum.pen`(Pencil)에 있습니다. 컴포넌트별 동작 사양 프로토타입은 `design/prototypes/*.html`입니다.

## 알려진 한계

- RTL 레이아웃, 가상 스크롤, 서버 정렬, 여러 달 달력, 세로 Slider는 아직 없습니다.
- 실제 터치 기기와 스크린리더 낭독은 직접 확인하지 않았습니다. 자동 테스트와 axe 검사만 했습니다.
- WebKit·Firefox는 `overlay` 전환이 없어 React 컴포넌트(Dialog·Popover·Menu)가 퇴장을 대신 붙잡아 보여 줍니다. CSS만 쓰는 경우, `<form method="dialog">`로 닫는 경우, 그 밖의 팝오버 기반 부품(Select 목록 등)은 여전히 바로 사라집니다. 이 엔진에서 닫히는 Popover·Menu는 잠시 top layer 밖에 그려지고, 휴대폰 시트의 배경막은 그림자로 대신합니다.
- HoverCard 안의 버튼·링크는 포인터로만 쓸 수 있습니다(Tab으로 카드 안에 들어가지 못합니다).
- CSS만 쓰는 `<details name>` Accordion은 Chromium에서만 높이가 움직입니다. WebKit·Firefox에서는 바로 열리고 닫힙니다.
- 이번에 추가한 15종은 Tailwind 없이(`stratum.css`만) 쓰는 경우를 아직 확인하지 않았습니다.
