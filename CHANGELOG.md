# 변경 기록

**한국어** · [English](CHANGELOG.en.md)

## 0.6.2

### 고친 것
- VirtualList(그리고 그 위의 MessageList·LogViewer·ActivityFeed, DataTable `virtualize`): 목록이 `display: none` 아래로 숨으면(닫힌 탭 패널, 접힌 칸) 읽던 위치를 잃던 것. 숨은 동안 모든 항목이 0으로 재어져 그 크기를 그대로 저장했고, 스크롤 위치·뷰포트도 0으로 읽어 범위가 맨 위로 갔음. 다시 보이면 브라우저가 스크롤 위치를 돌려놓아도 항목이 실제보다 짧게 놓여 있어 다른 곳이 보였음. 이제 숨은 동안에는 마지막으로 읽은 위치·크기를 그대로 두고, 상자 없는 항목의 0 크기는 받지 않으며, 스크롤러에 쓰지 않음(끝 따라가기·앵커링·`scrollToIndex`는 그 위치만 옮김). 다시 보이면 그 위치를 먼저 되돌림. 숨은 채로 마운트되어도(아직 열지 않은 탭) `initialAlign="end"`면 보일 때 끝에서 시작함.
- SplitView: 상세 칸이 닫혀 있으면 페이지가 옆으로 19px 스크롤되던 것. 닫힌 칸(폭 0, 숨김) 안의 크기 조절 손잡이가 루트의 끝 밖으로 19px 나가 있었고, 숨긴 상자도 스크롤 폭에는 들어감. 손잡이를 칸 폭(+목록 쪽 5px)보다 넓어지지 않게 하고 안의 그립도 그 안으로 자름. 열려 있을 때의 잡는 폭(24px)과 모양은 같음.

## 0.6.1

### 고친 것
- 내장 문구를 컴포넌트별로 나눔. 0.6.0까지는 모든 문구가 한 모듈(`locale/messages.js`)에 있어서, 컴포넌트 하나만 써도 모든 컴포넌트의 한국어·영어 문구가 번들에 들어갔음. TimeRangePicker의 범위 계산(`timerangepicker/ranges.js`)과 FileUpload의 크기 표시(`fileupload/files.js`)도 함께 들어갔음(0.6.0에서 gzip 약 11KB). 이제 각 컴포넌트는 자기 폴더의 문구(`combobox/messages.js` 등)만 가져오고, 번들에는 쓰는 컴포넌트의 문구만 들어감. 예: Combobox만 쓰면 gzip 16.1KB → 9.5KB(0.5.0은 11.6KB), Alert만 쓰면 8.1KB → 1.3KB.
- `koMessages`·`enMessages`, 타입 `Messages`·`PartialMessages`, `LocaleProvider`의 `messages` 덮어쓰기는 그대로. 단 `koMessages`·`enMessages`를 import하면 모든 컴포넌트의 문구가 번들에 들어감.
- Stat: 상태 점을 StatusDot 컴포넌트 대신 같은 마크업으로 그림. 모양과 읽는 말은 같고, Stat을 쓰는 번들에 StatusDot의 아이콘이 따라 들어가지 않음.

### 개발
- `npm run size`(CI)가 컴포넌트 몇 개의 번들에 든 문구 섹션을 세어, 쓰지 않는 섹션이나 범위·크기 계산 모듈이 들어가면 실패함.

## 0.6.0

### 새 기능
- **계층·탐색:** `Tree`(APG 트리 뷰), `Menubar`(Menu를 쓰는 메뉴 막대), `TableOfContents`(스크롤을 따라가는 목차), `Cascader`(여러 단계 선택).
- **모바일·끌기·안내:** `BottomNav`(폰 하단 탭, `--bottomnav-space` — 붙어 있는 SaveBar와 토스트가 그 위에 섬), `Sortable`(의존성 없는 끌어서 정렬, 목록 사이 옮기기, `arrayMove`·`moveBetween`), `Transfer`(두 목록 사이 옮기기), `Tour`(단계별 안내).
- 내장 문구에 tree·cascader·menubar·tableOfContents·bottomNav·sortable·transfer·tour 구역(ko·en).
- **표시 컴포넌트:** `Carousel`(scroll-snap·여러 장·루프, 자동 넘김은 기본 꺼짐), `Timeline`, `DataList`(키-값), `Image`·`ImageGroup`·`Lightbox`, `Rating`, `Highlight`(+`highlightRanges`).
- **상태 컴포넌트:** `StatusDot`(+상태 함수 `statusTone`·`statusRank`·`worstStatus`·`statusOrder`·`statusTones`·`isStatusName`), `StatusStrip`(+서버용 집계 `summarizeStatus`·`uptimePercent`·`uptimeStatus`·`entryStatus`·`formatUptime`), `IncidentBanner`(+`incidentTone`).
- **`Watermark`**(보호 옵션은 보안이 아님), **`Marquee`**(멈춤 버튼, 동작 줄이기에서 스크롤).
- **Stat:** `status`·`tone`·`dot` — 시작 쪽 색 띠, 라벨 앞 StatusDot, 라벨 뒤에 상태 낱말을 읽음. `Stat.Chart`에 `placement="bottom"|"end"`.
- 내장 문구에 carousel·timeline·dataList·image·lightbox·rating·statusDot·statusStrip·incidentBanner·marquee 구역(ko·en).
- **TimePicker·DateTimePicker:** 시간 입력(930·9:30·오후 9:30·3시 5분 직접 입력, 흐리면 locale 표기로 정리, `step` 분 간격 목록 팝오버, min·max·`isTimeDisabled`·`seconds`, `hourCycle`). DateTimePicker는 날짜와 시간을 한 값으로(YYYY-MM-DDTHH:mm), min·max의 날에는 시간도 제한, 한쪽만 채우면 빈 칸이 오류. `name` 폼 제출과 reset. 순수 함수 `parseTime`·`formatTime`·`parseISOTime`·`timeSlots`.
- **TimeRangePicker:** 대시보드용 상대·절대 시간 범위 — 빠른 선택, 최근 사용(앱이 저장), 시작·끝 입력(`now-6h`·`now/d`·`2026-12-14 09:00`), 범위 달력, ◀ ▶·범위 넓히기(min·max에 닿으면 멈춤), 로컬·UTC 전환, `name`·`fromName`·`toName` 폼 제출. 순수 함수 `resolveTimeRange`·`formatTimeRange`·`shiftTimeRange`·`zoomTimeRange`·`parseRelative`(서버에서도).
- **Scheduler:** 월·주·일·목록 일정표. 빈 칸 클릭·끌기·Enter로 범위 선택(`onSelect`), 일정 끌어 옮기기·끝 늘이기·Alt+화살표(`onEventChange`), 키보드로 옮기면 포커스가 따라가고 알림. 격자는 APG grid, 주 시작·형식은 Calendar와 같은 규칙, 서버 렌더는 `now`·`date`로.
- **색 고르기:** `ColorPicker`(트리거+팝오버, `ColorPicker.Area`·`Slider`·`Field`·`Swatches`로 직접 짜기), `ColorArea`·`ColorSlider`·`ColorSwatch`·`ColorSwatchPicker`·`ColorField`. 부품이 한 상태를 나눠 써 회색·검정에서도 색상 유지, 값은 hex(투명하면 #rrggbbaa), `name` 폼 제출과 reset. 순수 함수 `parseColor`·`formatColor`·`formatHex`·`normalizeHex`·색 공간 변환·`contrastRatio`(서버에서도).
- 내장 문구에 timePicker·dateTimePicker·timeRangePicker·scheduler·colorArea·colorSlider·colorSwatch·colorField·colorPicker 구역(ko·en).
- **차트:** `ChartBase`(선형·시간·띠 척도, locale 눈금, 단위, 기준선·구간 표시, 끌어서 범위 고르기, `syncId`, 표로 보기) 위에 `TimeSeriesChart`·`BarChart`(누적·묶음, 시간 축)·`DonutChart`, 그리고 `Sparkline`·`Heatmap`. 척도와 단위 도우미(`timeTicks`·`formatTimestamp`·`formatUnit`·`formatDuration` 등)도 export.
- **`Gantt`:** 차트와 같은 시간 척도 위의 일정표. 점검 시간, 지금 선, 진행률, 이정표, 키보드 이동과 확대, 반복 일정 `expandRecurrence`.
- **`StageBar`:** 단계별 waterfall과 p95 초과 표시(빗금·아이콘·글자), 비율 모드.
- **`QRCode`:** 의존성 없는 인코더 `encodeQR`, 로고 자리, 불러오는 중·만료 상태.
- **`SignaturePad`:** 압력·속도로 굵기를 바꾸는 서명, PNG·SVG data URL, 폼·Field 연동.
- **`AngleSlider`:** 각도 다이얼(APG slider), 눈금에 붙기, 폼·Field 연동.
- 내장 문구에 chart·gantt·stageBar·qrCode·signaturePad·angleSlider 구역(ko·en).
- **레이아웃·편집:** `ButtonGroup`(붙은 버튼 묶음, Button·IconButton이 그 크기·변형·비활성을 기본값으로 따름), `SplitButton`(주 동작 + 메뉴), `Splitter`(N칸 크기 조절, 접기·저장·중첩·RTL), `ScrollArea`(덮개 스크롤바), `Editable`(제자리 편집, 비동기 저장 실패 시 되돌림).
- **가상 스크롤 — `VirtualList`·`useVirtualizer`:** 의존성 없이 크기를 재고 화면을 고정. 가로·RTL, 아래에서 시작, 끝 따라가기, 양 끝에서 더 불러오기.
- **`LogViewer`·`useLogBuffer`:** 10만 줄 이상의 스트리밍 로그, 영역 안 찾기(정규식), 레벨·ANSI 색, 줄 선택, 끝 따라가기.
- **`ActivityFeed`:** 실시간 활동 타임라인(feed 패턴). 보는 동안 자리를 고정하고 "새 이벤트 N개"를 보여 줌.
- **Chat 부품:** `MessageList`·`Message`·`MessageBubble`·`MessageAttachment`·`TypingIndicator`·`MessageDivider`·`Composer`(IME 조합 중 Enter 무시)·`StreamingText`·`messageGroups`.
- **`RichTextEditor`:** execCommand 없는 서식 편집기. 허용 목록 정리(`sanitizeHtml`·`safeHref`), 자체 실행 취소, Markdown 입력 규칙, 한글 IME 안전, 폼·Field.
- **`Mentions`:** 캐럿 자리에 제안을 띄우는 @멘션. 여러 접두어, 초성 거르기, 비동기 제안, `parseMentions`.
- 내장 문구에 splitButton·splitter·editable·virtualList·logViewer·chat·activityFeed·richTextEditor·mentions 구역(ko·en).

### 동작 변경
- `Stat.Chart`는 높이가 고정(`--stat-chart-height`, 기본 32px)이고 안의 차트(svg·div·span·canvas)가 그 칸을 채움. 기존 32px 스파크라인은 모양 그대로.
- RelativeTime: `numeric="auto"`의 지난주·다음 주가 locale의 주 시작을 따름(Calendar와 같은 규칙). de-DE·en-GB 등은 월요일부터 셈. ko·en-US는 그대로.
- NumberInput: 입력 locale의 자릿수 구분 기호를 받음(ko·en `1,234.5`, de `1.234,5`). 입력 중 글자는 그대로 두고 칸을 떠나면 숫자(`1234.5`)로 바뀜, 폼에는 늘 그 숫자. ko·en 소수 step 칸의 `1,234`는 이제 1234.
- `LocaleProvider locale=""`는 locale을 주지 않은 것과 같음(바깥 provider, 없으면 기본).
- SelectionBar 영어 이름 "Selection" → "Selected items"(Combobox와 같게).

### 고친 것
- LocaleProvider: `messages` 덮어쓰기에 `undefined`로 준 키(`{ empty: flag ? "…" : undefined }`, `Partial`이라 타입을 통과)가 표의 문구를 지워 이름표가 비고, `status` 같은 함수 항목은 부르다 깨지던 것. 이제 빠진 키처럼 표의 문구를 씀.
- LocaleProvider: `locale="ko_KR"`처럼 잘못 쓴 한국어 태그에서 날짜·숫자는 ko-KR로 물러나는데 문구는 영어 표였던 것. 이제 한국어 표.
- Calendar·DatePicker·DateRangePicker: `YYYY-MM-DD`가 아닌 `value`·`min`·`max`·`defaultMonth`(`"23/11/2026"`)가 오면 렌더 중 RangeError로 트리가 무너지던 것. 달 부분만 맞는 값(API 시각 `"2026-11-23T10:00:00Z"`)은 그려지지만 날짜에 Tab 정거장이 없던 것. 이제 실제 날짜가 아닌 값은 비어 있는 것으로 보고(`defaultMonth`는 `"2026-11"`도 받음), DatePicker는 그 글자를 형식 오류와 함께 보임.
- SelectionBar: 영어 `unit`(`" selected"`)의 앞 공백이 화면에서 사라져 "3selected"로 보이던 것.
- Menu·ContextMenu 하위 메뉴: 부모 메뉴가 아직 커지며 들어오는 중에 키보드로 빠르게 열면(↓·End·↑·→) 그 순간의 부모 상자에 맞춰 자리를 잡아 부모 가장자리에 2–4px 겹친 채 남던 것. 이제 부모가 자리를 잡은 뒤 다시 배치.
- Combobox(여러 개 선택 포함)·Mentions: 목록이 막 열리거나 닫힌 직후에 누른 키가 한 박자 늦은 열림 상태를 보던 것. 맞는 것이 없어 빈 줄만 보이는 목록이 입력으로 막 열렸을 때 바로 누른 Enter가 폼을 제출했고, 고르기·Escape로 목록이 막 닫힌 뒤 바로 누른 Enter는 폼에 가지 못했으며, Mentions에서는 Escape 직후의 ↓가 닫은 목록을 다시 열었음.
- RelativeTime 등 `<html lang>`을 따르는 컴포넌트가 lang 변경을 다음 렌더 때에야 반영하던 것.
- `LocaleProvider locale=""`에서 문구는 영어, 날짜·숫자는 ko-KR로 어긋나던 것.
- 주 정보가 없는 엔진(Firefox)에서 Gantt·차트의 주가 늘 일요일부터라 de-DE 등에서 Calendar와 어긋나던 것. 이제 모두 Calendar의 규칙.
- 가상 스크롤(VirtualList·LogViewer·ActivityFeed·Chat 메시지 목록): 위로 스크롤하며 처음 재는 항목의 크기 보정이 휠·터치 스크롤을 끊던 것. Safari에서는 긴 휠 한 번이 80px쯤에서 멈췄고 iOS 관성 스크롤도 멈췄음. 이제 스크롤하는 동안 보정을 미뤄 보이는 내용을 고정하고, 스크롤이 멈추면 한 번에 반영.
- IncidentBanner: `sticky` 배너 아래의 sticky TopNav가 둘 다 화면 맨 위에 붙어 배너 뒤에 가려지던 것. 이제 TopNav가 배너 높이(`--incidentbanner-height`)만큼 아래에 붙음.

### 사이트
- Props 표의 영어 기본값 세 곳을 라이브러리 문구에 맞춤(Textarea `limitMessage`, NumberInput `rangeMessage`, OtpInput `incompleteMessage`).

## 0.5.0

### 새 기능
- **영어 지원 — `LocaleProvider`:** `<LocaleProvider locale="en-US">`로 감싸면 모든 컴포넌트의 내장 문구(이름표, 빈 목록, 상태 안내, 오류 문구, 화면 읽기 프로그램 알림)가 영어로, 날짜·숫자·정렬의 기본 locale이 그 locale로. `locale`이 ko로 시작하면 한국어 표, 그 밖의 언어는 영어 표. `messages`로 컴포넌트별로 덮어쓰고(`{ combobox: { empty: "Nothing found" } }`), 컴포넌트의 prop이 둘 다 이김. 안쪽 provider가 바깥 것을 대신함. `koMessages`·`enMessages`와 `Messages`·`PartialMessages` 타입도 export. provider가 없으면 지금처럼 한국어(동작 변화 없음). 한글 초성 검색은 어느 언어에서도 켜져 있음.

### 문서
- 영어판 `README.en.md`·`CHANGELOG.en.md`·`CONVENTIONS.en.md`. README에 언어 절.

### 사이트
- 영어판: 머리의 언어 메뉴(한국어/English)로 바꿈. 처음에는 브라우저 언어를 따르고 고른 언어를 기억, `?lang=en`으로 공유. 모든 페이지의 글·예시 데이터·코드 샘플이 두 언어로(초성 검색처럼 한국어 처리를 보여 주는 데모는 영어판에서도 한국어 데이터).
- 랜딩 홈 다듬기: 제목 옆에 설명 문단, 앱 창이 다음 구역으로 이어지는 띠 위에 섬. "신경 쓴 것"을 번호 붙은 세 열 격자로(모션은 이 페이지에서 동작 줄이기를 켜 보는 스위치, React 19는 ref 예시까지 모든 항목에 작은 실물). "직접 써 보기"에 인라인 Calendar, 메뉴 칸의 오른쪽 클릭 영역이 칸을 채움. 구역마다 한 줄 설명, 띠와 흰 바탕이 번갈아 오도록. 좁은 화면에서는 제목·설명·버튼·설치 명령 순서.

## 0.4.1

코드베이스 전체 감사(6개 부분을 처음부터 끝까지 읽고 재현 시험으로 확인)에서 나온 결함 62건을 고쳤습니다. 각 결함은 회귀 시험으로 남았습니다(단위 시험 1,151 → 1,247).

### 동작 변경
- 폼 reset 규칙 통일: 값을 가진 컨트롤은 제어하지 않으면 `defaultValue`로, 제어하면 마운트 때 값을 `onValueChange`로 알리며 돌아감. 전에는 제어 Combobox(multiple 포함)·TagInput은 비웠고, 제어 ToggleGroup은 아무것도 안 했고, DatePicker·DateRangePicker는 reset을 무시했고, OtpInput 제어는 빈 값으로 갔음. Listbox·ToggleGroup은 `form`으로 묶인 바깥 폼의 reset도 받음.
- Combobox: 클릭·셰브론·부모 `open`으로 연 목록은 첫 옵션을 미리 강조하지 않음(친 글이 있을 때만). ↓/↑는 고른 옵션에서 시작.
- 유틸리티: 겹치는 클래스는 좁은 쪽이 이김(Tailwind와 같은 순서) — `m-auto mt-4`, `mx-auto ms-4`, `my-auto mt-2`, `overflow-hidden overflow-y-auto`, `place-items-center items-start`, `size-8 w-4`, `truncate overflow-visible`에서 전에는 넓은 쪽이 이겼음.
- 유틸리티 `break-words`는 `overflow-wrap: break-word`(전에는 `anywhere`라 flex·grid 항목이 한 음절 폭으로 눌림). 예전 값은 새 `wrap-anywhere`.
- 차례로 들어오는 것은 간격이 점점 줄어드는 곡선(i번째 지연 = 한 칸 × (1 − 0.88ⁱ)/0.12). 일정 간격으로 가다 몇 개째에서 잘려 그 뒤가 한꺼번에 튀어나오던 것 — DataTable 행(9번째부터), Tabs 패널 줄, PageTransition(13번째부터 애니메이션 없이 먼저 보임), Menu·Popover 항목, Reveal 묶음. CheckboxGroup '모두 선택' 연쇄도 갈수록 빨라짐.
- 라이트 `--color-warning` `#a35c00` → `#a15b00`(바탕 위 대비 4.47 → 4.55).

### 고친 것 — 오버레이
- Tooltip: 모바일에서 버튼을 길게 눌러 설명을 본 뒤 그 버튼을 다음에 탭해도 반응이 없던 것(롱프레스 뒤 click이 오지 않는 Android Chrome). `open`으로 띄워 둔 툴팁이 근처 툴팁에 자리를 내준 뒤 돌아오지 않던 것.
- Dialog·Drawer·ConfirmDialog·Popover: 앞쪽에 DatePicker나 닫힌 Popover가 있으면 `data-autofocus` 필드로 초점이 가지 않던 것. 이제 초점을 받을 수 있는 첫 표시 요소를 고르고, 없으면 Popover는 패널이 받음.
- HoverCard: 트리거가 영역의 마지막 링크면 카드 안에서 Tab이 돌던 것.
- CommandPalette: 다시 열면 지난 검색어의 비동기 결과가 남던 것, ⌘K/Ctrl+K를 누르고 있으면 열고 닫기를 되풀이하던 것.
- Popover·Menu·Tooltip·ContextMenu·Select·Combobox: 스크롤바가 보이는 데스크톱에서 오른쪽 끝 패널이 스크롤바 밑으로 들어가던 것(한계를 보이는 폭으로).
- ContextMenu: 화면 읽기 프로그램이 보이지 않는 "바로 가기 메뉴" 글자를 읽던 것.
- ContextMenu: `transform`·`filter`·`contain: paint`가 걸린 요소 안에서는 메뉴가 누른 곳이 아니라 그 요소의 위치만큼 밀려(크기 변환이면 비율대로) 열리던 것.
- Popover·Menu·ContextMenu: 감싼 요소에 건 `--popover-w` 같은 상속값을 처음 열 때 크기를 재며 빠뜨려, 기본 `align="end"` Popover가 처음 한 번 트리거 끝에서 벗어나던 것.

### 고친 것 — 폼
- Field: reset해도 오류 줄·`aria-invalid`가 남고 `validate`가 reset 전 메시지로 유효한 폼의 제출을 막던 것.
- 한글 자판에서 SaveBar ⌘S/Ctrl+S(브라우저 저장 창이 뜸)·SearchInput ⌘K가 안 먹던 것. 공통 판정 `isKey`로 CommandPalette·Nav·SplitView와 같게.
- NumberInput: `value={NaN}`(예: `parseInt("")`)이면 무한 렌더로 화면이 무너지던 것(이제 빈 칸). 전각 숫자("１２")를 버리던 것. 빈 칸에서 ↑가 min을 건너뛰던 것. min 없으면 휴대폰 키패드에 '-'가 없던 것(음수를 받으면 `inputmode="decimal"`, iPhone은 `text`).
- Select: options가 바뀌어 값이 목록에서 사라지면 화면은 '선택하세요'인데 옛 값이 제출되고 `required`도 통과하던 것. 타입어헤드 중 Space가 선택·열기로 처리되던 것.
- CheckboxGroup '모두 선택': 연출(최대 약 270ms) 동안 제출·FormData에 일부만 담기던 것(이제 체크·폼 데이터는 즉시, 상자만 차례로). 값이 그대로인 reset 뒤 해제로 보이고 누르면 전부 해제되던 것.
- RadioGroup: `name` 없이 폼 안에 두면 생성된 이름이 제출되던 것.
- Slider·FileUpload: `<fieldset disabled>` 안에서도 누르기·끌어 놓기로 값이 바뀌던 것(OtpInput 포함 비활성 모습). Slider: 빠르게 끌다 한 렌더 안에 원래 값으로 돌아오면 마지막 이동이 버려지던 것.
- OtpInput: 끌어 놓은 "123-456"이 정리 전에 길이로 잘리던 것.

### 고친 것 — 고르기
- Combobox: 값이 있는 칸을 클릭해 연 뒤 Enter를 누르면 값이 조용히 첫 옵션으로 바뀌던 것. 글을 다 지우고 Enter를 누르면 첫 옵션이 골라지던 것(이제 비워짐).
- Combobox·TagInput 한글 검색: 입력 중간 상태('성'→서울, '붓'→부산, '닭'→달걀)가 아무것도 못 찾아 음절마다 "결과가 없습니다"가 깜빡이던 것. 겹자음 낱자(ㅄ, ㄳ)도 두 초성으로 찾음.
- TagInput: 거부된 항목이 둘 이상 남으면 고칠 때마다 다시 검사돼 덜 친 값이 태그로 들어가던 것.
- Calendar: 제자리로 끝나는 키(max에서 →, 주 첫날에서 Home) 뒤 다른 칸에 입력하면 포커스가 달력으로 튀던 것.
- DatePicker: 이미 값인 날을 골라도 패널이 닫히지 않던 것. 하이픈 없는 여덟 자리(`20261123`)도 받음(iPhone 숫자 키패드에는 '-'가 없음).
- TagGroup: 부모가 서버 응답 뒤 지우면 포커스가 페이지로 떨어지고 삭제 안내가 없던 것. `onRemove` 그룹의 비활성 태그 글자가 테두리에 붙던 것.
- Listbox: 타입어헤드 "ba"가 아직 맞는 Banana를 건너 Bamboo로 가던 것. 같은 글자를 되풀이하면 그 글자로 시작하는 항목을 차례로 돎.
- ToggleGroup: `disabled`여도 숨은 입력이 제출되던 것. `form` prop 추가.

### 고친 것 — 데이터
- DataTable: 제어 `columnSizes`에 항목이 없는 열은 앱이 반영하지 않아도 바꾼 너비가 남던 것. 행 탐색(기본)에서 `loading`이 켜지면 포커스가 문서 처음으로 떨어지던 것(이제 로딩 중 표에, 끝나면 원래 행으로).
- SplitView: 한글 자판에서 J/K가 안 먹던 것. "버리고 이동" 뒤 포커스가 사라지던 것. 창 내용을 `key`로 다시 마운트하면 토스트가 footer에 겹치던 것. `SplitView.List` 자체가 스크롤되면 현재 항목을 따라가지 않던 것.
- RelativeTime·`formatRelative`: 같은 해 1월을 "작년", 같은 날 22시간 전을 "어제", 같은 달을 "다음 달"이라 하던 것 — 이제 달력 경계를 실제로 넘을 때만 낱말(주는 일요일 시작, `timeZone` 기준), 아니면 숫자. 1분 안의 미래("40초 후")가 15초씩 멈춰 있던 것. `Infinity`·범위 밖 숫자·알 수 없는 `timeZone`에 화면이 깨지던 것.
- AnimatedNumber·Meter·Calendar(DatePicker·DateRangePicker 포함): 잘못된 `locale`(`ko_KR` 같은)에 화면이 깨지던 것(이제 한국어로).
- `.stat-grid`: 마지막 줄이 덜 차면 빈 칸이 회색 덩어리로 보이던 것.

### 고친 것 — 틀·모션
- AppShell: 900px 이하에서 드로어를 마우스로 누른 채 밖에서 떼면 드래그가 남아 닫힌 뒤에도 드로어가 걸려 있던 것. 현재 페이지가 접힌 그룹·섹션 안이면 메뉴를 열 때 포커스가 드로어 밖에 남던 것.
- Nav: 현재 항목 위에 항목이 더해지거나 빠지면 강조가 다른 항목 위에 남던 것, 숨은 채 마운트되면 강조가 안 보이던 것. Nav.Search ⌘K가 열린 대화상자 뒤에서 드로어를 열던 것. 아바타 이니셜 대비 4.49 → 본문 글자색.
- Tabs: 나가는 패널이 틀의 안쪽 여백을 무시하고 가장자리로 튀었다 사라지던 것(여백 있는 `Tabs.Panels`).
- Toast: 등장이 스프링 곡선이라 이동 대부분이 첫 프레임에 끝나 툭 나타나 보이던 것(이제 아래에서 올라와 살짝 넘쳤다 내려앉음). 떠 있는 동안 창 폭이 바뀌면 첫 줄이 잘리던 것. 포커스가 든 토스트를 코드로 닫으면 남은 토스트의 시간이 멈춘 채 남을 수 있던 것.
- Reveal: 화면보다 훨씬 긴 요소(기본 화면 약 6개, `threshold={0.3}`이면 약 3개 넘는 높이)가 끝내 나타나지 않던 것.

### 고친 것 — 나머지
- CodeBlock: `/\/*$/`처럼 `/*`·`//`가 든 정규식 아래 코드가 주석 색이 되던 것. `language="constructor"`·`"__proto__"`에 렌더가 오류로 무너지던 것(서버 렌더 포함). JSX 글 속 `'`, 여러 줄 HTML 속성값, tsx 제네릭, `props.type` 같은 키워드 이름 속성, CSS 선택자 목록 줄의 색. 따옴표 없는 긴 낱말에서 강조가 제곱 시간(4만 자 17초)이던 것. 인쇄하면 `maxHeight` 아래와 긴 줄 끝이 잘리던 것.
- Card.Header: 부가 요소(배지·메뉴 버튼)를 둘 이상 넣으면 겹치던 것. PricingTable.Plan: children이 둘 이상이면 카드에 열이 하나 더 생기던 것(이제 `.plan-extra` 하나에). 제외 기능 대시 대비 2.84 → 3:1 이상.
- Badge: 긴 글자가 말줄임표 없이 잘리던 것(글자는 `.badge-label`에). Kbd: `keys="Mod++"`에서 `+` 키가 사라지던 것. Avatar: `aria-labelledby`만 주면 보조 기술에서 숨겨지던 것.
- `Nav.Brand`의 `mark`에 `<svg>`를 주면 크기가 정해지지 않아 타일 밖으로 커지던 것: TopNav처럼 아이콘 크기로, `<img>`는 타일을 채움.
- `copyText`·CopyButton·CodeBlock: 권한 정책이 클립보드 쓰기를 막은 iframe(`allow="clipboard-write"` 없음)에서는 Clipboard API를 건너뛰고 copy 명령을 클릭 안에서 바로 실행(전에는 거절을 기다린 뒤라 사용자 동작 밖이었음).

### 사이트
- 랜딩 홈을 글자 중심의 담백한 구성으로 다시 짬: 왼쪽 정렬 제목과 설명, 실제 동작하는 앱 화면, 구분선으로 나눈 특징 목록(키 조합·초성 검색·CSS 한 줄·이 페이지에 바로 적용되는 강조색 견본), 칸이 선을 함께 쓰는 견본판, 색인식 전체 목록. 오로라·그라데이션 글자·떠 있는 카드·마키·숫자 띠는 뺌.
- 문서 페이지: 데스크톱에서 머리가 스크롤과 함께 지나감, 큰 제목과 리드 문단, 읽기 좋은 본문 폭, 1280px부터 오른쪽에 현재 위치가 표시되는 "이 페이지" 목차, 점무늬 없는 미리보기 바닥, 촘촘한 사이드바와 랜딩과 같은 로고.
- 토스트가 문서 페이지에서 사이드바를 뺀 영역의 가운데에 떠 화면 가운데에서 비껴 보이던 것: 화면 가운데로.
- 사이트에 표시되는 버전을 package.json에서 읽음(0.4.0 배포 뒤에도 v0.3.0으로 나오던 것).

## 0.4.0

### 호환성 깨짐
- **Combobox 타입:** `ComboboxProps`가 `ComboboxSingleProps | ComboboxMultipleProps` 유니언이 됨(단일 선택 사용법은 그대로, `interface X extends ComboboxProps`만 깨짐).
- **RTL에서 `align="start"`:** Popover·Menu·HoverCard가 RTL에서 트리거의 오른쪽 가장자리에 맞춰짐(LTR은 그대로).
- **패널 `data-side`:** `above`/`below` 대신 `top`/`bottom`(옆이면 `left`/`right`). Tooltip `placement`는 `side`의 옛 이름으로 계속 동작.
- **Separator**가 `<div>` 대신 `<span>`(문단 안에 둘 수 있음; ref 타입과 `div.separator` 선택자).
- **SaveBar `docked={false}`**는 ⌘S와 나가기 확인이 기본으로 꺼짐(`shortcut`·`warnOnUnload`로 켬).
- **Pagination 링크 모드:** `onPageChange`를 주면 수식키 없는 왼쪽 클릭이 href를 따르지 않음(Ctrl/⌘/가운데 클릭은 새 탭). 비활성 끝에도 `href`(+`aria-disabled`)가 붙고 `PaginationLinkProps.href`가 필수 `string`.
- **Toast:** 톤 없는 `handle.update()`가 loading 토스트를 neutral로 바꿔 시계가 돎.
- **폼 reset:** 단일 Combobox·TagInput·OtpInput도 네이티브 form reset 뒤 `defaultValue`로 돌아감. `form="id"`로 폼 밖에 있어도 reset·`required`가 닿음.
- **reset.css:** 클래스가 붙은 `<ul>`·`<ol>`은 여백·들여쓰기·글머리표가 없음(`list-disc`·`list-decimal`로 되돌림).
- **PageHeader 설명**이 넓은 화면에서도 줄바꿈. **DataTable 셀 탐색**에서 정렬하지 않는 머리글의 Enter가 열 크기 손잡이로 들어감.

### 새 컴포넌트
- **랜딩:** TopNav(+`Brand`·`Links`·`Link`·`Group`·`Actions`; 위에 붙음, 스크롤되면 흐림, 좁으면 Drawer, `--topnav-bg`, `scrollTarget`, `collapseOn="container"`), Footer(+`Columns`·`Column`·`Link`·`Bottom`), PricingTable(+`Plan`; 월간·연간, 포함·제외 기능, 추천 배지, subgrid로 줄 맞춤), Testimonial, Reveal·`useReveal`(첫 화면 아래 것만 한 번 떠오름, 동작 줄이기·JS 없이도 보임).
- **데이터:** Stepper(`steps`, `aria-current="step"`, 가로·세로, 지나온 단계로, 차오르는 연결선, 좁은 틀에서 "단계 2/4 · 이름"), Tag·TagGroup(톤, 지우기·토글, grid 탐색, 선택 none·single·multiple), Stat(+`Label`·`Value`·`Delta`·`Help`·`Chart`, `.stat-grid`), AnimatedNumber(`Intl.NumberFormat`, roll·count, 보조 기술엔 최종값만), Meter·`meterTone`(low·high·optimum 톤, 막대·원형).
- **동작:** CopyButton·`copyText`(polite 알림), CodeBlock(제목·언어·복사·줄 번호·줄바꿈·`maxHeight`, 의존성 없는 색칠, `--code-*`)과 인라인 `.code`, Toggle, ToggleGroup(하나·여러 개, 미끄러지는 배경, `name` 폼), Toolbar(+`Group`·`Separator`, APG 도구 모음), Listbox(늘 펼쳐진 선택 목록, 그룹·설명·아이콘).

### 오른쪽에서 왼쪽(RTL)
- `dir="rtl"` 아래에서 여백·위치·모서리가 논리 속성으로 뒤집히고, 가리키는 아이콘과 옆에서 들어오는 움직임(Drawer, 셸 서랍, SplitView 시트, 스위치, Progress, Slider)이 거울처럼 바뀜. OtpInput은 코드라 LTR 유지.
- ←/→가 방향을 따름: Tabs·Calendar·TagInput·SplitView 손잡이·가로 Slider(오른쪽이 최솟값)·Menu 하위 메뉴·DataTable 셀·Combobox 칩. ContextMenu는 누른 곳 왼쪽으로 열림.
- Tooltip `placement="start" | "end"`(AppShell 레일 툴팁이 씀).

### 새 기능
- **Combobox:** 옵션 그룹(`group`, `role="group"`, 걸러서 빈 그룹 숨김)과 여러 개 선택(`multiple`, `value: string[]`: 토글하며 목록은 열린 채, 지울 수 있는 칩, 값마다 hidden input, `required`는 값으로 검사, 폼 reset은 `defaultValue`로, 문구 `removeLabel`·`addedMessage`·`removedMessage`·`listLabel`·`requiredMessage`).
- **Menu·ContextMenu:** `Menu.CheckboxItem`(`menuitemcheckbox`, 토글해도 열린 채, `closeOnSelect`)과 하위 메뉴 `Menu.Sub`·`SubTrigger`·`SubContent`(→/Enter/Space로 열고 ←/Esc로 닫기, 머물면 열리고 안전 삼각형으로 대각선 이동 유지, 자리 없으면 반대쪽, 폰에서는 '뒤로' 행이 있는 시트). `Menu.RadioItem`에 `closeOnSelect`.
- **DataTable `keyboardNavigation="cell"`:** WAI-ARIA 데이터 그리드. 표가 Tab 정거장 하나, 화살표·Home/End·Ctrl+Home/End·PageUp/PageDown으로 칸 이동, 머리글에서 Enter/Space로 정렬, Space·Shift+Space·Shift+↑/↓로 선택, 위젯 하나뿐인 칸은 바로 그 위젯, 여럿이면 Enter/F2로 들어가고 Esc로 나옴. 칸을 옮길 때 행을 다시 그리지 않음. 기본 `"row"`는 그대로.

- **오버레이 배치:** Popover·Menu·HoverCard·Tooltip에 `side`(top·bottom·start·end, left·right)·`align="center"`·`sideOffset`·`alignOffset`·`arrow`. 자리가 없으면 뒤집히고 화면 안으로 밀림, 화살표 끝에서 자람, `data-align`·`--available-height`.
- **Tabs:** 세로(`orientation`), 수동 활성화(`activation="manual"`), 스크롤 버튼(`List scrollButtons`), 링크 탭(`List links` + `Tab href`/`renderLink`, `<nav>` + `aria-current="page"`).
- **Select:** 옵션 `group`·`description`·`icon`, `fitContent`, `matchTriggerWidth`(`--anchor-width`).
- **CommandPalette:** `trigger`, 하위 페이지(`children`, Backspace·Esc로 뒤로), `filter` 점수 함수, 제어형 `search`, `loading`, 비동기 `onSearch`(취소·지연).
- **DataTable:** 서버 정렬(`manualSort`), 열 표시(`columnVisibility` + `DataTable.ColumnsMenu`), 열 크기 조절(포인터·키보드·RTL·고정 열, `columnSizes`, 끝날 때 한 번 `onColumnSizeChange`).
- **폼 검증:** Field `validate`·`name`, `Form validationErrors`(서버 오류, 첫 칸 포커스, 값을 고치면 사라짐), `FormValidationContext`, README의 `useActionState` 예.
- **Button·IconButton `href`**(같은 모양의 `<a>`, 비활성·로딩 처리), Tooltip `delay`·ReactNode `content`, Nav.Search `shortcut={false}`, PageHeader·EmptyState·Alert `level`, Progress·Skeleton `size`, Badge `max`, `Stat.Delta tone="warning"`, `addDays`·`addMonths`·`todayISO`, SplitView `sheet="never"`, AppShell `embedded`·`--shell-height`, SearchInput 기본 이름 "검색", Calendar 기본 이름.
- **랜딩 CSS:** `.container`, `.section`(inline-size 컨테이너), `.eyebrow`, `.hero`, `.feature-grid`·`.feature`·`.icon-tile`, `.bento`(`.bento-cell-top`), `.cta-band`, `.logo-cloud`, `.media`, 정적 `.table`, `.bg-grid`·`.bg-dots`·`.bg-glow`, `.reveal`.
- **토큰·유틸리티:** `--color-fill`·`fill-strong`·`accent-fill`·`line-overlay`, `--text-md`(16/24)·`--text-hero|headline|lead`, `--container-*`; `text-hero|headline|lead`, `text-balance|pretty`, `max-w-6xl|7xl`, `aspect-*`, `xl:`, `list-disc|decimal`, 논리 여백 `ms-*`·`me-*`·`ps-*`·`pe-*`. Toaster 위치 `--toaster-inset-inline-start|end`·`--toaster-offset`.

### 화면 다듬기
- 라이트 페이지 배경을 밝히고(#E3E8ED → #ECEFF4) 다크 표면을 한 단계 올림(카드 대 배경 1.02 → 1.07:1), 다크 테두리 11%, 다크 배경막 72%. 반경 단계 4·6·8·12, 패널 간격 8px.
- 회색 채움을 반투명 fill로: secondary·비활성 버튼, neutral 배지, Kbd, 아바타, 현재 페이지가 페이지 배경에서 사라지던 것.
- 읽기 전용과 비활성 필드 구분, 필드 라벨 본문색, 터치 화면에서 입력 16px(iOS 확대 방지)·누름 영역 40px.
- Palette·Combobox 키보드 하이라이트는 부드러운 채움이고 첫 키 이후에만. CodeBlock 기본 색이 차분해짐(키워드 빨강 → 강조색, 두 테마 4.5:1 이상). 다크 `.cta-band-accent` 톤 다운.

### 고친 것
- **DataTable 셀 탐색:** 칸 안의 Menu·Select와 충돌하던 것(Esc로 메뉴가 안 닫힘), Firefox에서 표 틀이 Tab 정거장이 되던 것, 체크박스 모양·행 구분선.
- **Toaster:** 스와이프 리스너 누수, 언마운트 뒤 멈춤, 숨은 탭에서 시간이 흐르던 것(`visibilitychange`).
- **Tooltip:** 모달 Dialog 안에서 말풍선 위에 머물 수 없던 것(WCAG 1.4.13), 제어 `open`이 숨은 뒤 다시 뜨지 않던 것.
- **입력:** SearchInput·NumberInput 읽기 전용에서 값이 바뀌던 것, Nav.Search·SearchInput이 `defaultPrevented`를 무시하던 것.
- **접근성:** Select·Listbox 옵션 이름이 보이는 글자보다 좁던 것, Stepper 버튼 이름(WCAG 2.5.3), 다크 팔레트 키캡 대비.
- **모션:** 페이지를 열 때 AnimatedNumber 자리·Stepper 체크·TagInput·Combobox 칩이 모두 튀어 들어오던 것(새로 생긴 것에만), 팔레트 하이라이트가 미끄러지지 않던 것, Firefox에서 Progress·Meter 원형 고리가 늘 가득 차던 것(숫자 calc), CodeBlock을 Firefox에서 골라 복사하면 줄바꿈이 빠지던 것.
- **그 밖:** Menu 하위 메뉴에 준 `id`가 연결을 끊던 것, Listbox에 준 `onClick`이 고르기를 막던 것, OTP 칸 찌그러짐, Card.Header 겹침, 비활성 칩의 ×, 달력 제목 간격, FormSection이 섹션 폭으로 쌓임, `--savebar-space` 충돌, 고정 그룹 머리글 위 틈, Toolbar 클릭 정거장(WebKit), 좁은 틀의 SplitView.
- **패널 배치:** 닫힌 패널을 잴 때 주인이 정한 인라인 폭을 잃어, 오른쪽 가장자리로 맞추는 배치(RTL start, LTR end)가 그 차이만큼 어긋나던 것.
- **DataTable:** 접히는 행을 지우는 대비 타이머가 멈춘 애니메이션의 행을 지우지 않음.

### 사이트·시험
- 탐색 사이트(`npm run site`): 랜딩 홈(TopNav·히어로·실제 동작하는 미니 앱·벤토·코드·CTA·Footer)과 모든 컴포넌트 페이지. 새 컴포넌트 16종 페이지를 더하고 기존 페이지를 새 API로 갱신.
- `scripts/ci-visual.sh`: CI에서 사이트·플레이그라운드 전 페이지를 데스크톱·폰, 라이트·다크로 찍어 내려받음(열린 오버레이·애니메이션 프레임 포함).

### CI
- `scripts/ci-e2e.sh --full <spec>`: 새로 만들거나 바꾼 spec만 WebKit·Firefox에서도 전부 돌림. 작업이 러너 한 번에 다 들어가 전체 실행이 25분 남짓에서 12분으로. apt 설치는 dpkg fsync·문서를 빼서 빠르게.

## 0.3.0

### 호환성 깨짐
- **Toast:** tone 없는 `toast(message)`의 기본 톤이 `success`에서 `neutral`(아이콘 없음)로 바뀜. 성공을 뜻했다면 `{ tone: "success" }`를 명시하세요. `toast.promise`는 그대로이고, 톤 없는 `handle.update`는 계속 기존 톤을 유지합니다.
- **Drawer:** `Drawer.Close`와 머리의 닫기 버튼이 Esc와 같은 닫기 요청이 되어, `dismissible={false}`(작업 중 등)일 때 닫지 않고 튕기며 거절(전에는 무시하고 닫음). 닫지 않는 제어 부모도 존중.

### 강제 색상(Windows 고대비)
- 배경 채움·그림자로만 그리던 가장자리·상태·포커스가 강제 색상 모드에서 사라지던 것을 고침. 모든 규칙은 `@media (forced-colors: active)` 안에만 있어 평소 모습과 크기는 그대로.
- 가장자리: Popover·Menu·Select·Combobox·HoverCard·Dialog·Drawer·CommandPalette·Tooltip·Toast·Alert·SaveBar는 시스템 텍스트 색 테두리, Button·IconButton은 버튼 테두리, 비활성은 GrayText.
- 상태: 체크박스·라디오·스위치, 슬라이더, 진행 표시줄, 탭 밑줄·세그먼트, 페이지네이션 현재 쪽, AppShell 내비 현재 항목, DataTable 선택 행, 달력의 선택한 날·범위, 메뉴·목록·명령 팔레트 강조가 Highlight/HighlightText로.
- 포커스: 키보드 고리는 Highlight 외곽선(메뉴·목록 강조, 태그 칩, 내비 검색, SplitView 손잡이 포함). 평소 투명 외곽선을 깔던 컨트롤은 그 외곽선이 늘 보이는 테두리가 되지 않게 포커스 때만 켬.
- 구분선·스켈레톤·배지 점·키 캡·브레드크럼 꺾쇠·스피너도 시스템 색으로, OTP 입력의 숨은 글자·캐럿이 칸 위에 비치지 않게.

### 새 prop·API
- **Dialog·Drawer `trigger`**(요소 또는 렌더 함수, Popover·Menu와 같은 모양): 상태 없이 열기. 트리거에 `aria-haspopup="dialog"`·`aria-expanded`·`aria-controls`가 붙고 닫으면 포커스가 트리거로 돌아감. ConfirmDialog도 받음.
- **`Dialog.Close`**(`DialogClose`): 감싼 버튼이 Esc와 같은 닫기 요청을 보냄(자식 onClick에서 preventDefault하면 건너뜀).
- **warning 톤:** `Dialog.Icon tone="warning"`, `ConfirmDialog tone="warning"`(확인 버튼은 primary), Toast `warning`(polite로 읽음)·`neutral`.
- **Select·Combobox·DatePicker·DateRangePicker `open`·`defaultOpen`·`onOpenChange`**(Popover·Menu와 같은 의미): 클릭·키·입력·Esc·바깥 클릭·blur·선택 후 닫힘이 한 번씩 알리고, 부모가 거절하면 닫힌 채. disabled/readOnly 동안은 `open`이어도 보이지 않음.
- **IconButton** `size="md"`(40px, md Button과 같은 높이)·`loading`(Button과 같은 스피너·aria-busy, 포커스 유지, 누름 무시).

### 고친 것
- 비활성·로딩 중인 IconButton에 hover 배경이 깔리지 않음.

## 0.2.0

### 새 컴포넌트
- **Alert**(+`Title`·`Description`·`Actions`): neutral·info·success·warning·danger 톤과 톤별 아이콘(`icon={null}`로 숨김), 동작 슬롯, `onDismiss` 닫기 버튼(기본 "닫기"). 기본은 알림 역할 없는 블록이고 `live`일 때만 status/alert.
- **Card**(+`Header`·`Title`·`Description`·`Body`·`Footer`): outline·elevated, 여백 none–lg, `interactive` + `.card-link`로 카드 전체를 누를 수 있게.
- **Separator**(가로·세로, 기본 장식 / `decorative={false}`면 separator 역할), **Kbd**(`keys="Mod+K"`가 Mac ⌘·그 밖 Ctrl, 하이드레이션 불일치 없음), CSS **`.link`**.
- **OtpInput**: 네이티브 input 하나를 칸으로 그려 붙여넣기·문자 자동 완성(`one-time-code`)·IME·폼 제출이 그대로 동작. 숫자·영숫자, 전각 숫자·하이픈 정리, `mask`, Field 연동, 서버에서도 부를 수 있는 `cleanOtp`.
- **RelativeTime**: `<time datetime>`에 "방금·3분 전·어제", 제목에 전체 날짜, `threshold`를 넘으면 날짜로. 인스턴스가 타이머 하나를 나눠 쓰고, 서버·하이드레이션 렌더는 props만으로 정해져(`now` 또는 UTC 날짜) 불일치가 없음. `formatRelative`·`formatAbsolute`.

### 새 prop·API
- Toaster `hotkey`(기본 Alt+T / ⌥T, `false`로 끔): 가장 최근 토스트의 버튼으로 바로 가고 그동안 시간이 멈춤.
- AppShell `shortcut`(⌘\ / Ctrl+\ 끄기), SplitView `shortcuts`(J/K 끄기)·`onSizeCommit`(조절이 끝날 때 한 번).
- TagInput `statusLabel`, DatePicker·DateRangePicker `prevLabel`·`nextLabel` 전달.
- `useMergedRefs`(렌더마다 떼었다 붙이지 않는 병합 ref), `useFormReset`(내부), `returnFocus`의 fallback.
- `data-motion-exempt` 속성: 앱 요소를 전역 동작 줄이기 규칙에서 뺌.
- z-index 토큰 `--z-sticky`·`--z-sticky-over`.

### 고친 것
- **폼 reset:** 네이티브 form reset 뒤 FileUpload·CheckboxGroup·RadioGroup·Textarea·Select·NumberInput·SearchInput·Slider가 처음 값으로 돌아감(제어 컴포넌트는 onValueChange/onFilesChange로 알림).
- **readOnly:** Combobox·TagInput·DatePicker·DateRangePicker가 `readOnly`에서 값이 바뀌지 않음(목록 열기, Backspace·칩 ×·붙여넣기, Alt+↓).
- **IME:** Safari에서 한글 조합을 확정하는 Enter(keyCode 229)가 Combobox·TagInput 옵션을 고르지 않음. SearchInput은 조합 중 Escape로 지우지 않음.
- **제어 값 거절:** NumberInput·DatePicker·DateRangePicker에서 부모가 받지 않은 값은 입력란에서도 되돌아가 제출되지 않음.
- **Field:** 제출 시 실제로 틀린 컨트롤로 포커스(범위 선택기의 끝 날짜). 오류는 blur·제출 때만 alert로, 입력 중 같은 종류의 문구 변화는 다시 알리지 않음. Combobox·FileUpload 변경도 form `input` 이벤트가 되어 Field 오류가 풀리고 SaveBar가 들음.
- **NumberInput·Slider:** 단계 이동·맞춤이 step·min·현재 값의 소수 자릿수를 지킴(2.5 → 3.5, min 0.5·step 1), 0..0.7 step 0.1의 마지막 눈금, 앱의 포인터 핸들러 호출, 두 손잡이의 min/max가 서로의 값까지(APG).
- **Dialog:** `<form method="dialog">` 제출이 닫기 요청을 거쳐 `dismissible={false}`·preventDefault·닫지 않는 부모를 존중. 막을 수 없는 네이티브 닫기 뒤에도 `open`이 true면 다시 열려 스크롤 잠금·모달 스택이 어긋나지 않음.
- **ConfirmDialog:** 이전 열림의 느린 onConfirm이 새 열림에 작용하지 않음. 문구 불일치 메시지를 읽어 주고(role="alert"), 성공 뒤 완료 버튼이 새 제목을 전함.
- **Menu·ContextMenu·Popover:** 직접 준 aria-label을 트리거 이름으로 덮지 않음, Menu.Label이 RadioGroup 이름이 됨, 고른 뒤 다른 입력란으로 옮긴 포커스를 빼앗지 않음, 제목 없는 Popover는 트리거가 이름.
- **HoverCard:** 클릭으로 생긴 포커스는 카드를 붙잡지 않음. **Drawer.Body:** 나중에 넘친 내용도 키보드로 스크롤.
- **Tooltip:** 지연 중 앵커가 사라지면 표시 취소, 말풍선 위로 포인터를 옮겨도 닫히지 않음(WCAG 1.4.13), 자식의 className·style·핸들러와 합쳐짐.
- **Toast:** 사라진 토스트를 `update()`하면 핸들이 새 토스트로 옮겨 감(`toast.promise` 포함). 메시지를 늘 있는 polite·assertive 라이브 영역으로 읽어 줌.
- **CommandPalette:** ⌘K/Ctrl+K가 입력한 글자로 동작(Colemak 등), 옵션 id 충돌 없음.
- **DataTable:** 포커스가 있던 행이 빠지면 다음 행으로 포커스·현재 행이 옮겨 감. SelectionBar가 닫힐 때 포커스를 표로 돌려줌. 큰 데이터에서 빠지는 행 처리 선형·일괄, 보이는 범위 밖 행은 미끄러짐 생략, 500행 초과는 모션 없이, 인라인 columns로 매 렌더 다시 정렬하지 않음. 빈 상태 role="status", 스크롤 영역은 실제로 넘칠 때만 Tab 정지, 열린 선택 막대가 마지막 행을 가리지 않음, 비제어 선택은 rows에서 빠진 행의 id를 정리.
- **Tabs:** 선택된 탭이 사라지면 첫 활성 탭으로(제어형은 onValueChange), 탭 정지점 유지, 요소 배지가 렌더마다 애니메이션하지 않음, 빠진 탭 크기 관찰 해제.
- **AppShell·PageHeader:** JSX 제목이 셸 전체를 매번 다시 그리던 문제, 고정 헤더(폰은 상단 바) 아래에 가려진 요소에 포커스가 오면 그만큼 스크롤(헤더 안 포커스는 그대로, WCAG 2.4.11), 인쇄 시 한 화면에서 잘리지 않음, ⌘\는 입력란·폰에서 동작하지 않음, 레일 검색 칸에 키보드로 들어오면 펼쳐짐.
- **SplitView:** 손잡이 잡는 영역 24px(WCAG 2.5.8), 상세 칸 포커스 윤곽선, 버림 확인을 이름 있는 그룹으로.
- **Progress** max ≤ 0, **Pagination** 현재 페이지 Ctrl/⌘ 클릭, AppShell·SplitView·`reducedMotion()`이 matchMedia 없는 환경에서 크래시하지 않음.
- **병합 ref:** React 19 ref 정리 함수를 버리고 매 렌더 사용자 ref에 null을 주던 것(모든 컴포넌트가 `useMergedRefs`로). `useControllable`은 제어→비제어 전환 때 마지막 값 유지, `returnFocus`는 떨어진 대상으로 포커스를 보내지 않음.

### 접근성·스타일
- 키보드 하이라이트에 Menu와 같은 안쪽 강조 링: Select·Combobox·TagInput 제안·CommandPalette(WCAG 2.4.7·1.4.11). 포커스된 선택 날짜에 안쪽 링.
- 라이트 `--color-border-control`을 진하게(배경 대비 2.55 → 3.13:1, WCAG 1.4.11).
- OS 동작 줄이기에서도 Popover·Menu·Tooltip·HoverCard가 짧게 페이드(`data-motion="reduce"`와 같아짐). Dialog·Drawer·Selection·SplitView의 `data-motion="reduce"` 전환을 0s로.
- 한국어 줄바꿈 `overflow-wrap: break-word`(좁은 flex·grid 항목이 한 글자 폭으로 접히지 않음). `max-sm:`이 640px 미만에서 `max-md:`를 이김.
- Avatar 이니셜을 본문색으로(작은 아바타에서 surface-3 위 힌트색 4.48:1 → WCAG 1.4.3 통과).
- 체크박스·라디오 오류 role="alert", SaveBar 개수 aria-atomic, 인쇄 시 떠 있는 SaveBar·Toaster 숨김.

### 배포·CI
- 패키지에 `default` 조건·`main`·`module`·`types`·`./package.json` export: `require()`·Jest·옛 해석기에서 불러올 수 있음. peer는 `react`/`react-dom` `^19.0.0`.
- CI가 master push를 중간에 취소하지 않고 생성 파일 불일치를 잡음. 배포는 master 위의 태그만, prerelease는 `next` 태그로.
- README: 지원 브라우저(Chrome/Edge 123, Safari 17.5, Firefox 129), 동작 줄이기 예외, CI 설명·알려진 한계 갱신.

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
