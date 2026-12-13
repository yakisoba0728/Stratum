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
  /** Charts (ChartBase and the charts on it, Sparkline, Heatmap): what assistive technology hears, the legend, the
   * table toggle and the empty and loading notes. `summary` describes the chart; `sparkline` a sparkline's name. */
  chart: {
    roledescription: string;
    legend: string;
    showTable: string;
    hideTable: string;
    empty: string;
    loading: string;
    hint: string;
    rangeHint: string;
    noValue: string;
    x: string;
    series: string;
    value: string;
    share: string;
    summary: (info: { series: string[]; from: string; to: string; count: number; thresholds: string[] }) => string;
    rangeSelected: (from: string, to: string) => string;
    sparkline: (info: { min: string; max: string; last: string }) => string;
    heatmapHint: string;
    total: string;
  };
  gantt: {
    roledescription: string;
    hint: string;
    rowHeader: string;
    maintenance: string;
    milestone: string;
    now: string;
    progress: (percent: string) => string;
    span: (from: string, to: string) => string;
    previous: string;
    next: string;
    today: string;
    zoomIn: string;
    zoomOut: string;
    empty: string;
    showing: (range: string) => string;
  };
  stageBar: {
    roledescription: string;
    hint: string;
    run: string;
    stage: string;
    start: string;
    duration: string;
    total: string;
    share: string;
    p95: string;
    overP95: (by: string) => string;
    ofP95: (percent: string) => string;
    empty: string;
  };
  qrCode: {
    label: string;
    loading: string;
    expired: string;
    refresh: string;
    tooLong: string;
  };
  signaturePad: {
    label: string;
    placeholder: string;
    undo: string;
    clear: string;
    empty: string;
    signed: (strokes: number) => string;
    hint: string;
  };
  angleSlider: { label: string };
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
  chart: {
    roledescription: "차트",
    legend: "범례",
    showTable: "표로 보기",
    hideTable: "표 숨기기",
    empty: "데이터가 없습니다",
    loading: "불러오는 중",
    hint: "화살표 키로 값을 하나씩 들어 봅니다.",
    rangeHint: "Shift와 화살표로 구간을 고르고 Enter로 확대합니다.",
    noValue: "값 없음",
    x: "항목",
    series: "계열",
    value: "값",
    share: "비율",
    summary: ({ series, from, to, count, thresholds }) =>
      `${series.join(", ")}. ${from}부터 ${to}까지 값 ${count}개.${thresholds.length ? ` 기준선: ${thresholds.join(", ")}.` : ""}`,
    rangeSelected: (from, to) => `${from}부터 ${to}까지 골랐습니다.`,
    sparkline: ({ min, max, last }) => `최저 ${min}, 최고 ${max}, 마지막 ${last}`,
    heatmapHint: "화살표 키로 칸을 옮깁니다. Home·End는 행의 처음과 끝, Ctrl+Home·End는 표의 처음과 끝입니다.",
    total: "합계",
  },
  gantt: {
    roledescription: "일정표",
    hint: "화살표 키로 일정 사이를 옮기고 Enter로 엽니다. Home·End는 행의 처음과 끝, PageUp·PageDown은 앞뒤 기간입니다.",
    rowHeader: "대상",
    maintenance: "점검",
    milestone: "이정표",
    now: "지금",
    progress: (percent) => `진행 ${percent}`,
    span: (from, to) => `${from}부터 ${to}까지`,
    previous: "이전 기간",
    next: "다음 기간",
    today: "오늘",
    zoomIn: "확대",
    zoomOut: "축소",
    empty: "이 기간에는 일정이 없습니다",
    showing: (range) => `표시 기간: ${range}`,
  },
  stageBar: {
    roledescription: "단계 막대",
    hint: "화살표 키로 단계를 옮깁니다. 위아래 화살표는 다른 실행의 같은 단계로 갑니다.",
    run: "실행",
    stage: "단계",
    start: "시작",
    duration: "걸린 시간",
    total: "합계",
    share: "비율",
    p95: "p95",
    overP95: (by) => `p95 초과 ${by}`,
    ofP95: (percent) => `p95의 ${percent}`,
    empty: "실행 기록이 없습니다",
  },
  qrCode: {
    label: "QR 코드",
    loading: "불러오는 중",
    expired: "만료된 코드입니다",
    refresh: "새로 고침",
    tooLong: "QR 코드에 담기에 너무 깁니다",
  },
  signaturePad: {
    label: "서명",
    placeholder: "여기에 서명하세요",
    undo: "실행 취소",
    clear: "지우기",
    empty: "서명 없음",
    signed: (n) => `서명함, 획 ${n}개`,
    hint: "마우스·손가락·펜으로 그립니다. Ctrl+Z는 마지막 획 취소, Delete는 모두 지우기입니다.",
  },
  angleSlider: { label: "각도" },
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
  chart: {
    roledescription: "chart",
    legend: "Legend",
    showTable: "Show as table",
    hideTable: "Hide table",
    empty: "No data",
    loading: "Loading",
    hint: "Use the arrow keys to step through the values.",
    rangeHint: "Shift and the arrow keys mark a range; Enter zooms to it.",
    noValue: "No value",
    x: "Item",
    series: "Series",
    value: "Value",
    share: "Share",
    summary: ({ series, from, to, count, thresholds }) =>
      `${series.join(", ")}. ${count} ${plural(count, "value", "values")} from ${from} to ${to}.${thresholds.length ? ` Reference lines: ${thresholds.join(", ")}.` : ""}`,
    rangeSelected: (from, to) => `Selected ${from} to ${to}.`,
    sparkline: ({ min, max, last }) => `Low ${min}, high ${max}, last ${last}`,
    heatmapHint: "Arrow keys move between cells. Home and End go to the start and end of a row; Ctrl+Home and Ctrl+End to the first and last cell.",
    total: "Total",
  },
  gantt: {
    roledescription: "schedule",
    hint: "Arrow keys move between items; Enter opens one. Home and End go to the start and end of a row, Page Up and Page Down to the previous and next period.",
    rowHeader: "Resource",
    maintenance: "Maintenance",
    milestone: "Milestone",
    now: "Now",
    progress: (percent) => `${percent} done`,
    span: (from, to) => `${from} to ${to}`,
    previous: "Previous period",
    next: "Next period",
    today: "Today",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    empty: "Nothing scheduled in this period",
    showing: (range) => `Showing ${range}`,
  },
  stageBar: {
    roledescription: "stage bar",
    hint: "Arrow keys move between stages; up and down go to the same stage in another run.",
    run: "Run",
    stage: "Stage",
    start: "Start",
    duration: "Duration",
    total: "Total",
    share: "Share",
    p95: "p95",
    overP95: (by) => `over p95 by ${by}`,
    ofP95: (percent) => `${percent} of p95`,
    empty: "No runs yet",
  },
  qrCode: {
    label: "QR code",
    loading: "Loading",
    expired: "This code has expired",
    refresh: "Refresh",
    tooLong: "Too long for a QR code",
  },
  signaturePad: {
    label: "Signature",
    placeholder: "Sign here",
    undo: "Undo",
    clear: "Clear",
    empty: "Not signed",
    signed: (n) => `Signed, ${n} ${plural(n, "stroke", "strokes")}`,
    hint: "Draw with a mouse, finger or pen. Ctrl+Z undoes the last stroke; Delete clears it all.",
  },
  angleSlider: { label: "Angle" },
};

/** Messages with every key optional, at any depth: what LocaleProvider's `messages` takes. */
export type PartialMessages = { [S in keyof Messages]?: Partial<Messages[S]> };
