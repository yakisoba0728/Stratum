import type { ComponentType } from "react";
import { tr } from "./i18n";

// Every page of the explorer: the sidebar, the command palette, the home grid and the router all read this list.
// Each page file only exports its component (default); its title and summary live here so the list needs no page code.

export type Category = "액션" | "오버레이" | "피드백" | "폼" | "데이터 표시" | "탐색·레이아웃" | "랜딩";
export const CATEGORIES: Category[] = ["액션", "오버레이", "피드백", "폼", "데이터 표시", "탐색·레이아웃", "랜딩"];

// The category keys stay Korean (pages refer to them); this is the name shown for one in this visit's language.
const CATEGORY_LABELS: Record<Category, string> = {
  "액션": tr("액션", "Actions"),
  "오버레이": tr("오버레이", "Overlays"),
  "피드백": tr("피드백", "Feedback"),
  "폼": tr("폼", "Forms"),
  "데이터 표시": tr("데이터 표시", "Data display"),
  "탐색·레이아웃": tr("탐색·레이아웃", "Navigation & layout"),
  "랜딩": tr("랜딩", "Landing"),
};
/** The category's display name: `categoryLabel("폼")` is "Forms" in English. */
export const categoryLabel = (category: Category): string => CATEGORY_LABELS[category];

type Loader = () => Promise<{ default: ComponentType }>;
export interface PageEntry {
  /** The route: #/<id>. */
  id: string;
  /** In this visit's language (a component's own name where the page is named after it). */
  title: string;
  category: Category;
  /** One line under the title (and in search), in this visit's language. */
  summary: string;
  /** The exports this page covers. */
  exports: string[];
  /** Other words that find it in search, in both languages. */
  keywords?: string[];
  load: Loader;
}

const p = (id: string, title: string, category: Category, summary: string, exports: string[], load: Loader, keywords?: string[]): PageEntry =>
  ({ id, title, category, summary, exports, load, keywords });

export const PAGES: PageEntry[] = [
  p("button", "Button", "액션", tr("누르면 무언가 하는 버튼.", "A button that does something when pressed."), ["Button", "IconButton"], () => import("../pages/button"), ["버튼", "아이콘 버튼", "icon button"]),
  p("link", tr("링크", "Link"), "액션", tr("글 속의 링크.", "A link inside text."), [".link"], () => import("../pages/link"), ["link", "a", "링크", "앵커", "anchor"]),
  p("kbd", "Kbd", "액션", tr("키를 키 모양으로.", "Keys drawn as keys."), ["Kbd"], () => import("../pages/kbd"), ["단축키", "키보드", "shortcut", "keyboard"]),
  p("toggle", "Toggle·ToggleGroup", "액션", tr("눌린 채로 남는 버튼.", "A button that stays pressed."), ["Toggle", "ToggleGroup"], () => import("../pages/toggle"), ["토글", "토글 버튼", "pressed", "toggle button"]),
  p("toolbar", "Toolbar", "액션", tr("버튼 여러 개를 Tab 한 번으로.", "Many buttons, one Tab stop."), ["Toolbar"], () => import("../pages/toolbar"), ["도구 모음", "툴바", "tool bar"]),
  p("buttongroup", "ButtonGroup", "액션", tr("붙어 있는 버튼 묶음.", "Buttons joined into one bar."), ["ButtonGroup", ".btn-group"], () => import("../pages/buttongroup"), ["버튼 묶음", "버튼 그룹", "button group", "segmented buttons"]),
  p("splitbutton", "SplitButton", "액션", tr("주 동작과 옆의 메뉴.", "A main action with a menu beside it."), ["SplitButton"], () => import("../pages/splitbutton"), ["분할 버튼", "드롭다운 버튼", "split button", "dropdown button"]),
  p("copybutton", "CopyButton", "액션", tr("눌러서 복사.", "Press to copy."), ["CopyButton", "copyText"], () => import("../pages/copybutton"), ["복사", "클립보드", "copy", "clipboard"]),

  p("dialog", "Dialog", "오버레이", tr("하던 일을 멈추고 답을 받는 창.", "A window that pauses work for an answer."), ["Dialog", "ConfirmDialog"], () => import("../pages/dialog"), ["모달", "대화상자", "확인", "modal", "confirm"]),
  p("drawer", "Drawer", "오버레이", tr("가장자리에서 나오는 창.", "A panel that slides in from an edge."), ["Drawer"], () => import("../pages/drawer"), ["서랍", "시트", "패널", "sheet", "panel", "side panel"]),
  p("popover", "Popover", "오버레이", tr("버튼 옆에 뜨는 작은 창.", "A small window next to its button."), ["Popover", "PopoverClose"], () => import("../pages/popover"), ["팝오버", "말풍선", "flyout"]),
  p("tooltip", "Tooltip", "오버레이", tr("올려 두면 뜨는 짧은 설명.", "A short hint on hover."), ["Tooltip"], () => import("../pages/tooltip"), ["툴팁", "도움말", "hint", "help"]),
  p("hovercard", "HoverCard", "오버레이", tr("링크에 머물면 뜨는 미리보기.", "A preview when you rest on a link."), ["HoverCard"], () => import("../pages/hovercard"), ["호버 카드", "미리보기", "hover card", "preview"]),
  p("menu", "Menu", "오버레이", tr("버튼으로 여는 동작 목록.", "A list of actions behind a button."), ["Menu"], () => import("../pages/menu"), ["메뉴", "드롭다운", "dropdown", "dropdown menu"]),
  p("contextmenu", "ContextMenu", "오버레이", tr("오른쪽 클릭 메뉴.", "The right-click menu."), ["ContextMenu"], () => import("../pages/contextmenu"), ["컨텍스트 메뉴", "우클릭", "context menu", "right click"]),
  p("commandpalette", "CommandPalette", "오버레이", tr("Ctrl+K로 여는 검색.", "Search opened with Ctrl+K."), ["CommandPalette"], () => import("../pages/commandpalette"), ["명령 팔레트", "검색", "command palette", "search", "cmdk"]),

  p("toast", "Toast", "피드백", tr("잠깐 떴다 사라지는 알림.", "A notice that comes and goes."), ["toast", "Toaster"], () => import("../pages/toast"), ["토스트", "알림", "스낵바", "notification", "snackbar"]),
  p("alert", "Alert", "피드백", tr("페이지에 남는 안내.", "A notice that stays on the page."), ["Alert"], () => import("../pages/alert"), ["경고", "안내", "배너", "banner", "callout", "warning"]),
  p("progress", "Progress", "피드백", tr("얼마나 됐는지.", "How far along it is."), ["Progress", "Spinner"], () => import("../pages/progress"), ["진행률", "스피너", "로딩", "spinner", "loading", "progress bar"]),
  p("skeleton", "Skeleton", "피드백", tr("불러오는 동안의 자리.", "Placeholders while loading."), ["Skeleton"], () => import("../pages/skeleton"), ["스켈레톤", "로딩", "loading", "placeholder"]),
  p("emptystate", "EmptyState", "피드백", tr("보여 줄 게 없을 때.", "When there's nothing to show."), ["EmptyState"], () => import("../pages/emptystate"), ["빈 상태", "empty state", "blank"]),
  p("meter", "Meter", "피드백", tr("용량이나 점수 같은 값.", "A value like usage or a score."), ["Meter", "meterTone"], () => import("../pages/meter"), ["미터", "게이지", "사용량", "gauge", "usage"]),

  p("field", "Field·Input", "폼", tr("레이블, 힌트, 오류가 붙은 입력.", "Inputs with a label, hint and error."), ["Field", "Form", "Input", "Textarea", "SearchInput", "PasswordInput"], () => import("../pages/field"), ["입력", "텍스트", "비밀번호", "검색창", "textarea", "input", "text field", "password", "search"]),
  p("numberinput", "NumberInput", "폼", tr("숫자 입력.", "A number input."), ["NumberInput"], () => import("../pages/numberinput"), ["숫자", "number"]),
  p("select", "Select", "폼", tr("목록에서 하나 고르기.", "Pick one from a list."), ["Select"], () => import("../pages/select"), ["셀렉트", "드롭다운", "dropdown"]),
  p("selection", "Checkbox·Radio·Switch", "폼", tr("체크박스, 라디오, 스위치.", "Checkboxes, radios and switches."), ["Checkbox", "CheckboxGroup", "Radio", "RadioGroup", "Switch"], () => import("../pages/selection"), ["체크박스", "라디오", "스위치", "토글", "checkbox", "radio", "switch", "toggle"]),
  p("combobox", "Combobox", "폼", tr("쳐서 걸러 고르기.", "Type to filter, then pick."), ["Combobox"], () => import("../pages/combobox"), ["콤보박스", "자동 완성", "autocomplete", "typeahead"]),
  p("listbox", "Listbox", "폼", tr("늘 펼쳐진 목록.", "A list that's always open."), ["Listbox"], () => import("../pages/listbox"), ["리스트박스", "목록 선택", "list box", "list selection"]),
  p("taginput", "TagInput", "폼", tr("Enter로 칩을 더하는 입력.", "An input that adds chips on Enter."), ["TagInput"], () => import("../pages/taginput"), ["태그", "칩", "tags", "chips"]),
  p("datepicker", "DatePicker", "폼", tr("날짜 고르기.", "Pick a date."), ["DatePicker", "DateRangePicker", "Calendar", "parseISODate", "toISODate", "addDays", "addMonths", "todayISO"], () => import("../pages/datepicker"), ["날짜", "달력", "기간", "date", "calendar", "date range"]),
  p("slider", "Slider", "폼", tr("끌어서 값 고르기.", "Drag to pick a value."), ["Slider"], () => import("../pages/slider"), ["슬라이더", "범위", "range"]),
  p("fileupload", "FileUpload", "폼", tr("끌어다 놓는 파일 올리기.", "Drag-and-drop file upload."), ["FileUpload", "acceptsFile", "formatBytes"], () => import("../pages/fileupload"), ["파일", "업로드", "드롭", "file", "upload", "dropzone"]),
  p("otpinput", "OtpInput", "폼", tr("인증 코드 입력.", "A verification code input."), ["OtpInput", "cleanOtp"], () => import("../pages/otpinput"), ["인증 코드", "OTP", "one-time code", "verification code", "pin"]),
  p("editable", "Editable", "폼", tr("그 자리에서 고치는 글.", "Text you edit in place."), ["Editable"], () => import("../pages/editable"), ["인라인 편집", "제자리 편집", "inline edit", "editable text", "click to edit"]),
  p("richtexteditor", "RichTextEditor", "폼", tr("굵게·목록·링크가 되는 글 편집기.", "A text editor with bold, lists and links."), ["RichTextEditor", "sanitizeHtml"], () => import("../pages/richtexteditor"), ["리치 텍스트", "편집기", "에디터", "WYSIWYG", "서식", "마크다운", "rich text", "editor", "wysiwyg", "formatting", "markdown", "contenteditable"]),
  p("mentions", "Mentions", "폼", tr("@로 사람을 부르는 입력.", "A text box that mentions people with @."), ["Mentions", "parseMentions"], () => import("../pages/mentions"), ["멘션", "언급", "골뱅이", "태그", "자동 완성", "mention", "mentions", "at-mention", "autocomplete", "tagging"]),
  p("formlayout", "Fieldset·FormSection·SaveBar", "폼", tr("설정 화면 틀과 저장 바.", "Settings layout and a save bar."), ["Fieldset", "FormSection", "SaveBar", "useFormDirty"], () => import("../pages/formlayout"), ["폼", "저장", "설정", "form", "save", "settings"]),

  p("datatable", "DataTable", "데이터 표시", tr("정렬하고 고르는 표.", "A table to sort and select in."), ["DataTable", "SelectionBar"], () => import("../pages/datatable"), ["표", "테이블", "그리드", "table", "grid", "data grid"]),
  p("pagination", "Pagination", "데이터 표시", tr("쪽 넘기기.", "Move between pages."), ["Pagination", "pageItems"], () => import("../pages/pagination"), ["페이지", "쪽", "pages", "pager"]),
  p("badge", "Badge", "데이터 표시", tr("상태나 개수 표시.", "A status or a count."), ["Badge"], () => import("../pages/badge"), ["배지", "태그", "라벨", "label", "status"]),
  p("tag", "Tag·TagGroup", "데이터 표시", tr("지우거나 고르는 칩.", "Chips to remove or pick."), ["Tag", "TagGroup"], () => import("../pages/tag"), ["태그", "칩", "필터", "chip", "filter"]),
  p("stat", "Stat", "데이터 표시", tr("숫자 하나와 그 변화.", "One number and how it changed."), ["Stat", ".stat-grid"], () => import("../pages/stat"), ["지표", "KPI", "통계", "metric", "statistics"]),
  p("animatednumber", "AnimatedNumber", "데이터 표시", tr("바뀔 때 굴러가는 숫자.", "A number that rolls when it changes."), ["AnimatedNumber"], () => import("../pages/animatednumber"), ["숫자", "카운터", "애니메이션", "number", "counter", "animation"]),
  p("codeblock", "CodeBlock", "데이터 표시", tr("코드 상자.", "A box for code."), ["CodeBlock", ".code"], () => import("../pages/codeblock"), ["코드", "구문 강조", "code", "syntax highlighting"]),
  p("avatar", "Avatar", "데이터 표시", tr("사람 사진이나 이니셜.", "A person's photo or initials."), ["Avatar", "AvatarGroup"], () => import("../pages/avatar"), ["아바타", "프로필", "profile", "user"]),
  p("card", "Card", "데이터 표시", tr("내용을 묶는 면.", "A surface that groups content."), ["Card"], () => import("../pages/card"), ["카드", "panel"]),
  p("relativetime", "RelativeTime", "데이터 표시", tr("\"3분 전\".", "\"3 minutes ago\"."), ["RelativeTime", "formatRelative", "formatAbsolute"], () => import("../pages/relativetime"), ["시간", "날짜", "상대 시간", "time", "date", "relative time", "time ago"]),
  p("separator", "Separator", "데이터 표시", tr("구분선.", "A dividing line."), ["Separator"], () => import("../pages/separator"), ["구분선", "divider", "rule"]),
  p("virtuallist", "VirtualList", "데이터 표시", tr("긴 목록을 보이는 만큼만 그리기.", "Long lists that render only what is in view."), ["VirtualList", "useVirtualizer"], () => import("../pages/virtuallist"), ["가상 스크롤", "가상화", "무한 스크롤", "긴 목록", "virtual", "virtualized", "virtual scroll", "windowing", "infinite scroll"]),
  p("logviewer", "LogViewer", "데이터 표시", tr("찾기·따라가기가 있는 긴 로그.", "Long logs with search and tail-follow."), ["LogViewer", "useLogBuffer"], () => import("../pages/logviewer"), ["로그", "터미널", "콘솔", "ANSI", "log", "logs", "terminal", "console", "tail"]),
  p("activityfeed", "ActivityFeed", "데이터 표시", tr("실시간 활동 타임라인.", "A live activity timeline."), ["ActivityFeed"], () => import("../pages/activityfeed"), ["활동", "피드", "타임라인", "알림", "activity", "feed", "timeline", "audit log", "notifications"]),
  p("chat", tr("채팅", "Chat"), "데이터 표시", tr("대화 목록, 말풍선, 입력창.", "Conversation, bubbles and composer."), ["MessageList", "Message", "MessageBubble", "MessageAttachment", "TypingIndicator", "MessageDivider", "Composer", "StreamingText", "messageGroups"], () => import("../pages/chat"), ["채팅", "메시지", "말풍선", "대화", "입력 중", "스트리밍", "chat", "message", "bubble", "conversation", "composer", "typing", "streaming"]),

  p("tabs", "Tabs", "탐색·레이아웃", tr("탭.", "Tabs."), ["Tabs", "SegmentedControl"], () => import("../pages/tabs"), ["탭", "세그먼트", "tab", "segmented control"]),
  p("accordion", "Accordion", "탐색·레이아웃", tr("접고 펴는 구역.", "Sections that open and close."), ["Accordion", "Disclosure"], () => import("../pages/accordion"), ["아코디언", "접기", "collapse", "disclosure", "expand"]),
  p("appshell", "AppShell·Nav", "탐색·레이아웃", tr("사이드바가 있는 앱 틀.", "An app frame with a sidebar."), ["AppShell", "Nav", "PageHeader", "Breadcrumb", "PageTransition"], () => import("../pages/appshell"), ["셸", "사이드바", "내비게이션", "브레드크럼", "shell", "sidebar", "navigation", "breadcrumb", "layout"]),
  p("splitview", "SplitView", "탐색·레이아웃", tr("목록과 상세를 나란히.", "A list and its detail side by side."), ["SplitView", "useSplitViewNavigation"], () => import("../pages/splitview"), ["분할", "목록 상세", "split", "master detail", "list detail"]),
  p("splitter", "Splitter", "탐색·레이아웃", tr("크기를 바꾸는 칸 나누기.", "Panels you can resize."), ["Splitter", "SplitterPanel"], () => import("../pages/splitter"), ["분할", "크기 조절", "패널", "resizable", "resizable panels", "split pane"]),
  p("scrollarea", "ScrollArea", "탐색·레이아웃", tr("얇은 덮개 스크롤바.", "Thin overlay scrollbars."), ["ScrollArea"], () => import("../pages/scrollarea"), ["스크롤", "스크롤바", "scroll", "scrollbar", "overflow"]),
  p("stepper", "Stepper", "탐색·레이아웃", tr("몇 단계 중 어디인지.", "Which step of several you're on."), ["Stepper"], () => import("../pages/stepper"), ["단계", "스텝", "마법사", "steps", "wizard"]),
  p("motion", tr("모션 도구", "Motion tools"), "탐색·레이아웃", tr("앱의 모션을 Stratum과 맞추는 함수.", "Functions that match your app's motion to Stratum's."), ["reducedMotion", "duration", "easing"], () => import("../pages/motion"), ["모션", "애니메이션", "동작 줄이기", "motion", "animation", "reduced motion"]),

  p("landing", tr("랜딩 블록", "Landing blocks"), "랜딩", tr("소개 페이지용 CSS 클래스.", "CSS classes for marketing pages."), [".container", ".section", ".hero", ".feature-grid", ".bento", ".cta-band", ".logo-cloud", ".media", ".table", ".bg-grid"], () => import("../pages/landing"), ["랜딩", "랜딩 블록", "마케팅", "히어로", "벤토", "CTA", "landing blocks", "marketing", "hero", "bento"]),
  p("topnav", "TopNav", "랜딩", tr("사이트 위쪽 막대.", "The bar along the top of a site."), ["TopNav"], () => import("../pages/topnav"), ["헤더", "내비게이션", "상단 막대", "header", "navigation", "navbar"]),
  p("footer", "Footer", "랜딩", tr("사이트 바닥.", "The bottom of a site."), ["Footer"], () => import("../pages/footer"), ["푸터", "바닥글", "site footer"]),
  p("pricingtable", "PricingTable", "랜딩", tr("요금제 표.", "A table of plans."), ["PricingTable", "PricingPlan"], () => import("../pages/pricingtable"), ["요금", "가격", "플랜", "pricing", "price", "plans"]),
  p("testimonial", "Testimonial", "랜딩", tr("고객 후기.", "A customer quote."), ["Testimonial"], () => import("../pages/testimonial"), ["후기", "추천사", "인용", "review", "quote"]),
  p("reveal", "Reveal", "랜딩", tr("스크롤하면 떠오르는 것.", "Things that rise in as you scroll."), ["Reveal", "useReveal"], () => import("../pages/reveal"), ["스크롤", "나타남", "애니메이션", "scroll", "appear", "animation"]),
];

export const byId = new Map(PAGES.map((page) => [page.id, page]));
