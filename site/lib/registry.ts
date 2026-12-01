import type { ComponentType } from "react";

// Every page of the explorer: the sidebar, the command palette, the home grid and the router all read this list.
// Each page file only exports its component (default); its title and summary live here so the list needs no page code.

export type Category = "액션" | "오버레이" | "피드백" | "폼" | "데이터 표시" | "탐색·레이아웃" | "랜딩";
export const CATEGORIES: Category[] = ["액션", "오버레이", "피드백", "폼", "데이터 표시", "탐색·레이아웃", "랜딩"];

type Loader = () => Promise<{ default: ComponentType }>;
export interface PageEntry {
  /** The route: #/<id>. */
  id: string;
  title: string;
  category: Category;
  /** One line under the title (and in search). */
  summary: string;
  /** The exports this page covers. */
  exports: string[];
  /** Other words that find it in search. */
  keywords?: string[];
  load: Loader;
}

const p = (id: string, title: string, category: Category, summary: string, exports: string[], load: Loader, keywords?: string[]): PageEntry =>
  ({ id, title, category, summary, exports, load, keywords });

export const PAGES: PageEntry[] = [
  p("button", "Button", "액션", "누르면 무언가 하는 버튼.", ["Button", "IconButton"], () => import("../pages/button"), ["버튼", "아이콘 버튼"]),
  p("link", "링크", "액션", "글 속의 링크.", [".link"], () => import("../pages/link"), ["link", "a", "앵커"]),
  p("kbd", "Kbd", "액션", "키를 키 모양으로.", ["Kbd"], () => import("../pages/kbd"), ["단축키", "키보드"]),
  p("toggle", "Toggle·ToggleGroup", "액션", "눌린 채로 남는 버튼.", ["Toggle", "ToggleGroup"], () => import("../pages/toggle"), ["토글", "토글 버튼", "pressed"]),
  p("toolbar", "Toolbar", "액션", "버튼 여러 개를 Tab 한 번으로.", ["Toolbar"], () => import("../pages/toolbar"), ["도구 모음", "툴바"]),
  p("copybutton", "CopyButton", "액션", "눌러서 복사.", ["CopyButton", "copyText"], () => import("../pages/copybutton"), ["복사", "클립보드"]),

  p("dialog", "Dialog", "오버레이", "하던 일을 멈추고 답을 받는 창.", ["Dialog", "ConfirmDialog"], () => import("../pages/dialog"), ["모달", "대화상자", "확인"]),
  p("drawer", "Drawer", "오버레이", "가장자리에서 나오는 창.", ["Drawer"], () => import("../pages/drawer"), ["서랍", "시트", "패널"]),
  p("popover", "Popover", "오버레이", "버튼 옆에 뜨는 작은 창.", ["Popover", "PopoverClose"], () => import("../pages/popover"), ["팝오버", "말풍선"]),
  p("tooltip", "Tooltip", "오버레이", "올려 두면 뜨는 짧은 설명.", ["Tooltip"], () => import("../pages/tooltip"), ["툴팁", "도움말"]),
  p("hovercard", "HoverCard", "오버레이", "링크에 머물면 뜨는 미리보기.", ["HoverCard"], () => import("../pages/hovercard"), ["호버 카드", "미리보기"]),
  p("menu", "Menu", "오버레이", "버튼으로 여는 동작 목록.", ["Menu"], () => import("../pages/menu"), ["메뉴", "드롭다운"]),
  p("contextmenu", "ContextMenu", "오버레이", "오른쪽 클릭 메뉴.", ["ContextMenu"], () => import("../pages/contextmenu"), ["컨텍스트 메뉴", "우클릭"]),
  p("commandpalette", "CommandPalette", "오버레이", "Ctrl+K로 여는 검색.", ["CommandPalette"], () => import("../pages/commandpalette"), ["명령 팔레트", "검색"]),

  p("toast", "Toast", "피드백", "잠깐 떴다 사라지는 알림.", ["toast", "Toaster"], () => import("../pages/toast"), ["토스트", "알림", "스낵바"]),
  p("alert", "Alert", "피드백", "페이지에 남는 안내.", ["Alert"], () => import("../pages/alert"), ["경고", "안내", "배너"]),
  p("progress", "Progress", "피드백", "얼마나 됐는지.", ["Progress", "Spinner"], () => import("../pages/progress"), ["진행률", "스피너", "로딩"]),
  p("skeleton", "Skeleton", "피드백", "불러오는 동안의 자리.", ["Skeleton"], () => import("../pages/skeleton"), ["스켈레톤", "로딩"]),
  p("emptystate", "EmptyState", "피드백", "보여 줄 게 없을 때.", ["EmptyState"], () => import("../pages/emptystate"), ["빈 상태"]),
  p("meter", "Meter", "피드백", "용량이나 점수 같은 값.", ["Meter", "meterTone"], () => import("../pages/meter"), ["미터", "게이지", "사용량"]),

  p("field", "Field·Input", "폼", "레이블, 힌트, 오류가 붙은 입력.", ["Field", "Form", "Input", "Textarea", "SearchInput", "PasswordInput"], () => import("../pages/field"), ["입력", "텍스트", "비밀번호", "검색창", "textarea"]),
  p("numberinput", "NumberInput", "폼", "숫자 입력.", ["NumberInput"], () => import("../pages/numberinput"), ["숫자"]),
  p("select", "Select", "폼", "목록에서 하나 고르기.", ["Select"], () => import("../pages/select"), ["셀렉트", "드롭다운"]),
  p("selection", "Checkbox·Radio·Switch", "폼", "체크박스, 라디오, 스위치.", ["Checkbox", "CheckboxGroup", "Radio", "RadioGroup", "Switch"], () => import("../pages/selection"), ["체크박스", "라디오", "스위치", "토글"]),
  p("combobox", "Combobox", "폼", "쳐서 걸러 고르기.", ["Combobox"], () => import("../pages/combobox"), ["콤보박스", "자동 완성"]),
  p("listbox", "Listbox", "폼", "늘 펼쳐진 목록.", ["Listbox"], () => import("../pages/listbox"), ["리스트박스", "목록 선택"]),
  p("taginput", "TagInput", "폼", "Enter로 칩을 더하는 입력.", ["TagInput"], () => import("../pages/taginput"), ["태그", "칩"]),
  p("datepicker", "DatePicker", "폼", "날짜 고르기.", ["DatePicker", "DateRangePicker", "Calendar", "parseISODate", "toISODate", "addDays", "addMonths", "todayISO"], () => import("../pages/datepicker"), ["날짜", "달력", "기간"]),
  p("slider", "Slider", "폼", "끌어서 값 고르기.", ["Slider"], () => import("../pages/slider"), ["슬라이더", "범위"]),
  p("fileupload", "FileUpload", "폼", "끌어다 놓는 파일 올리기.", ["FileUpload", "acceptsFile", "formatBytes"], () => import("../pages/fileupload"), ["파일", "업로드", "드롭"]),
  p("otpinput", "OtpInput", "폼", "인증 코드 입력.", ["OtpInput", "cleanOtp"], () => import("../pages/otpinput"), ["인증 코드", "OTP"]),
  p("formlayout", "Fieldset·FormSection·SaveBar", "폼", "설정 화면 틀과 저장 바.", ["Fieldset", "FormSection", "SaveBar", "useFormDirty"], () => import("../pages/formlayout"), ["폼", "저장", "설정"]),

  p("datatable", "DataTable", "데이터 표시", "정렬하고 고르는 표.", ["DataTable", "SelectionBar"], () => import("../pages/datatable"), ["표", "테이블", "그리드"]),
  p("pagination", "Pagination", "데이터 표시", "쪽 넘기기.", ["Pagination", "pageItems"], () => import("../pages/pagination"), ["페이지", "쪽"]),
  p("badge", "Badge", "데이터 표시", "상태나 개수 표시.", ["Badge"], () => import("../pages/badge"), ["배지", "태그", "라벨"]),
  p("tag", "Tag·TagGroup", "데이터 표시", "지우거나 고르는 칩.", ["Tag", "TagGroup"], () => import("../pages/tag"), ["태그", "칩", "필터"]),
  p("stat", "Stat", "데이터 표시", "숫자 하나와 그 변화.", ["Stat", ".stat-grid"], () => import("../pages/stat"), ["지표", "KPI", "통계"]),
  p("animatednumber", "AnimatedNumber", "데이터 표시", "바뀔 때 굴러가는 숫자.", ["AnimatedNumber"], () => import("../pages/animatednumber"), ["숫자", "카운터", "애니메이션"]),
  p("codeblock", "CodeBlock", "데이터 표시", "코드 상자.", ["CodeBlock", ".code"], () => import("../pages/codeblock"), ["코드", "구문 강조"]),
  p("avatar", "Avatar", "데이터 표시", "사람 사진이나 이니셜.", ["Avatar", "AvatarGroup"], () => import("../pages/avatar"), ["아바타", "프로필"]),
  p("card", "Card", "데이터 표시", "내용을 묶는 면.", ["Card"], () => import("../pages/card"), ["카드"]),
  p("relativetime", "RelativeTime", "데이터 표시", "\"3분 전\".", ["RelativeTime", "formatRelative", "formatAbsolute"], () => import("../pages/relativetime"), ["시간", "날짜", "상대 시간"]),
  p("separator", "Separator", "데이터 표시", "구분선.", ["Separator"], () => import("../pages/separator"), ["구분선", "divider"]),

  p("tabs", "Tabs", "탐색·레이아웃", "탭.", ["Tabs", "SegmentedControl"], () => import("../pages/tabs"), ["탭", "세그먼트"]),
  p("accordion", "Accordion", "탐색·레이아웃", "접고 펴는 구역.", ["Accordion", "Disclosure"], () => import("../pages/accordion"), ["아코디언", "접기"]),
  p("appshell", "AppShell·Nav", "탐색·레이아웃", "사이드바가 있는 앱 틀.", ["AppShell", "Nav", "PageHeader", "Breadcrumb", "PageTransition"], () => import("../pages/appshell"), ["셸", "사이드바", "내비게이션", "브레드크럼"]),
  p("splitview", "SplitView", "탐색·레이아웃", "목록과 상세를 나란히.", ["SplitView", "useSplitViewNavigation"], () => import("../pages/splitview"), ["분할", "목록 상세"]),
  p("stepper", "Stepper", "탐색·레이아웃", "몇 단계 중 어디인지.", ["Stepper"], () => import("../pages/stepper"), ["단계", "스텝", "마법사"]),
  p("motion", "모션 도구", "탐색·레이아웃", "앱의 모션을 Stratum과 맞추는 함수.", ["reducedMotion", "duration", "easing"], () => import("../pages/motion"), ["애니메이션", "동작 줄이기"]),

  p("landing", "랜딩 블록", "랜딩", "소개 페이지용 CSS 클래스.", [".container", ".section", ".hero", ".feature-grid", ".bento", ".cta-band", ".logo-cloud", ".media", ".table", ".bg-grid"], () => import("../pages/landing"), ["랜딩", "마케팅", "히어로", "벤토", "CTA"]),
  p("topnav", "TopNav", "랜딩", "사이트 위쪽 막대.", ["TopNav"], () => import("../pages/topnav"), ["헤더", "내비게이션", "상단 막대"]),
  p("footer", "Footer", "랜딩", "사이트 바닥.", ["Footer"], () => import("../pages/footer"), ["푸터", "바닥글"]),
  p("pricingtable", "PricingTable", "랜딩", "요금제 표.", ["PricingTable", "PricingPlan"], () => import("../pages/pricingtable"), ["요금", "가격", "플랜"]),
  p("testimonial", "Testimonial", "랜딩", "고객 후기.", ["Testimonial"], () => import("../pages/testimonial"), ["후기", "추천사", "인용"]),
  p("reveal", "Reveal", "랜딩", "스크롤하면 떠오르는 것.", ["Reveal", "useReveal"], () => import("../pages/reveal"), ["스크롤", "나타남", "애니메이션"]),
];

export const byId = new Map(PAGES.map((page) => [page.id, page]));
