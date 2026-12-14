// The shape of the built-in text: one section per component (labels, status lines, error messages; functions take what
// the text needs, a count or a name). The text itself sits beside each component (`<folder>/messages.ts`, Korean and
// English), so a bundle carries only the sections of the components it uses; `koMessages` / `enMessages` gather them all.
import type { ReactNode } from "react";
import type { TimeRangeWords } from "../timerangepicker/ranges.js";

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
  // Tree, Cascader, Menubar, TableOfContents (appended).
  /** Tree: shown without items, and read after a node whose children are loading. */
  tree: { empty: string; loading: string };
  /** Cascader: the trigger's placeholder, the search field, its empty result and result count, the phone sheet's back
   * row, and the constraint message when `required` and nothing is chosen. */
  cascader: { placeholder: string; search: string; empty: string; status: (count: number) => string; back: string; required: string };
  /** Menubar: the bar's name when it is given none. */
  menubar: { label: string };
  /** TableOfContents: the navigation landmark's name when it is given none. */
  tableOfContents: { label: string };
  // BottomNav, Sortable, Transfer, Tour (appended).
  /** BottomNav: the landmark's name when it is given none, and an item's badge count as read aloud. */
  bottomNav: { label: string; badge: (count: number) => string };
  /** Sortable: the keyboard instructions, a grip's name, and what is announced as an item is picked up, moved, dropped
   * or put back (positions are 1-based; `list` names the other list an item moved into). */
  sortable: {
    instructions: string;
    handle: (item: string) => string;
    lifted: (item: string, position: number, total: number) => string;
    moved: (item: string, position: number, total: number, list?: string) => string;
    dropped: (item: string, from: number, to: number, list?: string) => string;
    cancelled: (item: string, position: number) => string;
  };
  /** Transfer: the two lists' default titles, the move buttons, search, select-all, the count and empty lists, and the
   * announcement after a move. */
  transfer: {
    source: string;
    target: string;
    toTarget: string;
    toSource: string;
    search: (list: string) => string;
    selectAll: (list: string) => string;
    count: (selected: number, total: number) => string;
    empty: string;
    noMatch: string;
    moved: (count: number, list: string) => string;
  };
  /** Tour: the dialog's name without a title, its buttons, and the step counter (`progress` as read aloud). */
  tour: { label: string; prev: string; next: string; skip: string; done: string; close: string; progress: (step: number, total: number) => string };
  // Display components: Carousel, Timeline, DataList, Image and Lightbox, Rating (Highlight has no text).
  /** Carousel: the region's and each slide's role description, the buttons, a slide's position, the picker's dots
   * and the automatic slide show's button. */
  carousel: {
    roleDescription: string;
    slideRoleDescription: string;
    prev: string;
    next: string;
    slide: (index: number, total: number) => string;
    pickers: string;
    goTo: (index: number) => string;
    play: string;
    pause: string;
  };
  /** Timeline: the word read after a pending item's title. */
  timeline: { pending: string };
  /** DataList: read for an item without a value (the dash it shows is hidden). */
  dataList: { empty: string };
  /** Image: the fallback's text when the image fails, and the name of the button that opens the preview. */
  image: { error: string; preview: (alt: string) => string };
  /** Lightbox: the viewer's name and its buttons; `position` is "3 / 8", `zoom` the zoom level read out. */
  lightbox: {
    label: string;
    close: string;
    prev: string;
    next: string;
    zoomIn: string;
    zoomOut: string;
    reset: string;
    position: (index: number, total: number) => string;
    zoom: (percent: number) => string;
  };
  /** Rating: the group's name without a label, each choice's name, and the read-only rating's name. */
  rating: { label: string; value: (value: number) => string; readOnly: (value: number, count: number) => string };
  /** StatusDot: the word read for each status, and for a tone given without one. */
  statusDot: {
    operational: string; degraded: string; partialOutage: string; outage: string; maintenance: string; unknown: string;
    success: string; warning: string; danger: string; info: string; neutral: string;
  };
  /**
   * StatusStrip: the region's name, the summary line (the worst status and how many services are in it), each uptime
   * cell's name, the uptime figure, the ends of the history's axis, and the narrow-screen toggle.
   */
  statusStrip: {
    label: string;
    summary: (status: "operational" | "degraded" | "partial-outage" | "outage" | "maintenance" | "unknown", count: number, total: number) => string;
    history: (service: string, count: number, period: "day" | "hour") => string;
    cell: (when: string, uptime: string | null, incidents: number) => string;
    uptime: (percent: string) => string;
    ago: (count: number, period: "day" | "hour") => string;
    today: string;
    now: string;
    expand: string;
    collapse: string;
  };
  /** IncidentBanner: the region's name, the status words, the affected services, the start, paging, and the announcement. */
  incidentBanner: {
    label: string;
    status: { investigating: string; identified: string; monitoring: string; resolved: string };
    affected: (services: string) => string;
    started: (time: ReactNode) => ReactNode;
    position: (index: number, total: number) => string;
    prev: string;
    next: string;
    expand: string;
    collapse: string;
    dismiss: string;
    announce: (title: string, status: string) => string;
  };
  /** Marquee: the pause button's names. */
  marquee: { pause: string; play: string };
  /** TimePicker: input errors, the list button and its popover (also DateTimePicker's time half). */
  timePicker: { invalid: string; unavailable: string; open: string; dialog: string };
  /** DateTimePicker: the names of its two inputs, and the message while only one of them is filled. */
  dateTimePicker: { date: string; time: string; missingDate: string; missingTime: string };
  /** TimeRangePicker: the words ranges are described in (`last`, `today`…, as `formatTimeRange` takes them), the bar's
   * buttons, the panel's headings and fields, and its error messages. */
  timeRangePicker: TimeRangeWords & {
    label: string;
    dialog: string;
    earlier: string;
    later: string;
    zoomOut: string;
    presets: string;
    recent: string;
    custom: string;
    from: string;
    to: string;
    hint: string;
    apply: string;
    invalid: string;
    order: string;
    outOfBounds: string;
    timeZone: string;
    local: string;
    utc: string;
  };
  /** Scheduler: the toolbar (view names, today, previous/next per view), the grid's headers, the "+N" link and its
   * name, the list's empty message, and what is announced when an event is moved with the keyboard. */
  scheduler: {
    label: string;
    views: string;
    month: string;
    week: string;
    day: string;
    list: string;
    today: string;
    prevMonth: string;
    nextMonth: string;
    prevWeek: string;
    nextWeek: string;
    prevDay: string;
    nextDay: string;
    allDay: string;
    time: string;
    more: (n: number) => string;
    moreLabel: (n: number, day: string) => string;
    empty: string;
    moved: (title: string, when: string) => string;
  };
  /** ColorArea: the group's name, its two sliders, their role description and value text ("채도 40%, #336791"). */
  colorArea: { label: string; saturation: string; brightness: string; roleDescription: string; valueText: (label: string, n: number, hex: string) => string };
  /** ColorSlider: the channels' names and how a value is read out. */
  colorSlider: { hue: string; alpha: string; valueText: (channel: "hue" | "alpha", n: number) => string };
  /** ColorSwatch: the name of an empty swatch. */
  colorSwatch: { none: string };
  /** ColorField: the message while the text isn't a colour. */
  colorField: { invalid: string };
  /** ColorPicker: the trigger's name (outside a Field), the panel, its format switch, text field and swatches. */
  colorPicker: { label: string; dialog: string; format: string; value: string; swatches: string };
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
    /** Read with the pad when it is required (an image can't carry aria-required). */
    required: string;
  };
  angleSlider: { label: string };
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

/** One section's text in both languages, with its name in `Messages`: what a component hands to `useMessages`. */
export interface MessageSection<K extends keyof Messages> {
  name: K;
  ko: Messages[K];
  en: Messages[K];
}

export type PartialMessages = { [S in keyof Messages]?: Partial<Messages[S]> };
