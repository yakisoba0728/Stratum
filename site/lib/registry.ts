import type { ComponentType } from "react";

// Every page of the explorer: the sidebar, the command palette, the home grid and the router all read this list.
// Each page file only exports its component (default); its title and summary live here so the list needs no page code.

export type Category = "액션" | "오버레이" | "피드백" | "폼" | "데이터 표시" | "탐색·레이아웃";
export const CATEGORIES: Category[] = ["액션", "오버레이", "피드백", "폼", "데이터 표시", "탐색·레이아웃"];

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
  p("button", "Button", "액션", "눌러서 동작을 실행하는 버튼과 아이콘 버튼. 네 가지 변형, 크기, 로딩 상태.", ["Button", "IconButton"], () => import("../pages/button"), ["버튼", "아이콘 버튼"]),
  p("link", "링크", "액션", "본문 속 링크를 위한 CSS 클래스 .link. <a>와 <button> 모두에 씁니다.", [".link"], () => import("../pages/link"), ["link", "a", "앵커"]),
  p("kbd", "Kbd", "액션", "키 모양 표시. keys=\"Mod+K\"는 Mac에서 ⌘, 그 밖에서 Ctrl로 읽힙니다.", ["Kbd"], () => import("../pages/kbd"), ["단축키", "키보드"]),

  p("dialog", "Dialog", "오버레이", "네이티브 <dialog> 기반 모달과 확인 대화상자. 폰에서는 아래 시트.", ["Dialog", "ConfirmDialog"], () => import("../pages/dialog"), ["모달", "대화상자", "확인"]),
  p("drawer", "Drawer", "오버레이", "화면 가장자리에서 미끄러져 나오는 모달 시트. 네 방향, 네 가지 크기.", ["Drawer"], () => import("../pages/drawer"), ["서랍", "시트", "패널"]),
  p("popover", "Popover", "오버레이", "트리거 옆에 뜨는 비모달 패널. 폰에서는 아래 시트.", ["Popover", "PopoverClose"], () => import("../pages/popover"), ["팝오버", "말풍선"]),
  p("tooltip", "Tooltip", "오버레이", "포인터를 올리거나 포커스하면 뜨는 짧은 설명. 지연·워밍업·단축키 표시.", ["Tooltip"], () => import("../pages/tooltip"), ["툴팁", "도움말"]),
  p("hovercard", "HoverCard", "오버레이", "링크에 머물면 나타나는 미리보기 카드.", ["HoverCard"], () => import("../pages/hovercard"), ["호버 카드", "미리보기"]),
  p("menu", "Menu", "오버레이", "버튼으로 여는 동작 목록. 라디오 항목, 단축키, 한글 초성 찾기.", ["Menu"], () => import("../pages/menu"), ["메뉴", "드롭다운"]),
  p("contextmenu", "ContextMenu", "오버레이", "오른쪽 클릭·길게 누르기·Shift+F10으로 여는 메뉴.", ["ContextMenu"], () => import("../pages/contextmenu"), ["컨텍스트 메뉴", "우클릭"]),
  p("commandpalette", "CommandPalette", "오버레이", "⌘K / Ctrl+K로 여는 명령 검색 모달. 그룹·최근 항목·단축키.", ["CommandPalette"], () => import("../pages/commandpalette"), ["명령 팔레트", "검색"]),

  p("toast", "Toast", "피드백", "잠깐 떴다 사라지는 알림. 톤, 동작 버튼, 약속(promise) 진행 표시.", ["toast", "Toaster"], () => import("../pages/toast"), ["토스트", "알림", "스낵바"]),
  p("alert", "Alert", "피드백", "페이지 안에 머무는 안내 상자. 다섯 가지 톤, 동작, 닫기.", ["Alert"], () => import("../pages/alert"), ["경고", "안내", "배너"]),
  p("progress", "Progress", "피드백", "선형·원형 진행 표시와 스피너. 확정·불확정.", ["Progress", "Spinner"], () => import("../pages/progress"), ["진행률", "스피너", "로딩"]),
  p("skeleton", "Skeleton", "피드백", "내용이 오기 전 자리를 잡는 반짝이는 상자.", ["Skeleton"], () => import("../pages/skeleton"), ["스켈레톤", "로딩"]),
  p("emptystate", "EmptyState", "피드백", "보여 줄 것이 없을 때의 아이콘·제목·설명·동작.", ["EmptyState"], () => import("../pages/emptystate"), ["빈 상태"]),

  p("field", "Field·Input", "폼", "레이블·힌트·오류를 묶는 Field와 텍스트 입력들.", ["Field", "Input", "Textarea", "SearchInput", "PasswordInput"], () => import("../pages/field"), ["입력", "텍스트", "비밀번호", "검색창", "textarea"]),
  p("numberinput", "NumberInput", "폼", "증감 버튼과 범위 검사가 있는 숫자 입력.", ["NumberInput"], () => import("../pages/numberinput"), ["숫자"]),
  p("select", "Select", "폼", "목록에서 하나를 고르는 선택 상자. 폼 제출, 필수 검사, 열림 제어.", ["Select"], () => import("../pages/select"), ["셀렉트", "드롭다운"]),
  p("selection", "Checkbox·Radio·Switch", "폼", "체크박스와 그룹(모두 선택), 라디오 그룹, 스위치.", ["Checkbox", "CheckboxGroup", "Radio", "RadioGroup", "Switch"], () => import("../pages/selection"), ["체크박스", "라디오", "스위치", "토글"]),
  p("combobox", "Combobox", "폼", "입력하며 걸러 고르는 단일 선택. 초성 검색, 비동기, 자유 입력.", ["Combobox"], () => import("../pages/combobox"), ["콤보박스", "자동 완성"]),
  p("taginput", "TagInput", "폼", "Enter·쉼표·붙여넣기로 칩을 더하는 입력.", ["TagInput"], () => import("../pages/taginput"), ["태그", "칩"]),
  p("datepicker", "DatePicker", "폼", "날짜·기간 선택기와 달력. 범위, 비활성 날짜, 직접 입력.", ["DatePicker", "DateRangePicker", "Calendar", "parseISODate", "toISODate"], () => import("../pages/datepicker"), ["날짜", "달력", "기간"]),
  p("slider", "Slider", "폼", "네이티브 range 기반 슬라이더. 단일·범위, 눈금, 값 말풍선.", ["Slider"], () => import("../pages/slider"), ["슬라이더", "범위"]),
  p("fileupload", "FileUpload", "폼", "드롭존과 파일 목록. 형식·크기·개수 검증, 진행률.", ["FileUpload", "acceptsFile", "formatBytes"], () => import("../pages/fileupload"), ["파일", "업로드", "드롭"]),
  p("otpinput", "OtpInput", "폼", "인증 코드 칸. 붙여넣기·자동 완성·가리기.", ["OtpInput", "cleanOtp"], () => import("../pages/otpinput"), ["인증 코드", "OTP"]),
  p("formlayout", "Fieldset·FormSection·SaveBar", "폼", "필드 묶음, 설정 화면 구역, 바뀐 것이 있을 때 떠오르는 저장 바.", ["Fieldset", "FormSection", "SaveBar", "useFormDirty"], () => import("../pages/formlayout"), ["폼", "저장", "설정"]),

  p("datatable", "DataTable", "데이터 표시", "정렬·선택·고정 열·로딩·빈 상태가 있는 데이터 표와 선택 막대.", ["DataTable", "SelectionBar"], () => import("../pages/datatable"), ["표", "테이블", "그리드"]),
  p("pagination", "Pagination", "데이터 표시", "쪽 번호 탐색. 말줄임, 폰에서는 \"3 / 18\".", ["Pagination", "pageItems"], () => import("../pages/pagination"), ["페이지", "쪽"]),
  p("badge", "Badge", "데이터 표시", "상태·개수를 짧게 보여 주는 표시.", ["Badge"], () => import("../pages/badge"), ["배지", "태그", "라벨"]),
  p("avatar", "Avatar", "데이터 표시", "사람을 나타내는 이미지·이니셜과 겹친 묶음.", ["Avatar", "AvatarGroup"], () => import("../pages/avatar"), ["아바타", "프로필"]),
  p("card", "Card", "데이터 표시", "관련 내용을 묶는 면. 머리·본문·바닥, 카드 전체 링크.", ["Card"], () => import("../pages/card"), ["카드"]),
  p("relativetime", "RelativeTime", "데이터 표시", "\"방금·3분 전·어제\"로 읽는 시간 표시. 스스로 갱신.", ["RelativeTime", "formatRelative", "formatAbsolute"], () => import("../pages/relativetime"), ["시간", "날짜", "상대 시간"]),
  p("separator", "Separator", "데이터 표시", "가로·세로 1px 구분선.", ["Separator"], () => import("../pages/separator"), ["구분선", "divider"]),

  p("tabs", "Tabs", "탐색·레이아웃", "탭과 패널, 세그먼트 컨트롤. 감속 밑줄, 높이 따라가기.", ["Tabs", "SegmentedControl"], () => import("../pages/tabs"), ["탭", "세그먼트"]),
  p("accordion", "Accordion", "탐색·레이아웃", "접고 펴는 구역. 하나만·여러 개 열기, 단독 Disclosure.", ["Accordion", "Disclosure"], () => import("../pages/accordion"), ["아코디언", "접기"]),
  p("appshell", "AppShell·Nav", "탐색·레이아웃", "사이드바·레일·폰 서랍이 있는 앱 틀, 내비게이션, 페이지 머리, 위치 표시.", ["AppShell", "Nav", "PageHeader", "Breadcrumb", "PageTransition"], () => import("../pages/appshell"), ["셸", "사이드바", "내비게이션", "브레드크럼"]),
  p("splitview", "SplitView", "탐색·레이아웃", "목록과 상세를 나란히 두는 크기 조절 화면. J/K 이동, 폰에서는 시트.", ["SplitView", "useSplitViewNavigation"], () => import("../pages/splitview"), ["분할", "목록 상세"]),
  p("motion", "모션 도구", "탐색·레이아웃", "앱 모션을 Stratum과 맞추는 함수: reducedMotion, duration, easing.", ["reducedMotion", "duration", "easing"], () => import("../pages/motion"), ["애니메이션", "동작 줄이기"]),
];

export const byId = new Map(PAGES.map((page) => [page.id, page]));
