// The text components show or announce when you pass none: labels, status lines, error messages. One table per
// language (ko, en); LocaleProvider picks one by its locale and merges your overrides over it. A prop for the same text
// still wins over both. Sections are per component; functions take what the text needs (a count, a name).
import { createElement, Fragment, type ReactNode } from "react";
import { formatBytes } from "../fileupload/files.js";

// Text with an element in it (a rolling count, a bold phrase), without JSX in this file.
const frag = (...children: ReactNode[]) => createElement(Fragment, null, ...children);
const plural = (n: number, one: string, other: string) => (n === 1 ? one : other);

export interface Messages {
  /** Alert: the dismiss button's name. */
  alert: { dismiss: string };
  /** AppShell: the drawer's name (phone layout) and the button that opens it. */
  appShell: { drawer: string; menu: string };
  /** AvatarGroup: the name of the "+N" avatar. */
  avatarGroup: { more: (hidden: number) => string };
  /** Breadcrumb: the landmark's name. */
  breadcrumb: { label: string };
  /** Calendar: the month buttons, and the group's name when it picks one date or a range. */
  calendar: { prev: string; next: string; single: string; range: string };
  /** CheckboxGroup: the label of the `selectAll` checkbox. */
  checkbox: { selectAll: string };
  /** CodeBlock: the copy button's name, and the scrolling region's name without a string `title` (the copied and
   * failed words are CopyButton's). */
  codeBlock: { copy: string; name: string };
  /** Combobox (single and `multiple`). `status` is announced as the list changes; the rest after `list` are the
   * multiple combobox's chips and announcements. */
  combobox: {
    loading: string;
    empty: string;
    status: (count: number) => string;
    open: string;
    remove: (label: string) => string;
    added: (label: string) => string;
    removed: (label: string) => string;
    list: string;
    required: string;
  };
  /** CommandPalette. `hint*` are the words after the keys in the footer (↑↓, ↵, esc, ⌫); `back` names the button
   * that leaves a page. */
  commandPalette: {
    label: string;
    placeholder: string;
    empty: string;
    status: (count: number) => string;
    loading: string;
    recent: string;
    back: string;
    hintMove: string;
    hintRun: string;
    hintClose: string;
    hintBack: string;
  };
  /** ConfirmDialog. `requireText` labels the phrase field; `phrase` is the phrase already set in bold. */
  confirmDialog: {
    confirm: string;
    cancel: string;
    done: string;
    mismatch: string;
    error: string;
    requireText: (phrase: ReactNode) => ReactNode;
  };
  /** ContextMenu: the menu's name. */
  contextMenu: { label: string };
  /** CopyButton: the button's name, and what is announced after a copy (or a refused one). */
  copyButton: { label: string; copied: string; failed: string };
  /** DataTable. `name` is a row's or column's name. */
  dataTable: { empty: string; selectAll: string; selectRow: (name: string) => string; resize: (name: string) => string };
  /** DataTableColumnsMenu: the trigger's text. */
  columnsMenu: { label: string };
  /** DatePicker and DateRangePicker: input errors, the calendar button and popover, and the range's inputs. */
  datePicker: {
    invalid: string;
    unavailable: string;
    open: string;
    dialog: string;
    start: string;
    end: string;
    order: string;
    presets: string;
  };
  /** Drawer.Header: the close button's name. */
  drawer: { close: string };
  /** FileUpload: the drop zone's title, rejection messages, and each file's remove button and progress bar names. */
  fileUpload: {
    dropzone: string;
    type: (file: File) => string;
    size: (file: File, maxSize: number) => string;
    count: (file: File, maxFiles: number) => string;
    remove: (file: File) => string;
    progress: (file: File) => string;
  };
  /** Listbox: what an empty list says. */
  listbox: { empty: string };
  /** Menu: the back row of a submenu on a phone (a sheet). */
  menu: { back: string };
  /** Nav: the landmark, the brand's close button (drawer), Nav.Search, Nav.RailToggle. */
  nav: {
    label: string;
    close: string;
    search: string;
    searchPlaceholder: string;
    searchTooltip: string;
    collapse: string;
    expand: string;
  };
  /** NumberInput: the stepper buttons, and the constraint message for a value outside min–max or not a number. */
  numberInput: { decrement: string; increment: string; range: (min?: number, max?: number) => string };
  /** OtpInput: its name outside a Field, and the message while some boxes are empty. */
  otpInput: { label: string; incomplete: (missing: number, length: number) => string };
  /** Pagination: the landmark and the arrows. */
  pagination: { label: string; prev: string; next: string };
  /** PasswordInput. */
  passwordInput: { reveal: string; capsLock: string };
  /** Popover: the close button's name (with a `title`). */
  popover: { close: string };
  /** PricingTable: the billing switch (name, default options and the periods after a price), a plan's sr-only word
   * before an excluded feature, and a highlighted plan's badge. */
  pricingTable: {
    billing: string;
    monthly: string;
    yearly: string;
    perMonth: string;
    perYear: string;
    excluded: string;
    recommended: string;
  };
  /** Progress (bar or ring) and Spinner: their names. */
  progress: { label: string; spinner: string };
  /**
   * RelativeTime: what under 45 seconds ago says. Unset in both tables: the formatting locale decides ("방금" in
   * Korean, the locale's own word for now otherwise), so set it only to replace that word.
   */
  relativeTime: { justNow?: string };
  /** SaveBar. `n` is the rolling count element, not a number. */
  saveBar: {
    dirty: (n: ReactNode) => ReactNode;
    guard: (n: ReactNode) => ReactNode;
    saving: ReactNode;
    saved: ReactNode;
    error: (n: ReactNode, error: unknown) => ReactNode;
    save: string;
    retry: string;
    revert: string;
    discard: string;
    region: string;
  };
  /** SearchInput: its name outside a Field, its placeholder and the clear button. */
  searchInput: { label: string; placeholder: string; clear: string };
  /** Select: the placeholder and the message when a required one is empty. */
  select: { placeholder: string; required: string };
  /** SelectionBar: the region's name, the text right after the number ("3" + unit), the clear button. */
  selectionBar: { label: string; unit: string; clear: string };
  /** Slider: the two thumbs of a range slider. */
  slider: { min: string; max: string };
  /** SplitView: buttons, the resize handle, and the discard question (`ask*`) with its answers. */
  splitView: {
    close: string;
    back: string;
    prev: string;
    next: string;
    resize: string;
    keepEditing: string;
    discardClose: string;
    discardSwitch: string;
    askClose: string;
    askSwitch: string;
  };
  /** Stat.Delta: the sr-only word after the change. */
  stat: { up: string; down: string; flat: string };
  /** Stepper: the list's name, the words read after a step's title, and the compact summary's position. */
  stepper: { label: string; complete: string; error: string; summary: (step: number, total: number) => string };
  /** Tag and TagGroup. `removeUnnamed` names a Tag's remove button when its content isn't text. */
  tag: {
    group: string;
    empty: string;
    remove: (text: string) => string;
    removeUnnamed: string;
    removed: (text: string) => string;
  };
  /** TagInput: chips, announcements, the suggestion count and limits. */
  tagInput: {
    list: string;
    required: string;
    remove: (tag: string) => string;
    added: (tags: string[]) => string;
    removed: (tag: string) => string;
    duplicate: (tag: string) => string;
    status: (count: number) => string;
    max: (max: number) => string;
  };
  /** Textarea: the message past `limit`. */
  textarea: { limit: (over: number, max: number) => string };
  /** Toaster: the region's name and each toast's close button. */
  toaster: { label: string; close: string };
  /** Toolbar: its name without aria-label or aria-labelledby. */
  toolbar: { label: string };
  /** TopNav: the landmark, and the collapsed menu's button and sheet title. */
  topNav: { label: string; menu: string; menuTitle: string };
  /** SplitButton: the menu button's name, read after the main button's text ("저장 옵션 더 보기"). */
  splitButton: { more: string };
  /** Splitter: a handle's name when the panel before it has no `label`. */
  splitter: { resize: string };
  /** Editable: the preview's description, the text shown while empty, the confirm and cancel buttons, and what is
   * announced while saving and after a failed save. */
  editable: { hint: string; placeholder: string; submit: string; cancel: string; saving: string; failed: string };
  virtualList: { loading: string };
  logViewer: {
    label: string; tools: string; search: string; searchPlaceholder: string; prev: string; next: string; matchCase: string; regex: string;
    invalidRegex: string; noMatches: string; matches: (current: number, total: number, capped: boolean) => string;
    wrap: string; ansi: string; timestamps: string; copyAll: string; copySelection: (lines: number) => string;
    jump: string; jumpNew: (lines: number) => string; newLines: (lines: number, errors: number) => string; line: (n: number) => string;
    levels: { debug: string; info: string; warn: string; error: string }; empty: string;
  };
  chat: {
    list: string; you: string; newMessages: (n: number) => string; jump: string; loadingOlder: string; empty: string;
    status: { sending: string; sent: string; delivered: string; read: string; failed: string }; retry: string;
    today: string; yesterday: string; typing: (names: string[]) => string;
    composer: string; placeholder: string; send: string; composerHint: string; composerHintMod: string;
    attachment: {
      uploading: string; uploadingPct: (pct: number) => string; uploadingOf: (name: string) => string;
      cancel: (name: string) => string; remove: (name: string) => string;
    };
  };
  activityFeed: {
    label: string; today: string; yesterday: string; showNew: (n: number) => string; newEvents: (n: number) => string; loading: string; empty: string;
  };
  /** RichTextEditor: the editor's and toolbar's names, each tool, the link popover, the counter and the hint. */
  richTextEditor: {
    label: string; toolbar: string; hint: string;
    bold: string; italic: string; underline: string; strike: string; code: string; link: string;
    heading2: string; heading3: string; bulletList: string; orderedList: string; quote: string; codeBlock: string; divider: string;
    undo: string; redo: string;
    linkTitle: string; linkUrl: string; linkText: string; linkApply: string; linkRemove: string; linkInvalid: string;
    count: (n: number, max?: number) => string; over: (over: number, max: number) => string; required: string;
  };
  /** Mentions: the suggestion list's name, its loading and empty notes, the count announced, and the field's hint. */
  mentions: { list: string; loading: string; empty: string; status: (n: number) => string; hint: (prefixes: string) => string };
}

export const ko: Messages = {
  alert: { dismiss: "닫기" },
  appShell: { drawer: "메뉴", menu: "메뉴 열기" },
  avatarGroup: { more: (n) => `외 ${n}명` },
  breadcrumb: { label: "위치" },
  calendar: { prev: "이전 달", next: "다음 달", single: "날짜 선택", range: "기간 선택" },
  checkbox: { selectAll: "모두 선택" },
  codeBlock: { copy: "코드 복사", name: "코드" },
  combobox: {
    loading: "불러오는 중…",
    empty: "결과가 없습니다",
    status: (n) => (n ? `결과 ${n}개` : "결과 없음"),
    open: "목록 열기",
    remove: (l) => `${l} 선택 해제`,
    added: (l) => `${l} 선택함`,
    removed: (l) => `${l} 선택 해제함`,
    list: "선택한 항목",
    required: "하나 이상 선택하세요.",
  },
  commandPalette: {
    label: "명령 팔레트",
    placeholder: "명령 검색",
    empty: "일치하는 명령이 없습니다",
    status: (n) => (n ? `명령 ${n}개` : "결과 없음"),
    loading: "불러오는 중…",
    recent: "최근",
    back: "뒤로",
    hintMove: "이동",
    hintRun: "실행",
    hintClose: "닫기",
    hintBack: "뒤로",
  },
  confirmDialog: {
    confirm: "확인",
    cancel: "취소",
    done: "완료",
    mismatch: "입력한 문구가 일치하지 않습니다.",
    error: "작업을 마치지 못했습니다. 다시 시도해 주세요.",
    requireText: (phrase) => frag("확인하려면 ", phrase, " 문구를 입력하세요"),
  },
  contextMenu: { label: "바로 가기 메뉴" },
  copyButton: { label: "복사", copied: "복사했습니다", failed: "복사하지 못했습니다. 직접 선택해 복사하세요" },
  dataTable: {
    empty: "표시할 항목이 없습니다.",
    selectAll: "모두 선택",
    selectRow: (name) => `${name} 선택`,
    resize: (name) => `${name} 열 너비`,
  },
  columnsMenu: { label: "열 표시" },
  datePicker: {
    invalid: "YYYY-MM-DD 형식의 날짜를 입력하세요.",
    unavailable: "선택할 수 없는 날짜입니다.",
    open: "달력 열기",
    dialog: "날짜 선택",
    start: "시작 날짜",
    end: "끝 날짜",
    order: "끝 날짜가 시작 날짜보다 빠릅니다.",
    presets: "빠른 선택",
  },
  drawer: { close: "닫기" },
  fileUpload: {
    dropzone: "파일을 끌어 놓거나 눌러서 고르세요",
    type: (f) => `${f.name}: 받을 수 없는 형식입니다.`,
    size: (f, max) => `${f.name}: ${formatBytes(max)}보다 큽니다.`,
    count: (f, max) => `${f.name}: 최대 ${max}개까지 올릴 수 있습니다.`,
    remove: (f) => `${f.name} 삭제`,
    progress: (f) => `${f.name} 업로드`,
  },
  listbox: { empty: "항목이 없습니다" },
  menu: { back: "뒤로" },
  nav: {
    label: "주 메뉴",
    close: "메뉴 닫기",
    search: "메뉴 검색",
    searchPlaceholder: "검색 또는 이동",
    searchTooltip: "검색",
    collapse: "사이드바 접기",
    expand: "사이드바 펼치기",
  },
  numberInput: {
    decrement: "줄이기",
    increment: "늘리기",
    range: (min, max) =>
      min != null && max != null ? `${min}에서 ${max} 사이로 입력하세요.` : min != null ? `${min} 이상으로 입력하세요.` : max != null ? `${max} 이하로 입력하세요.` : "숫자를 입력하세요.",
  },
  otpInput: { label: "인증 코드", incomplete: (missing, n) => `${n}자리를 모두 입력하세요. ${missing}자리가 남았습니다.` },
  pagination: { label: "페이지 이동", prev: "이전 페이지", next: "다음 페이지" },
  passwordInput: { reveal: "비밀번호 보기", capsLock: "Caps Lock이 켜져 있습니다." },
  popover: { close: "닫기" },
  pricingTable: { billing: "결제 주기", monthly: "월간", yearly: "연간", perMonth: "/월", perYear: "/년", excluded: "제외", recommended: "추천" },
  progress: { label: "진행률", spinner: "불러오는 중" },
  relativeTime: {},
  saveBar: {
    dirty: (n) => frag("저장하지 않은 변경 ", n, "건"),
    guard: (n) => frag("변경 ", n, "건을 저장하지 않아 이동하지 않았습니다. 저장하거나 버리고 이동하세요."),
    saving: "저장하는 중…",
    saved: "저장했습니다",
    error: (n, e) => frag("저장하지 못했습니다", e instanceof Error && e.message ? ` (${e.message})` : "", ". 변경 ", n, "건은 그대로 있습니다."),
    save: "저장",
    retry: "다시 시도",
    revert: "되돌리기",
    discard: "버리고 이동",
    region: "저장",
  },
  searchInput: { label: "검색", placeholder: "검색", clear: "검색어 지우기" },
  select: { placeholder: "선택하세요", required: "항목을 선택하세요." },
  selectionBar: { label: "선택한 항목", unit: "개 선택됨", clear: "선택 해제" },
  slider: { min: "최솟값", max: "최댓값" },
  splitView: {
    close: "닫기",
    back: "목록으로",
    prev: "이전 항목",
    next: "다음 항목",
    resize: "상세 칸 너비",
    keepEditing: "계속 편집",
    discardClose: "버리고 닫기",
    discardSwitch: "버리고 이동",
    askClose: "저장하지 않은 변경 사항을 버리고 닫을까요?",
    askSwitch: "저장하지 않은 변경 사항을 버리고 다른 항목으로 옮길까요?",
  },
  stat: { up: "증가", down: "감소", flat: "변동 없음" },
  stepper: { label: "진행 단계", complete: "완료", error: "오류", summary: (n, total) => `단계 ${n}/${total}` },
  tag: {
    group: "태그",
    empty: "태그 없음",
    remove: (t) => `${t} 삭제`,
    removeUnnamed: "삭제",
    removed: (t) => `${t} 삭제함`,
  },
  tagInput: {
    list: "입력한 항목",
    required: "하나 이상 입력하세요.",
    remove: (t) => `${t} 삭제`,
    added: (t) => `${t.join(", ")} 추가함`,
    removed: (t) => `${t} 삭제함`,
    duplicate: (t) => `${t}은(는) 이미 있습니다`,
    status: (n) => (n ? `제안 ${n}개` : ""),
    max: (n) => `최대 ${n}개까지 입력할 수 있습니다.`,
  },
  textarea: { limit: (over, max) => `${max}자를 넘었습니다. ${over}자를 줄이세요.` },
  toaster: { label: "알림", close: "닫기" },
  toolbar: { label: "도구 모음" },
  topNav: { label: "주 메뉴", menu: "메뉴 열기", menuTitle: "메뉴" },
  splitButton: { more: "옵션 더 보기" },
  splitter: { resize: "크기 조절" },
  editable: { hint: "눌러서 편집", placeholder: "비어 있음", submit: "저장", cancel: "취소", saving: "저장 중", failed: "저장하지 못했습니다. 이전 값으로 되돌렸습니다." },
  virtualList: { loading: "더 불러오는 중" },
  logViewer: {
    label: "로그", tools: "로그 도구", search: "로그에서 찾기", searchPlaceholder: "찾기", prev: "이전 결과", next: "다음 결과",
    matchCase: "대소문자 구분", regex: "정규식", invalidRegex: "정규식 오류", noMatches: "결과 없음",
    matches: (c, n, capped) => `${c > 0 ? c : "–"} / ${n}${capped ? "+" : ""}`,
    wrap: "줄 바꿈", ansi: "ANSI 색", timestamps: "시각", copyAll: "로그 복사", copySelection: (n) => `선택한 ${n}줄 복사`,
    jump: "맨 아래로", jumpNew: (n) => `맨 아래로 · 새 줄 ${n}개`,
    newLines: (n, e) => (e ? `새 줄 ${n}개, 오류 ${e}개` : `새 줄 ${n}개`), line: (n) => `${n}번 줄`,
    levels: { debug: "디버그", info: "정보", warn: "경고", error: "오류" }, empty: "로그가 없습니다",
  },
  chat: {
    list: "메시지", you: "나", newMessages: (n) => `새 메시지 ${n}개`, jump: "맨 아래로", loadingOlder: "이전 메시지 불러오는 중", empty: "아직 메시지가 없습니다",
    status: { sending: "보내는 중", sent: "보냄", delivered: "전달됨", read: "읽음", failed: "보내지 못했습니다" }, retry: "다시 보내기",
    today: "오늘", yesterday: "어제",
    typing: (names) => (names.length === 0 ? "입력 중" : names.length === 1 ? `${names[0]}님이 입력 중` : names.length === 2 ? `${names[0]}, ${names[1]}님이 입력 중` : `${names[0]} 외 ${names.length - 1}명이 입력 중`),
    composer: "메시지", placeholder: "메시지 입력", send: "보내기",
    composerHint: "Enter로 보내고 Shift+Enter로 줄을 바꿉니다", composerHintMod: "Ctrl+Enter 또는 ⌘+Enter로 보냅니다",
    attachment: {
      uploading: "올리는 중", uploadingPct: (p) => `올리는 중 ${p}%`, uploadingOf: (n) => `${n} 올리는 중`,
      cancel: (n) => `${n} 올리기 취소`, remove: (n) => `${n} 빼기`,
    },
  },
  activityFeed: {
    label: "활동", today: "오늘", yesterday: "어제", showNew: (n) => `새 이벤트 ${n}개`, newEvents: (n) => `새 이벤트 ${n}개`,
    loading: "이전 활동 불러오는 중", empty: "아직 활동이 없습니다",
  },
  richTextEditor: {
    label: "본문", toolbar: "서식", hint: "Markdown처럼 써도 됩니다(## 제목, - 목록, **굵게**). 목록에서 Tab은 들여쓰기, Esc를 누른 뒤 Tab은 편집기 밖으로 나갑니다.",
    bold: "굵게", italic: "기울임", underline: "밑줄", strike: "취소선", code: "인라인 코드", link: "링크",
    heading2: "제목 2", heading3: "제목 3", bulletList: "글머리 기호 목록", orderedList: "번호 목록", quote: "인용", codeBlock: "코드 블록", divider: "구분선",
    undo: "실행 취소", redo: "다시 실행",
    linkTitle: "링크", linkUrl: "주소", linkText: "표시할 글자", linkApply: "적용", linkRemove: "링크 없애기",
    linkInvalid: "http·https·mailto·tel 주소나 상대 주소만 쓸 수 있습니다.",
    count: (n, max) => (max === undefined ? `${n}자` : `${n} / ${max}자`), over: (over, max) => `${max}자를 넘었습니다. ${over}자를 줄이세요.`,
    required: "내용을 입력하세요.",
  },
  mentions: {
    list: "제안", loading: "찾는 중…", empty: "맞는 항목이 없습니다", status: (n) => (n ? `제안 ${n}개` : "제안 없음"),
    hint: (p) => `${p} 다음에 이름을 쓰면 제안이 열립니다. 위아래 화살표로 고르고 Enter나 Tab으로 넣습니다.`,
  },
};

export const en: Messages = {
  alert: { dismiss: "Dismiss" },
  appShell: { drawer: "Menu", menu: "Open menu" },
  avatarGroup: { more: (n) => `${n} more` },
  breadcrumb: { label: "Breadcrumb" },
  calendar: { prev: "Previous month", next: "Next month", single: "Choose a date", range: "Choose a date range" },
  checkbox: { selectAll: "Select all" },
  codeBlock: { copy: "Copy code", name: "Code" },
  combobox: {
    loading: "Loading…",
    empty: "No results",
    status: (n) => (n ? `${n} ${plural(n, "result", "results")}` : "No results"),
    open: "Show options",
    remove: (l) => `Remove ${l}`,
    added: (l) => `${l} selected`,
    removed: (l) => `${l} removed`,
    list: "Selected items",
    required: "Select at least one.",
  },
  commandPalette: {
    label: "Command palette",
    placeholder: "Search commands",
    empty: "No matching commands",
    status: (n) => (n ? `${n} ${plural(n, "command", "commands")}` : "No results"),
    loading: "Loading…",
    recent: "Recent",
    back: "Back",
    hintMove: "Navigate",
    hintRun: "Run",
    hintClose: "Close",
    hintBack: "Back",
  },
  confirmDialog: {
    confirm: "Confirm",
    cancel: "Cancel",
    done: "Done",
    mismatch: "The text doesn't match.",
    error: "Something went wrong. Try again.",
    requireText: (phrase) => frag("Type ", phrase, " to confirm"),
  },
  contextMenu: { label: "Context menu" },
  copyButton: { label: "Copy", copied: "Copied", failed: "Couldn't copy. Select the text and copy it yourself" },
  dataTable: {
    empty: "Nothing to show.",
    selectAll: "Select all",
    selectRow: (name) => `Select ${name}`,
    resize: (name) => `${name} column width`,
  },
  columnsMenu: { label: "Columns" },
  datePicker: {
    invalid: "Enter a date as YYYY-MM-DD.",
    unavailable: "This date isn't available.",
    open: "Open calendar",
    dialog: "Choose a date",
    start: "Start date",
    end: "End date",
    order: "The end date is before the start date.",
    presets: "Presets",
  },
  drawer: { close: "Close" },
  fileUpload: {
    dropzone: "Drop files here or click to browse",
    type: (f) => `${f.name}: This file type isn't accepted.`,
    size: (f, max) => `${f.name}: Larger than ${formatBytes(max)}.`,
    count: (f, max) => `${f.name}: You can upload up to ${max} ${plural(max, "file", "files")}.`,
    remove: (f) => `Remove ${f.name}`,
    progress: (f) => `Uploading ${f.name}`,
  },
  listbox: { empty: "No items" },
  menu: { back: "Back" },
  nav: {
    label: "Main",
    close: "Close menu",
    search: "Search menu",
    searchPlaceholder: "Search or jump to",
    searchTooltip: "Search",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
  },
  numberInput: {
    decrement: "Decrease",
    increment: "Increase",
    range: (min, max) =>
      min != null && max != null ? `Enter a number from ${min} to ${max}.` : min != null ? `Enter ${min} or more.` : max != null ? `Enter ${max} or less.` : "Enter a number.",
  },
  otpInput: {
    label: "Verification code",
    incomplete: (missing, n) => `Enter all ${n} characters. ${missing} ${plural(missing, "is", "are")} missing.`,
  },
  pagination: { label: "Pagination", prev: "Previous page", next: "Next page" },
  passwordInput: { reveal: "Show password", capsLock: "Caps Lock is on." },
  popover: { close: "Close" },
  pricingTable: { billing: "Billing period", monthly: "Monthly", yearly: "Yearly", perMonth: "/mo", perYear: "/yr", excluded: "Not included", recommended: "Recommended" },
  progress: { label: "Progress", spinner: "Loading" },
  relativeTime: {},
  saveBar: {
    dirty: (n) => frag("Unsaved changes: ", n),
    guard: (n) => frag("You have unsaved changes (", n, "). Save them, or discard them and leave."),
    saving: "Saving…",
    saved: "Saved",
    error: (n, e) => frag("Couldn't save", e instanceof Error && e.message ? ` (${e.message})` : "", ". Your changes (", n, ") are still here."),
    save: "Save",
    retry: "Try again",
    revert: "Revert",
    discard: "Discard and leave",
    region: "Save",
  },
  searchInput: { label: "Search", placeholder: "Search", clear: "Clear search" },
  select: { placeholder: "Select…", required: "Select an option." },
  selectionBar: { label: "Selection", unit: " selected", clear: "Clear selection" },
  slider: { min: "Minimum", max: "Maximum" },
  splitView: {
    close: "Close",
    back: "Back to list",
    prev: "Previous item",
    next: "Next item",
    resize: "Detail pane width",
    keepEditing: "Keep editing",
    discardClose: "Discard and close",
    discardSwitch: "Discard and switch",
    askClose: "Discard unsaved changes and close?",
    askSwitch: "Discard unsaved changes and switch to another item?",
  },
  stat: { up: "increase", down: "decrease", flat: "no change" },
  stepper: { label: "Steps", complete: "completed", error: "error", summary: (n, total) => `Step ${n} of ${total}` },
  tag: {
    group: "Tags",
    empty: "No tags",
    remove: (t) => `Remove ${t}`,
    removeUnnamed: "Remove",
    removed: (t) => `${t} removed`,
  },
  tagInput: {
    list: "Entered items",
    required: "Enter at least one.",
    remove: (t) => `Remove ${t}`,
    added: (t) => `${t.join(", ")} added`,
    removed: (t) => `${t} removed`,
    duplicate: (t) => `${t} is already added`,
    status: (n) => (n ? `${n} ${plural(n, "suggestion", "suggestions")}` : ""),
    max: (n) => `You can add up to ${n}.`,
  },
  textarea: { limit: (over, max) => `Over the ${max}-character limit. Remove ${over}.` },
  toaster: { label: "Notifications", close: "Close" },
  toolbar: { label: "Toolbar" },
  topNav: { label: "Main", menu: "Open menu", menuTitle: "Menu" },
  splitButton: { more: "More options" },
  splitter: { resize: "Resize" },
  editable: { hint: "Press to edit", placeholder: "Empty", submit: "Save", cancel: "Cancel", saving: "Saving", failed: "Couldn't save. The previous value is back." },
  virtualList: { loading: "Loading more" },
  logViewer: {
    label: "Log", tools: "Log tools", search: "Find in log", searchPlaceholder: "Find", prev: "Previous match", next: "Next match",
    matchCase: "Match case", regex: "Regular expression", invalidRegex: "Invalid pattern", noMatches: "No results",
    matches: (c, n, capped) => `${c > 0 ? c : "–"} of ${n}${capped ? "+" : ""}`,
    wrap: "Wrap lines", ansi: "ANSI colours", timestamps: "Timestamps", copyAll: "Copy log", copySelection: (n) => `Copy ${n} selected ${plural(n, "line", "lines")}`,
    jump: "Jump to end", jumpNew: (n) => `Jump to end · ${n} new ${plural(n, "line", "lines")}`,
    newLines: (n, e) => `${n} new ${plural(n, "line", "lines")}${e ? `, ${e} ${plural(e, "error", "errors")}` : ""}`, line: (n) => `Line ${n}`,
    levels: { debug: "debug", info: "info", warn: "warning", error: "error" }, empty: "No log lines",
  },
  chat: {
    list: "Messages", you: "You", newMessages: (n) => `${n} new ${plural(n, "message", "messages")}`, jump: "Jump to latest", loadingOlder: "Loading earlier messages", empty: "No messages yet",
    status: { sending: "Sending", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not sent" }, retry: "Retry",
    today: "Today", yesterday: "Yesterday",
    typing: (names) => (names.length === 0 ? "Typing" : names.length === 1 ? `${names[0]} is typing` : names.length === 2 ? `${names[0]} and ${names[1]} are typing` : `${names[0]} and ${names.length - 1} others are typing`),
    composer: "Message", placeholder: "Write a message", send: "Send",
    composerHint: "Enter sends, Shift+Enter adds a line", composerHintMod: "Ctrl+Enter or ⌘+Enter sends",
    attachment: {
      uploading: "Uploading", uploadingPct: (p) => `Uploading ${p}%`, uploadingOf: (n) => `Uploading ${n}`,
      cancel: (n) => `Cancel uploading ${n}`, remove: (n) => `Remove ${n}`,
    },
  },
  activityFeed: {
    label: "Activity", today: "Today", yesterday: "Yesterday", showNew: (n) => `${n} new ${plural(n, "event", "events")}`,
    newEvents: (n) => `${n} new ${plural(n, "event", "events")}`, loading: "Loading earlier activity", empty: "No activity yet",
  },
  richTextEditor: {
    label: "Text", toolbar: "Formatting", hint: "Markdown works as you type (## heading, - list, **bold**). In a list, Tab indents; press Esc, then Tab, to leave the editor.",
    bold: "Bold", italic: "Italic", underline: "Underline", strike: "Strikethrough", code: "Inline code", link: "Link",
    heading2: "Heading 2", heading3: "Heading 3", bulletList: "Bulleted list", orderedList: "Numbered list", quote: "Quote", codeBlock: "Code block", divider: "Divider",
    undo: "Undo", redo: "Redo",
    linkTitle: "Link", linkUrl: "Address", linkText: "Text to show", linkApply: "Apply", linkRemove: "Remove link",
    linkInvalid: "Use an http, https, mailto or tel address, or a relative one.",
    count: (n, max) => (max === undefined ? `${n} ${plural(n, "character", "characters")}` : `${n} / ${max}`),
    over: (over, max) => `Over the ${max}-character limit. Remove ${over}.`,
    required: "Enter some text.",
  },
  mentions: {
    list: "Suggestions", loading: "Searching…", empty: "No matches", status: (n) => (n ? `${n} ${plural(n, "suggestion", "suggestions")}` : "No suggestions"),
    hint: (p) => `Type ${p} for suggestions. Use the arrow keys to choose, Enter or Tab to insert.`,
  },
};

/** Messages with every key optional, at any depth: what LocaleProvider's `messages` takes. */
export type PartialMessages = { [S in keyof Messages]?: Partial<Messages[S]> };
