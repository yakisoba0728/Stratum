# 변경 기록

## 0.1.1

- 공개 npm에 `@yakihyuk0728/stratum-ui`로 배포합니다(`stratum-ui`는 기존 `stratumui`와 비슷하다며 npm이 거부). 라이선스는 Apache-2.0입니다(`LICENSE`). GitHub Packages(비공개)에는 이 버전까지만 `@yakisoba0728/stratum-ui`로 올렸고, 다음 버전부터는 npm에만 올립니다.

## 0.1.0

첫 묶음입니다. GitHub Packages(비공개)에만 `@yakisoba0728/stratum-ui`로 올렸습니다.

### 구성
- **CSS:** 토큰(`tokens.css`), 유틸리티 클래스(`utilities.css`), 전체 묶음(`stratum.css`: 토큰 + 최소 reset + 기본 + 컴포넌트 + 유틸리티를 레이어로), 컴포넌트 클래스. 색은 `light-dark()`·`color-mix()` 식이라 `--color-accent` 하나로 파생 색이 따라오고, `<html data-theme>`로 테마를 고정할 수 있습니다.
- **Tailwind 의존 제거, 자체 유틸리티 클래스:** Tailwind 없이 `flex`, `gap-2`, `p-4`, `text-text-hint`, `bg-surface-2`, `rounded-md`, `md:grid-cols-2` 같은 클래스를 Stratum이 직접 제공합니다. 간격은 4px 격자, 색 클래스는 토큰 이름, 반응형 접두사(`sm: md: lg: max-sm: max-md:`)는 레이아웃 계열에만 있고 임의값·상태 변형은 없습니다. 유틸리티는 컴포넌트 클래스를 이기고, 레이어 밖의 앱 CSS는 둘 다 이깁니다. `tailwind.css`·`theme.css`는 없어졌습니다.
- **플레이그라운드:** 시작하기(설치·CSS·React 예시, 복사 버튼), 테마(강조색 프리셋·직접 입력으로 실제 컴포넌트 미리보기, 영역별 라이트·다크, 토큰 견본), 유틸리티(전체 클래스 검색, 반응형 접두사) 페이지.
- **React 19 컴포넌트:** React를 쓰는 모듈에만 `"use client"`(순수 함수는 서버에서도 호출 가능), 하위 부품은 이름 있는 export도 제공, 서버 렌더·하이드레이션 불일치 없음, 접근성(역할·키보드·포커스), `prefers-reduced-motion` 존중, 문구 기본값은 한국어(prop으로 변경).

### 컴포넌트
- **Button:** `Button`, `IconButton` — primary·secondary·transparent·danger, md·sm, 로딩 중 포커스 유지.
- **Dialog:** `Dialog`(+`Title`·`Description`·`Body`·`Actions`·`Icon`), `ConfirmDialog` — 네이티브 `<dialog>`, 문구 입력 확인, 비동기 작업 상태, 폰에서는 아래 시트.
- **Menu:** `Menu`(+`Item`·`Label`·`Separator`·`RadioGroup`·`RadioItem`) — popover 기반, 미끄러지는 강조, 한글 초성 찾기.
- **Popover:** `Popover` — 비모달 패널, 폰에서는 아래 시트.
- **Tooltip:** `Tooltip` — 지연·워밍업·미끄러짐, 키보드 포커스 시 바로 표시.
- **Toast:** `toast()`, `toast.promise()`, `Toaster` — 카드별 시간, 마우스를 올리면 펼침·멈춤, 모달 위 표시.
- **Tabs:** `Tabs`(+`List`·`Tab`·`Panels`·`Panel`), `SegmentedControl` — 감속 밑줄, 방향 전환, 높이 따라가기.
- **Selection:** `Checkbox`, `CheckboxGroup`, `Radio`, `RadioGroup`, `Switch` — 네이티브 input, 모두 선택 3상태.
- **Table:** `DataTable`, `SelectionBar`, `Badge` — 정렬(FLIP), 범위 선택, 고정 열, 로딩·빈 상태.
- **Form:** `Field`, `Input`, `Textarea`, `SearchInput`, `PasswordInput`, `NumberInput`, `Select`, `Fieldset`, `FormSection`, `SaveBar`, `useFormDirty` — 네이티브 제약 검사, 저장 바.
- **Shell:** `AppShell`, `Nav`(+하위 부품), `PageHeader`, `Breadcrumb`, `PageTransition` — 레일 접기, 폰 서랍, 라우터와 무관.
- **SplitView:** `SplitView`(+`List`·`Pane`·`PaneHeader`·`PaneBody`·`PaneFooter`·`Status`), `useSplitViewNavigation` — 크기 조절, 미저장 확인, 폰에서는 전체 화면 시트.
- **Combobox:** `Combobox` — 입력하며 걸러 고르는 단일 선택, 한글 초성·조합 중 매칭, 비동기 로딩·빈 결과, 자유 입력.
- **CommandPalette:** `CommandPalette` — ⌘K/Ctrl+K 모달, 그룹·단축키·최근 항목, 검색 필터.
- **TagInput:** `TagInput` — Enter/쉼표/붙여넣기로 칩 추가, 키보드 이동·삭제, 중복 방지, 제안 목록.
- **DatePicker:** `Calendar`, `DatePicker`, `DateRangePicker`, `parseISODate`, `toISODate` — ARIA 날짜 그리드, 범위·min/max·비활성 날짜, `Intl` 지역화, 직접 입력.
- **Drawer:** `Drawer`(+하위 부품) — 네 방향 모달 시트, 크기, 아래 시트 끌어 닫기.
- **ContextMenu:** `ContextMenu` — 오른쪽 클릭·길게 누르기·Shift+F10, 포인터 위치.
- **HoverCard:** `HoverCard` — 지연 미리보기 카드, 키보드 포커스로 열림.
- **Accordion:** `Accordion`, `Disclosure` — 하나만·여러 개 열기, 현재 높이에서 이어지는 열고 닫기.
- **표시:** `Avatar`, `AvatarGroup`, `Skeleton`, `Progress`, `Spinner`, `Pagination`, `EmptyState`.
- **입력:** `Slider`(단일·범위, 네이티브 range 기반), `FileUpload`(드롭존, 검증, 파일 목록).

### 배포·품질
- 소스 모듈마다 파일을 따로 내보내(`preserveModules`) `sideEffects`와 함께 tree-shaking이 됩니다. `Button`만 가져오면 약 0.5 kB(min)입니다.
- 서버 렌더링(`react-dom/server`)에서 모든 컴포넌트가 오류 없이 렌더됩니다.
- 배포 tarball을 빈 프로젝트에 풀어 Node import와 `moduleResolution: nodenext` 타입 검사를 확인합니다(`npm run check:pack`).
- CI(GitHub Actions): 타입 검사, 단위 테스트, 빌드, 패키지 점검, 크기 점검, Chromium·WebKit·Firefox 브라우저 테스트.
- WebKit·Firefox에서도 Dialog·Popover·Menu의 닫힘 애니메이션이 보입니다(대체 구현).
- `PageTransition`이 진입하는 동안 화면 고정(`position: fixed`) 자식이 움직이지 않습니다.
- `Field`: 오류가 보이는 입력에서 키 입력이 사라지던 문제와, 처음 그릴 때 힌트가 떠오르던 문제를 고쳤습니다.
- Next.js(webpack)에서 `@import ... layer()`가 깨지지 않도록 `stratum.css`를 한 파일로 펼쳐 배포합니다.
- Toaster·Calendar·DataTable·SplitView·Tabs의 서버/클라이언트 첫 렌더 불일치를 없앴습니다.
- 동작 줄이기에서도 진행 표시(Spinner·원형 Progress·버튼·토스트·저장 바·Combobox 스피너)는 느리게 계속 돕니다.
