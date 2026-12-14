# Changelog

[한국어](CHANGELOG.md) · **English**

## Unreleased

### Fixed
- VirtualList (and MessageList, LogViewer, ActivityFeed and DataTable's `virtualize` on top of it): a list put under `display: none` (a closed tab panel, a collapsed section) lost its place. While hidden every item measured 0 and that size was kept, and the scroll position and viewport read 0, which moved the range to the top. When the list came back the browser restored the scroll position, but over items laid out shorter than they are, so something else was in view. Now, while hidden, the list keeps the position and sizes it last read, ignores 0 sizes from items without a box, and doesn't write to the scroller (following the end, anchoring and `scrollToIndex` only move the kept position). When it comes back, that position is written back first. A list mounted while hidden (a tab not opened yet) with `initialAlign="end"` starts at the end once shown.
- SplitView: with the detail pane closed, the page scrolled sideways by 19px. The resize handle in the closed slot (0 wide, hidden) stuck out 19px past the root's inline end, and hidden boxes still count in the scroll width. The handle is now no wider than its slot (plus its 5px over the list), and the grip inside is clipped to it. When open, the 24px grab area and the look are unchanged.

## 0.6.1

### Fixed
- Built-in text is split per component. Up to 0.6.0 every text sat in one module (`locale/messages.js`), so using a single component put every component's Korean and English text into the bundle. TimeRangePicker's range maths (`timerangepicker/ranges.js`) and FileUpload's size formatting (`fileupload/files.js`) came along too (about 11 KB gzip in 0.6.0). Each component now imports only its own folder's text (`combobox/messages.js` and so on), and a bundle holds only the text of the components it uses. For example, Combobox alone goes from 16.1 KB to 9.5 KB gzip (11.6 KB in 0.5.0), and Alert alone from 8.1 KB to 1.3 KB.
- `koMessages`, `enMessages`, the `Messages` and `PartialMessages` types and `LocaleProvider`'s `messages` overrides are unchanged. Importing `koMessages` or `enMessages` still puts every component's text into the bundle.
- Stat: the status dot is drawn as StatusDot's markup instead of through the StatusDot component. It looks and reads the same, and a bundle that uses Stat no longer carries StatusDot's icons.

### Development
- `npm run size` (in CI) lists the text sections in the bundles of a few components and fails if a bundle holds a section, or the range or size helpers, it doesn't use.

## 0.6.0

### Added
- **Hierarchy and navigation:** `Tree` (APG tree view), `Menubar` (a menu bar over Menu), `TableOfContents` (contents that follow the scroll), `Cascader` (multi-level select).
- **Mobile, dragging and guidance:** `BottomNav` (phone bottom tabs, `--bottomnav-space`; a docked SaveBar and the toasts stand above it), `Sortable` (dependency-free drag to reorder, between lists too, `arrayMove`/`moveBetween`), `Transfer` (move items between two lists), `Tour` (a step-by-step guide).
- Built-in messages gain tree, cascader, menubar, tableOfContents, bottomNav, sortable, transfer and tour sections (ko and en).
- **Display components:** `Carousel` (scroll snapping, several per view, loop; the slide show is off by default), `Timeline`, `DataList` (key–value), `Image`, `ImageGroup` and `Lightbox`, `Rating`, `Highlight` (+ `highlightRanges`).
- **Status components:** `StatusDot` (+ status helpers `statusTone`, `statusRank`, `worstStatus`, `statusOrder`, `statusTones`, `isStatusName`), `StatusStrip` (+ server-side aggregates `summarizeStatus`, `uptimePercent`, `uptimeStatus`, `entryStatus`, `formatUptime`), `IncidentBanner` (+ `incidentTone`).
- **`Watermark`** (its protection option is not security), **`Marquee`** (pause button; scrollable under reduced motion).
- **Stat:** `status`, `tone` and `dot` — a coloured band on the start edge, a StatusDot before the label, the status word read after it. `Stat.Chart` takes `placement="bottom" | "end"`.
- Built-in messages gain carousel, timeline, dataList, image, lightbox, rating, statusDot, statusStrip, incidentBanner and marquee sections (ko and en).
- **TimePicker, DateTimePicker:** time input (type 930, 9:30, 9:30 pm directly; tidied to the locale's format on blur; a list popover at `step`-minute intervals; min, max, `isTimeDisabled`, `seconds`, `hourCycle`). DateTimePicker holds a date and time as one value (YYYY-MM-DDTHH:mm), limits the time on the min and max days, and marks the empty part invalid when only one is filled. `name` form submission and reset. Pure functions `parseTime`, `formatTime`, `parseISOTime`, `timeSlots`.
- **TimeRangePicker:** relative and absolute time ranges for dashboards — quick ranges, recent ranges (stored by the app), From/To inputs (`now-6h`, `now/d`, `2026-12-14 09:00`), a range calendar, ◀ ▶ and zoom out (stopping at min and max), local/UTC switch, `name`/`fromName`/`toName` form submission. Pure functions `resolveTimeRange`, `formatTimeRange`, `shiftTimeRange`, `zoomTimeRange`, `parseRelative` (server-safe).
- **Scheduler:** month, week, day and list views. Select a range by click, drag or Enter (`onSelect`); move or resize events by dragging or Alt+arrows (`onEventChange`); keyboard moves keep focus on the event and are announced. The grid follows the APG grid pattern, week start and formats follow Calendar, and server rendering uses `now` and `date`.
- **Color picking:** `ColorPicker` (trigger + popover; build your own panel with `ColorPicker.Area`, `Slider`, `Field`, `Swatches`), `ColorArea`, `ColorSlider`, `ColorSwatch`, `ColorSwatchPicker`, `ColorField`. The parts share one state, so the hue survives greys and black; the value is hex (`#rrggbbaa` when translucent); `name` form submission and reset. Pure functions `parseColor`, `formatColor`, `formatHex`, `normalizeHex`, color-space conversions, `contrastRatio` (server-safe).
- Built-in messages gain timePicker, dateTimePicker, timeRangePicker, scheduler, colorArea, colorSlider, colorSwatch, colorField and colorPicker sections (ko and en).
- **Charts:** `TimeSeriesChart`, `BarChart` (stacked, grouped, time axis) and `DonutChart` on `ChartBase` (linear, time and band scales, locale ticks, units, thresholds and annotations, drag to select a range, `syncId`, table view), plus `Sparkline` and `Heatmap`. The scale and unit helpers (`timeTicks`, `formatTimestamp`, `formatUnit`, `formatDuration`, …) are exported too.
- **`Gantt`:** a schedule on the charts' time scale, with maintenance windows, a now line, progress, milestones, keyboard navigation and zoom, and recurring items via `expandRecurrence`.
- **`StageBar`:** a stage-by-stage waterfall that flags p95 overruns (hatching, icon and text), plus a ratio mode.
- **`QRCode`:** a dependency-free `encodeQR`, a logo slot, and loading and expired states.
- **`SignaturePad`:** stroke width from pressure or speed, PNG and SVG data URLs, forms and Field.
- **`AngleSlider`:** an angle dial (APG slider) that snaps to marks, with forms and Field.
- Built-in messages gain chart, gantt, stageBar, qrCode, signaturePad and angleSlider sections (ko and en).
- **Layout and editing:** `ButtonGroup` (attached buttons; Button and IconButton take its size, variant and disabled as defaults), `SplitButton` (primary action + menu), `Splitter` (N resizable panes; collapse, persist, nesting, RTL), `ScrollArea` (overlay scrollbars), `Editable` (inline editing that reverts when an async save fails).
- **Virtualization — `VirtualList`, `useVirtualizer`:** dependency-free, measured sizes with scroll anchoring; horizontal and RTL, start at the bottom, follow the end, load more at either end.
- **`LogViewer`, `useLogBuffer`:** streaming logs of 100k+ lines, in-pane find (regex), level and ANSI colours, line selection, follow.
- **`ActivityFeed`:** a live activity timeline (feed pattern) that holds its place while you read and offers "N new events".
- **Chat parts:** `MessageList`, `Message`, `MessageBubble`, `MessageAttachment`, `TypingIndicator`, `MessageDivider`, `Composer` (ignores Enter mid-IME), `StreamingText`, `messageGroups`.
- **`RichTextEditor`:** a formatting editor without execCommand: allowlist sanitizing (`sanitizeHtml`, `safeHref`), its own undo, Markdown input rules, safe with Korean IME, forms and Field.
- **`Mentions`:** @-mentions with suggestions at the caret, several prefixes, Korean initial-consonant filtering, async options, `parseMentions`.
- Built-in messages gain splitButton, splitter, editable, virtualList, logViewer, chat, activityFeed, richTextEditor and mentions sections (ko and en).

### Changed
- `Stat.Chart` has a fixed height (`--stat-chart-height`, 32px by default) and the chart inside it (svg, div, span or canvas) fills it. An existing 32px sparkline looks the same.
- RelativeTime: with `numeric="auto"`, "last week" and "next week" follow the locale's first day of the week, as Calendar does: Monday in de-DE and en-GB. ko and en-US are unchanged.
- NumberInput: typing takes the input locale's digit grouping (`1,234.5` in ko and en, `1.234,5` in de). The text stays as typed and becomes a plain number (`1234.5`) when the field loses focus. The form always gets that number. In a ko or en field with a fractional step, `1,234` now reads as 1234.
- `LocaleProvider locale=""` is the same as no locale: the outer provider's, else the defaults.
- SelectionBar's English name is now "Selected items" (was "Selection"), matching Combobox.

### Fixed
- LocaleProvider: a key given as `undefined` in `messages` (`{ empty: flag ? "…" : undefined }`, which `Partial` allows) wiped the table's text, leaving a blank label, and a function entry such as `status` crashed when called. It now keeps the table's text, as a left-out key does.
- LocaleProvider: with a malformed Korean tag such as `locale="ko_KR"`, dates and numbers fell back to ko-KR but the text came from the English table. It now uses the Korean table.
- Calendar, DatePicker, DateRangePicker: a `value`, `min`, `max` or `defaultMonth` that isn't `YYYY-MM-DD` (`"23/11/2026"`) threw a RangeError during render and took the tree down. A value with only a valid month part (an API timestamp, `"2026-11-23T10:00:00Z"`) rendered, but no day had a Tab stop. Anything that isn't a real day now counts as unset (`defaultMonth` also takes `"2026-11"`), and DatePicker shows the text with its format error.
- SelectionBar: the leading space of an English `unit` (`" selected"`) disappeared on screen, reading "3selected".
- Menu·ContextMenu submenus: opened quickly from the keyboard while the parent menu was still growing in (↓, End, ↑, →), a submenu was placed against the parent's mid-animation box and stayed 2–4px over its edge. It is placed again once the parent has landed.
- Combobox (multiple included) and Mentions: a key pressed right after the list opened or closed saw the open state a step late. With a list just opened by typing and showing only its empty row, an Enter right away submitted the form; right after a pick or Escape closed the list, an Enter didn't reach the form; and in Mentions an ↓ right after Escape reopened the list.
- Components that follow `<html lang>` (RelativeTime and others) picked up a change only on their next render.
- `LocaleProvider locale=""` gave English text but ko-KR dates and numbers.
- In an engine without week info (Firefox), Gantt and chart weeks always started on Sunday and disagreed with Calendar in de-DE and the like. They all use Calendar's rule now.
- Virtual scrolling (VirtualList, LogViewer, ActivityFeed, Chat's message list): measuring items for the first time while scrolling up interrupted wheel and touch scrolling. In Safari a long wheel turn stopped after about 80px, and iOS momentum scrolling could stop too. Corrections are now held while the user scrolls, with the visible content kept still, and applied at once when the scroll stops.
- IncidentBanner: under a `sticky` banner, a sticky TopNav stuck to the very top too and hid behind it. It now sticks below the banner, by its height (`--incidentbanner-height`).

### Site
- Three English defaults in the Props tables now match the library's text (Textarea `limitMessage`, NumberInput `rangeMessage`, OtpInput `incompleteMessage`).

## 0.5.0

### Added
- **English — `LocaleProvider`:** wrap the app in `<LocaleProvider locale="en-US">` and every component's built-in text (labels, empty states, status lines, error messages, screen reader announcements) is English, and dates, numbers and sorting default to that locale. A `locale` starting with ko picks the Korean table, any other language the English one. `messages` overrides texts per component (`{ combobox: { empty: "Nothing found" } }`); a component's own prop beats both. A nested provider replaces the outer one. `koMessages`, `enMessages` and the `Messages` / `PartialMessages` types are exported. Without a provider everything stays Korean (no behavior change). Korean initial-consonant search works in every language.

### Docs
- English `README.en.md`, `CHANGELOG.en.md` and `CONVENTIONS.en.md`. A language section in the README.

### Site
- English version: switch with the language menu (한국어/English) in the header. The first visit follows the browser's language and the choice is remembered; share with `?lang=en`. Every page's text, sample data and code samples come in both languages (demos of Korean text handling, like initial-consonant search, keep Korean data in English too).
- Polished the landing home: a description paragraph beside the heading, and the app window sits on a band that runs into the next section. "What we cared about" is now a numbered three-column grid (every item has a small live example, from a switch that turns on reduced motion on this page for motion, to a ref example for React 19). In "Try it yourself", an inline Calendar, and the menu cell's right-click area fills the cell. A one-line description per section, with bands and white backgrounds alternating. On narrow screens the order is heading, description, buttons, install command.

## 0.4.1

Fixed 62 defects found in a full codebase audit (six parts read end to end and confirmed with reproduction tests). Each defect is kept as a regression test (unit tests 1,151 → 1,247).

### Behavior changes
- Unified form reset rules: controls that hold a value go back to `defaultValue` when uncontrolled, and when controlled they go back by reporting the value at mount through `onValueChange`. Previously a controlled Combobox (including multiple) and TagInput were cleared, a controlled ToggleGroup did nothing, DatePicker and DateRangePicker ignored reset, and a controlled OtpInput went to an empty value. Listbox and ToggleGroup also receive the reset of an outer form they are tied to with `form`.
- Combobox: a list opened by click, the chevron or the parent's `open` no longer pre-highlights the first option (only when text has been typed). ↓/↑ start from the selected option.
- Utilities: when classes overlap, the narrower one wins (same order as Tailwind) — in `m-auto mt-4`, `mx-auto ms-4`, `my-auto mt-2`, `overflow-hidden overflow-y-auto`, `place-items-center items-start`, `size-8 w-4` and `truncate overflow-visible`, the broader one used to win.
- The `break-words` utility is now `overflow-wrap: break-word` (it was `anywhere`, which squeezed flex and grid items to the width of one syllable). The old value is the new `wrap-anywhere`.
- Staggered entrances follow a curve whose gaps shrink over time (delay of the i-th = one step × (1 − 0.88ⁱ)/0.12). Previously they went at a constant interval and were cut off after a certain count, with everything after it popping in at once — DataTable rows (from the 9th), Tabs panel rows, PageTransition (from the 13th, shown first without animation), Menu and Popover items, Reveal groups. The CheckboxGroup "select all" cascade also speeds up as it goes.
- Light `--color-warning` `#a35c00` → `#a15b00` (contrast on the background 4.47 → 4.55).

### Fixed — overlays
- Tooltip: on mobile, after long-pressing a button to see its description, the next tap on that button did nothing (Android Chrome sends no click after a long press). A tooltip kept up with `open` didn't come back after giving way to a nearby tooltip.
- Dialog, Drawer, ConfirmDialog, Popover: focus didn't go to the `data-autofocus` field when a DatePicker or closed Popover came before it. Now the first visible focusable element is chosen, and if there is none, a Popover's panel takes focus.
- HoverCard: Tab cycled inside the card when the trigger was the last link in the area.
- CommandPalette: reopening kept the async results of the previous query; holding ⌘K/Ctrl+K kept opening and closing it.
- Popover, Menu, Tooltip, ContextMenu, Select, Combobox: on desktops with visible scrollbars, a panel at the right edge slid under the scrollbar (the limit is now the visible width).
- ContextMenu: screen readers read the invisible "바로 가기 메뉴" (shortcut menu) text.
- ContextMenu: inside an element with `transform`, `filter` or `contain: paint`, the menu opened offset by that element's position (scaled proportionally for scale transforms) rather than where you clicked.
- Popover, Menu, ContextMenu: inherited values such as `--popover-w` set on a wrapping element were missed when measuring on first open, so a Popover with the default `align="end"` drifted off the trigger's end once on its first open.

### Fixed — forms
- Field: after a reset, the error line and `aria-invalid` stayed, and `validate` blocked submitting a valid form with the message from before the reset.
- On a Korean keyboard layout, SaveBar ⌘S/Ctrl+S (the browser's save dialog opened) and SearchInput ⌘K didn't work. A shared check, `isKey`, now makes them match CommandPalette, Nav and SplitView.
- NumberInput: `value={NaN}` (e.g. `parseInt("")`) caused an infinite render that broke the screen (now an empty field). Full-width digits ("１２") were dropped. ↑ in an empty field skipped min. Without min, the phone keypad had no '-' (when negatives are allowed, `inputmode="decimal"`; `text` on iPhone).
- Select: when options changed and the value dropped out of the list, the screen showed '선택하세요' (Select…) while the old value was submitted and passed `required`. Space during typeahead was treated as select/open.
- CheckboxGroup "select all": during the animation (up to about 270ms), only part of the selection made it into submission and FormData (now the checks and form data update immediately and only the boxes animate in sequence). After a reset that left the value unchanged, it looked unchecked, and clicking it unchecked everything.
- RadioGroup: inside a form without a `name`, the generated name was submitted.
- Slider, FileUpload: values changed by clicking or drag and drop even inside `<fieldset disabled>` (including the disabled look of OtpInput). Slider: when a fast drag returned to the original value within one render, the last move was discarded.
- OtpInput: a dropped "123-456" was truncated by length before being normalized.

### Fixed — pickers
- Combobox: opening a field that had a value by clicking and then pressing Enter silently changed the value to the first option. Clearing all the text and pressing Enter selected the first option (now it clears the value).
- Combobox and TagInput Korean search: intermediate composition states ('성' → 서울, '붓' → 부산, '닭' → 달걀) found nothing, so "결과가 없습니다" (No results) flickered on every syllable. Double-consonant jamo (ㅄ, ㄳ) are now also searched as two initial consonants.
- TagInput: when two or more rejected entries remained, each edit re-validated them and a half-typed value went in as a tag.
- Calendar: after a key that ended in place (→ at max, Home on the first day of the week), typing in another field made focus jump back to the calendar.
- DatePicker: choosing the day that was already the value didn't close the panel. Eight digits without hyphens (`20261123`) are accepted too (the iPhone numeric keypad has no '-').
- TagGroup: when the parent removed a tag after a server response, focus fell to the page and there was no removal announcement. In an `onRemove` group, the text of disabled tags touched the border.
- Listbox: typeahead "ba" skipped past Banana, which still matched, to Bamboo. Repeating the same letter cycles through the items that start with it.
- ToggleGroup: the hidden input was submitted even when `disabled`. Added a `form` prop.

### Fixed — data
- DataTable: for columns with no entry in a controlled `columnSizes`, a changed width stuck even if the app didn't apply it. In row navigation (the default), turning on `loading` dropped focus to the start of the document (now it goes to the table while loading and back to the original row afterwards).
- SplitView: J/K didn't work on a Korean keyboard layout. Focus disappeared after "버리고 이동" (Discard and go). Remounting the pane content with `key` made toasts overlap the footer. When `SplitView.List` itself scrolled, it didn't follow the current item.
- RelativeTime and `formatRelative`: called January of the same year "작년" (last year), 22 hours earlier on the same day "어제" (yesterday), and the same month "다음 달" (next month) — now words are used only when a calendar boundary is actually crossed (weeks start on Sunday, based on `timeZone`), and numbers otherwise. Future times within a minute ("40초 후", in 40 seconds) froze for 15 seconds at a time. `Infinity`, out-of-range numbers and an unknown `timeZone` broke the screen.
- AnimatedNumber, Meter, Calendar (including DatePicker and DateRangePicker): an invalid `locale` (such as `ko_KR`) broke the screen (now falls back to Korean).
- `.stat-grid`: when the last row wasn't full, the empty cells showed as a gray block.

### Fixed — frames and motion
- AppShell: below 900px, pressing on the drawer with the mouse and releasing outside it left the drag in progress, so the drawer stayed stuck after closing. When the current page was inside a collapsed group or section, focus stayed outside the drawer when the menu opened.
- Nav: when items were added or removed above the current item, the highlight stayed over a different item, and when mounted hidden, the highlight wasn't visible. Nav.Search ⌘K opened the drawer behind an open dialog. Avatar initials contrast 4.49 → body text color.
- Tabs: the outgoing panel ignored the frame's padding and jumped to the edge before disappearing (`Tabs.Panels` with padding).
- Toast: the entrance used a spring curve, so most of the movement finished in the first frame and it seemed to pop in (now it rises from below, overshoots slightly and settles). If the window width changed while it was showing, the first line got cut off. Closing a focused toast from code could leave the remaining toasts' timers paused.
- Reveal: elements much taller than the screen (more than about 6 screens by default, about 3 with `threshold={0.3}`) never appeared.

### Fixed — everything else
- CodeBlock: code after a regular expression containing `/*` or `//`, such as `/\/*$/`, was colored as a comment. `language="constructor"` or `"__proto__"` crashed rendering (server render included). Colors of `'` in JSX text, multi-line HTML attribute values, tsx generics, properties named like keywords such as `props.type`, and CSS selector list lines. Highlighting took quadratic time on long unquoted words (17 seconds for 40,000 characters). Printing cut off everything below `maxHeight` and the ends of long lines.
- Card.Header: two or more extra elements (badges, menu buttons) overlapped. PricingTable.Plan: two or more children added an extra column to the card (now they go in a single `.plan-extra`). Excluded-feature dash contrast 2.84 → 3:1 or more.
- Badge: long text was cut off without an ellipsis (the text goes in `.badge-label`). Kbd: the `+` key disappeared in `keys="Mod++"`. Avatar: given only `aria-labelledby`, it was hidden from assistive technology.
- Giving an `<svg>` as `Nav.Brand`'s `mark` left its size undefined so it grew beyond the tile: now sized like an icon, as in TopNav, and an `<img>` fills the tile.
- `copyText`, CopyButton, CodeBlock: in an iframe where the permissions policy blocks clipboard writes (no `allow="clipboard-write"`), they skip the Clipboard API and run the copy command right inside the click (before, it ran after waiting for the rejection, outside the user gesture).

### Site
- Rebuilt the landing home as a plain, text-led layout: a left-aligned heading and description, a real working app screen, a feature list separated by rules (key combos, initial-consonant search, one line of CSS, accent color swatches that apply to this page right away), a swatch board whose cells share their lines, and an index-style full list. Dropped the aurora, gradient text, floating cards, marquee and number band.
- Docs pages: on desktop the header scrolls away with the page, large headings and lead paragraphs, a comfortable reading width, an "On this page" table of contents on the right from 1280px that marks the current position, preview floors without the dot pattern, a compact sidebar and the same logo as the landing page.
- On docs pages, toasts floated in the center of the area minus the sidebar and looked off-center on screen: now centered on the screen.
- The version shown on the site is read from package.json (it still showed v0.3.0 after 0.4.0 was released).

## 0.4.0

### Breaking changes
- **Combobox types:** `ComboboxProps` is now the union `ComboboxSingleProps | ComboboxMultipleProps` (single-selection usage is unchanged; only `interface X extends ComboboxProps` breaks).
- **`align="start"` in RTL:** Popover, Menu and HoverCard align to the trigger's right edge in RTL (LTR unchanged).
- **Panel `data-side`:** `top`/`bottom` instead of `above`/`below` (`left`/`right` on the sides). Tooltip `placement` keeps working as the old name of `side`.
- **Separator** is a `<span>` instead of a `<div>` (can go inside a paragraph; affects the ref type and the `div.separator` selector).
- **SaveBar `docked={false}`** has ⌘S and the leave confirmation off by default (turn them on with `shortcut` and `warnOnUnload`).
- **Pagination link mode:** with `onPageChange`, an unmodified left click doesn't follow the href (Ctrl/⌘/middle click opens a new tab). The disabled ends also get an `href` (+`aria-disabled`), and `PaginationLinkProps.href` is a required `string`.
- **Toast:** `handle.update()` without a tone turns a loading toast into neutral, and its timer starts.
- **Form reset:** single Combobox, TagInput and OtpInput also go back to `defaultValue` after a native form reset. Reset and `required` reach them even outside the form via `form="id"`.
- **reset.css:** a `<ul>`/`<ol>` with a class has no margins, indentation or bullets (bring them back with `list-disc` or `list-decimal`).
- **PageHeader description** wraps on wide screens too. In **DataTable cell navigation**, Enter on a non-sortable header enters the column resize handle.

### New components
- **Landing:** TopNav (+`Brand`, `Links`, `Link`, `Group`, `Actions`; sticks to the top, blurs when scrolled, Drawer when narrow, `--topnav-bg`, `scrollTarget`, `collapseOn="container"`), Footer (+`Columns`, `Column`, `Link`, `Bottom`), PricingTable (+`Plan`; monthly/yearly, included and excluded features, recommended badge, rows aligned with subgrid), Testimonial, Reveal and `useReveal` (only content below the first screen rises in, once; visible under reduced motion and without JS).
- **Data:** Stepper (`steps`, `aria-current="step"`, horizontal and vertical, go back to past steps, connectors that fill in, "Step 2/4 · name" in narrow frames), Tag and TagGroup (tones, remove and toggle, grid navigation, selection none/single/multiple), Stat (+`Label`, `Value`, `Delta`, `Help`, `Chart`, `.stat-grid`), AnimatedNumber (`Intl.NumberFormat`, roll and count, only the final value for assistive technology), Meter and `meterTone` (low/high/optimum tones, bar and circle).
- **Actions:** CopyButton and `copyText` (polite announcement), CodeBlock (title, language, copy, line numbers, wrapping, `maxHeight`, dependency-free highlighting, `--code-*`) and inline `.code`, Toggle, ToggleGroup (single and multiple, sliding background, `name` for forms), Toolbar (+`Group`, `Separator`, APG toolbar), Listbox (always-open selection list, groups, descriptions, icons).

### Right-to-left (RTL)
- Under `dir="rtl"`, spacing, positions and corners flip through logical properties, and pointing icons and movements that come in from the side (Drawer, shell drawer, SplitView sheet, switch, Progress, Slider) are mirrored. OtpInput stays LTR because it holds a code.
- ←/→ follow the direction: Tabs, Calendar, TagInput, SplitView handle, horizontal Slider (the right end is the minimum), Menu submenus, DataTable cells, Combobox chips. ContextMenu opens to the left of where you clicked.
- Tooltip `placement="start" | "end"` (used by the AppShell rail tooltips).

### New features
- **Combobox:** option groups (`group`, `role="group"`, groups left empty by filtering are hidden) and multiple selection (`multiple`, `value: string[]`: toggles while the list stays open, removable chips, a hidden input per value, `required` checks the value, form reset goes to `defaultValue`, text via `removeLabel`, `addedMessage`, `removedMessage`, `listLabel`, `requiredMessage`).
- **Menu and ContextMenu:** `Menu.CheckboxItem` (`menuitemcheckbox`, stays open when toggled, `closeOnSelect`) and submenus `Menu.Sub`, `SubTrigger`, `SubContent` (open with →/Enter/Space and close with ←/Esc, open on hover and keep diagonal moves with a safe triangle, the opposite side when there's no room, a sheet with a 'Back' row on phones). `closeOnSelect` on `Menu.RadioItem`.
- **DataTable `keyboardNavigation="cell"`:** WAI-ARIA data grid. The table is one Tab stop; arrows, Home/End, Ctrl+Home/End and PageUp/PageDown move between cells; Enter/Space on a header sorts; Space, Shift+Space and Shift+↑/↓ select; a cell with a single widget goes straight to it, and with several you enter with Enter/F2 and leave with Esc. Moving between cells doesn't re-render rows. The default `"row"` is unchanged.

- **Overlay placement:** `side` (top, bottom, start, end, left, right), `align="center"`, `sideOffset`, `alignOffset` and `arrow` for Popover, Menu, HoverCard and Tooltip. Flips when there's no room and is pushed back into the viewport, grows from the arrow tip, `data-align` and `--available-height`.
- **Tabs:** vertical (`orientation`), manual activation (`activation="manual"`), scroll buttons (`List scrollButtons`), link tabs (`List links` + `Tab href`/`renderLink`, `<nav>` + `aria-current="page"`).
- **Select:** option `group`, `description` and `icon`, `fitContent`, `matchTriggerWidth` (`--anchor-width`).
- **CommandPalette:** `trigger`, subpages (`children`, back with Backspace or Esc), a `filter` scoring function, controlled `search`, `loading`, async `onSearch` (cancellation and delay).
- **DataTable:** server-side sorting (`manualSort`), column visibility (`columnVisibility` + `DataTable.ColumnsMenu`), column resizing (pointer, keyboard, RTL, sticky columns, `columnSizes`, `onColumnSizeChange` once at the end).
- **Form validation:** Field `validate` and `name`, `Form validationErrors` (server errors, focus on the first field, cleared when the value is edited), `FormValidationContext`, a `useActionState` example in the README.
- **Button and IconButton `href`** (an `<a>` that looks the same, handles disabled and loading), Tooltip `delay` and ReactNode `content`, Nav.Search `shortcut={false}`, PageHeader, EmptyState and Alert `level`, Progress and Skeleton `size`, Badge `max`, `Stat.Delta tone="warning"`, `addDays`, `addMonths` and `todayISO`, SplitView `sheet="never"`, AppShell `embedded` and `--shell-height`, SearchInput default name "검색" (Search), Calendar default name.
- **Landing CSS:** `.container`, `.section` (inline-size container), `.eyebrow`, `.hero`, `.feature-grid`, `.feature` and `.icon-tile`, `.bento` (`.bento-cell-top`), `.cta-band`, `.logo-cloud`, `.media`, static `.table`, `.bg-grid`, `.bg-dots` and `.bg-glow`, `.reveal`.
- **Tokens and utilities:** `--color-fill`, `fill-strong`, `accent-fill`, `line-overlay`, `--text-md` (16/24), `--text-hero|headline|lead`, `--container-*`; `text-hero|headline|lead`, `text-balance|pretty`, `max-w-6xl|7xl`, `aspect-*`, `xl:`, `list-disc|decimal`, logical spacing `ms-*`, `me-*`, `ps-*`, `pe-*`. Toaster position `--toaster-inset-inline-start|end` and `--toaster-offset`.

### Visual polish
- Lightened the light page background (#E3E8ED → #ECEFF4) and raised dark surfaces one step (card vs. background 1.02 → 1.07:1), dark borders 11%, dark backdrop 72%. Radius steps 4, 6, 8, 12; panel gap 8px.
- Gray fills became translucent fills: secondary and disabled buttons, neutral badges, Kbd, avatars, and the current page, which used to vanish against the page background.
- Read-only and disabled fields are distinguishable, field labels use the body text color, on touch screens inputs are 16px (prevents iOS zoom) and tap targets 40px.
- Keyboard highlights in the palette and Combobox are a soft fill, and only after the first key. CodeBlock default colors are calmer (keywords red → accent color, 4.5:1 or more in both themes). Toned down the dark `.cta-band-accent`.

### Fixed
- **DataTable cell navigation:** conflicts with a Menu or Select inside a cell (Esc didn't close the menu), the table frame becoming a Tab stop in Firefox, checkbox shape and row dividers.
- **Toaster:** a leaking swipe listener, pausing after unmount, time passing in hidden tabs (`visibilitychange`).
- **Tooltip:** couldn't hover over the bubble inside a modal Dialog (WCAG 1.4.13), a controlled `open` didn't show again after hiding.
- **Inputs:** read-only SearchInput and NumberInput values could change, Nav.Search and SearchInput ignored `defaultPrevented`.
- **Accessibility:** Select and Listbox option names were narrower than the visible text, Stepper button names (WCAG 2.5.3), dark palette keycap contrast.
- **Motion:** on page load, AnimatedNumber digits, Stepper checks, TagInput and Combobox chips all bounced in (now only newly added ones), the palette highlight didn't slide, the circular Progress and Meter rings were always full in Firefox (numeric calc), selecting and copying a CodeBlock in Firefox dropped line breaks.
- **Other:** an `id` given to a Menu submenu broke the wiring, an `onClick` given to a Listbox blocked selection, squashed OTP boxes, Card.Header overlap, the × on disabled chips, calendar heading spacing, FormSection stacking by the section's width, a `--savebar-space` collision, a gap above sticky group headers, Toolbar click stop (WebKit), SplitView in narrow frames.
- **Panel placement:** measuring a closed panel lost the inline width its owner set, so placements aligned to the right edge (RTL start, LTR end) were off by the difference.
- **DataTable:** the fallback timer that removes collapsing rows doesn't remove rows whose animation is paused.

### Site and tests
- Explorer site (`npm run site`): a landing home (TopNav, hero, a working mini app, bento, code, CTA, Footer) and pages for every component. Added pages for the 16 new components and updated existing pages to the new APIs.
- `scripts/ci-visual.sh`: captures every page of the site and playground in CI on desktop and phone, light and dark, and downloads them (including open overlays and animation frames).

### CI
- `scripts/ci-e2e.sh --full <spec>`: runs only new or changed specs in full on WebKit and Firefox too. The jobs all fit on the runners at once, so a full run went from a little over 25 minutes to 12. apt installs are faster without dpkg fsync and docs.

## 0.3.0

### Breaking changes
- **Toast:** the default tone of `toast(message)` without a tone changed from `success` to `neutral` (no icon). If you meant success, pass `{ tone: "success" }` explicitly. `toast.promise` is unchanged, and `handle.update` without a tone still keeps the existing tone.
- **Drawer:** `Drawer.Close` and the close button in the header now make the same close request as Esc, so with `dismissible={false}` (during work, for example) they refuse with a bounce instead of closing (previously they ignored it and closed). A controlling parent that doesn't close is respected too.

### Forced colors (Windows High Contrast)
- Fixed edges, states and focus that were drawn only with background fills and shadows disappearing in forced colors mode. All rules live only inside `@media (forced-colors: active)`, so the normal look and sizes are unchanged.
- Edges: Popover, Menu, Select, Combobox, HoverCard, Dialog, Drawer, CommandPalette, Tooltip, Toast, Alert and SaveBar get a system text color border, Button and IconButton a button border, disabled things GrayText.
- States: checkboxes, radios and switches, sliders, progress bars, tab underline and segments, the current pagination page, the current AppShell nav item, selected DataTable rows, the selected day and range in the calendar, and menu, list and command palette highlights use Highlight/HighlightText.
- Focus: the keyboard ring is a Highlight outline (including menu and list highlights, tag chips, nav search, the SplitView handle). Controls that normally lay down a transparent outline turn it on only when focused, so it doesn't become an always-visible border.
- Separators, skeletons, badge dots, keycaps, breadcrumb chevrons and spinners use system colors too, and the hidden text and caret of the OTP input don't show through the boxes.

### New props and APIs
- **Dialog and Drawer `trigger`** (an element or a render function, the same shape as Popover and Menu): open without state. The trigger gets `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls`, and focus returns to it on close. ConfirmDialog accepts it too.
- **`Dialog.Close`** (`DialogClose`): the wrapped button sends the same close request as Esc (skipped if the child's onClick calls preventDefault).
- **warning tone:** `Dialog.Icon tone="warning"`, `ConfirmDialog tone="warning"` (the confirm button is primary), Toast `warning` (read politely) and `neutral`.
- **Select, Combobox, DatePicker and DateRangePicker `open`, `defaultOpen`, `onOpenChange`** (same meaning as Popover and Menu): click, key, input, Esc, outside click, blur and close-after-selection each report once, and if the parent refuses, it stays closed. While disabled or readOnly, it isn't shown even when `open`.
- **IconButton** `size="md"` (40px, the same height as an md Button) and `loading` (same spinner and aria-busy as Button, keeps focus, ignores presses).

### Fixed
- A hover background no longer appears on disabled or loading IconButtons.

## 0.2.0

### New components
- **Alert** (+`Title`, `Description`, `Actions`): neutral, info, success, warning and danger tones with an icon per tone (hide with `icon={null}`), an action slot, an `onDismiss` close button (default "닫기", Close). By default it's a block with no alert role; status/alert only with `live`.
- **Card** (+`Header`, `Title`, `Description`, `Body`, `Footer`): outline and elevated, padding none–lg, `interactive` + `.card-link` makes the whole card clickable.
- **Separator** (horizontal and vertical, decorative by default / separator role with `decorative={false}`), **Kbd** (`keys="Mod+K"` is ⌘ on Mac and Ctrl elsewhere, no hydration mismatch), CSS **`.link`**.
- **OtpInput**: draws a single native input as boxes, so paste, SMS autofill (`one-time-code`), IME and form submission work as is. Digits or alphanumeric, normalizes full-width digits and hyphens, `mask`, Field integration, and `cleanOtp`, which can also be called on the server.
- **RelativeTime**: "just now", "3 minutes ago", "yesterday" in `<time datetime>`, the full date in the title, switches to a date past `threshold`. Instances share one timer, and server and hydration renders are determined by props alone (`now` or the UTC date), so there's no mismatch. `formatRelative` and `formatAbsolute`.

### New props and APIs
- Toaster `hotkey` (default Alt+T / ⌥T, off with `false`): jumps to the button of the most recent toast and pauses time meanwhile.
- AppShell `shortcut` (turn off ⌘\ / Ctrl+\), SplitView `shortcuts` (turn off J/K) and `onSizeCommit` (once when resizing ends).
- TagInput `statusLabel`; DatePicker and DateRangePicker pass through `prevLabel` and `nextLabel`.
- `useMergedRefs` (a merged ref that doesn't detach and reattach on every render), `useFormReset` (internal), a fallback for `returnFocus`.
- `data-motion-exempt` attribute: excludes an app element from the global reduced motion rules.
- z-index tokens `--z-sticky` and `--z-sticky-over`.

### Fixed
- **Form reset:** after a native form reset, FileUpload, CheckboxGroup, RadioGroup, Textarea, Select, NumberInput, SearchInput and Slider go back to their initial values (controlled components report through onValueChange/onFilesChange).
- **readOnly:** Combobox, TagInput, DatePicker and DateRangePicker values don't change when `readOnly` (opening the list, Backspace, chip ×, paste, Alt+↓).
- **IME:** in Safari, the Enter that commits a Korean IME composition (keyCode 229) no longer selects a Combobox or TagInput option. SearchInput doesn't clear on Escape during composition.
- **Refused controlled values:** in NumberInput, DatePicker and DateRangePicker, values the parent doesn't accept revert in the input too and aren't submitted.
- **Field:** on submit, focus goes to the control that is actually invalid (the end date of a range picker). Errors are announced as alerts only on blur and submit, and wording changes of the same kind while typing aren't announced again. Combobox and FileUpload changes also fire the form `input` event, so Field errors clear and SaveBar hears them.
- **NumberInput and Slider:** stepping and snapping respect the decimal places of step, min and the current value (2.5 → 3.5, min 0.5, step 1), the last tick of 0..0.7 step 0.1, the app's pointer handlers are called, and the min/max of two thumbs extend up to each other's value (APG).
- **Dialog:** `<form method="dialog">` submission goes through the close request and respects `dismissible={false}`, preventDefault and a parent that doesn't close. After a native close that can't be prevented, it reopens if `open` is still true, so scroll lock and the modal stack don't get out of sync.
- **ConfirmDialog:** a slow onConfirm from a previous opening no longer acts on a new one. The phrase-mismatch message is read out (role="alert"), and after success the done button conveys the new title.
- **Menu, ContextMenu, Popover:** an aria-label you set isn't overwritten by the trigger name, Menu.Label names its RadioGroup, focus moved to another input after selecting isn't stolen back, a Popover without a title is named by its trigger.
- **HoverCard:** focus from a click doesn't hold the card open. **Drawer.Body:** content that overflows later can also be scrolled with the keyboard.
- **Tooltip:** showing is canceled if the anchor disappears during the delay, moving the pointer over the bubble doesn't close it (WCAG 1.4.13), merges with the child's className, style and handlers.
- **Toast:** calling `update()` on a toast that's gone moves the handle to a new toast (including `toast.promise`). Messages are read through always-present polite and assertive live regions.
- **CommandPalette:** ⌘K/Ctrl+K works by the typed character (Colemak and others), no option id collisions.
- **DataTable:** when the focused row is removed, focus and the current row move to the next row. SelectionBar returns focus to the table when it closes. Handling of removed rows in large data is linear and batched, rows outside the visible range skip sliding, over 500 rows there's no motion, and inline columns don't re-sort on every render. The empty state has role="status", the scroll area is a Tab stop only when it actually overflows, an open selection bar doesn't cover the last row, and uncontrolled selection drops the ids of rows removed from rows.
- **Tabs:** when the selected tab disappears, selection goes to the first enabled tab (controlled ones get onValueChange), the tab stop is kept, element badges don't animate on every render, removed tabs are unobserved for size.
- **AppShell and PageHeader:** a JSX title re-rendered the whole shell every time; when focus lands on an element hidden under the sticky header (the top bar on phones) the page scrolls by that much (focus inside the header is left alone, WCAG 2.4.11); printing isn't cut to one screen; ⌘\ doesn't work in inputs or on phones; the rail search field expands when entered with the keyboard.
- **SplitView:** the handle's grab area is 24px (WCAG 2.5.8), a focus outline on the detail pane, the discard confirmation is a named group.
- **Progress** with max ≤ 0, Ctrl/⌘ click on the current **Pagination** page, and AppShell, SplitView and `reducedMotion()` no longer crash in environments without matchMedia.
- **Merged refs:** they dropped React 19 ref cleanup functions and passed null to user refs on every render (all components now use `useMergedRefs`). `useControllable` keeps the last value when switching from controlled to uncontrolled, and `returnFocus` doesn't send focus to a detached target.

### Accessibility and styles
- Keyboard highlights get the same inset accent ring as Menu: Select, Combobox, TagInput suggestions, CommandPalette (WCAG 2.4.7, 1.4.11). An inset ring on a focused selected date.
- Darkened the light `--color-border-control` (contrast with the background 2.55 → 3.13:1, WCAG 1.4.11).
- Popover, Menu, Tooltip and HoverCard fade briefly under the OS reduced motion setting too (same as `data-motion="reduce"`). `data-motion="reduce"` transitions of Dialog, Drawer, Selection and SplitView set to 0s.
- Korean line breaking uses `overflow-wrap: break-word` (narrow flex and grid items don't fold to one character wide). `max-sm:` beats `max-md:` below 640px.
- Avatar initials in the body text color (on small avatars, hint color on surface-3 was 4.48:1 → passes WCAG 1.4.3).
- role="alert" for checkbox and radio errors, aria-atomic for the SaveBar count, floating SaveBar and Toaster hidden when printing.

### Publishing and CI
- `default` condition, `main`, `module`, `types` and a `./package.json` export in the package: it can be loaded from `require()`, Jest and older resolvers. Peers are `react`/`react-dom` `^19.0.0`.
- CI no longer cancels master pushes midway and catches mismatched generated files. Publishing happens only for tags on master, and prereleases go to the `next` tag.
- README: supported browsers (Chrome/Edge 123, Safari 17.5, Firefox 129), reduced motion exemptions, updated CI description and known limitations.

## 0.1.1

- Published to the public npm registry as `@yakihyuk0728/stratum-ui` (npm rejected `stratum-ui` as too similar to the existing `stratumui`). The license is Apache-2.0 (`LICENSE`). GitHub Packages (private) only got versions up to this one, as `@yakisoba0728/stratum-ui`; from the next version on, releases go to npm only.

## 0.1.0

The first batch. Published only to GitHub Packages (private) as `@yakisoba0728/stratum-ui`.

### Contents
- **CSS:** tokens (`tokens.css`), utility classes (`utilities.css`), the full bundle (`stratum.css`: tokens + minimal reset + base + components + utilities in layers), component classes. Colors are `light-dark()` and `color-mix()` expressions, so derived colors follow a single `--color-accent`, and the theme can be pinned with `<html data-theme>`.
- **Tailwind dependency removed, own utility classes:** Stratum itself provides classes like `flex`, `gap-2`, `p-4`, `text-text-hint`, `bg-surface-2`, `rounded-md` and `md:grid-cols-2`, without Tailwind. Spacing is on a 4px grid, color classes use token names, responsive prefixes (`sm: md: lg: max-sm: max-md:`) exist only for layout utilities, and there are no arbitrary values or state variants. Utilities beat component classes, and app CSS outside the layers beats both. `tailwind.css` and `theme.css` are gone.
- **Playground:** Getting started (installation, CSS and React examples, copy buttons), Theme (preview real components with accent color presets or a custom value, light and dark per area, token swatches) and Utilities (search all classes, responsive prefixes) pages.
- **React 19 components:** `"use client"` only on modules that use React (pure functions can be called on the server), named exports for subparts too, no server render or hydration mismatch, accessibility (roles, keyboard, focus), respects `prefers-reduced-motion`, default copy in Korean (changeable via props).

### Components
- **Button:** `Button`, `IconButton` — primary, secondary, transparent, danger; md, sm; keeps focus while loading.
- **Dialog:** `Dialog` (+`Title`, `Description`, `Body`, `Actions`, `Icon`), `ConfirmDialog` — native `<dialog>`, confirm by typing a phrase, async work state, bottom sheet on phones.
- **Menu:** `Menu` (+`Item`, `Label`, `Separator`, `RadioGroup`, `RadioItem`) — popover-based, sliding highlight, Korean initial-consonant typeahead.
- **Popover:** `Popover` — non-modal panel, bottom sheet on phones.
- **Tooltip:** `Tooltip` — delay, warm-up, sliding, shown immediately on keyboard focus.
- **Toast:** `toast()`, `toast.promise()`, `Toaster` — per-card timers, hover to expand and pause, shown above modals.
- **Tabs:** `Tabs` (+`List`, `Tab`, `Panels`, `Panel`), `SegmentedControl` — decelerating underline, direction-aware transitions, height follows the panel.
- **Selection:** `Checkbox`, `CheckboxGroup`, `Radio`, `RadioGroup`, `Switch` — native inputs, tri-state "select all".
- **Table:** `DataTable`, `SelectionBar`, `Badge` — sorting (FLIP), range selection, sticky columns, loading and empty states.
- **Form:** `Field`, `Input`, `Textarea`, `SearchInput`, `PasswordInput`, `NumberInput`, `Select`, `Fieldset`, `FormSection`, `SaveBar`, `useFormDirty` — native constraint validation, save bar.
- **Shell:** `AppShell`, `Nav` (+subparts), `PageHeader`, `Breadcrumb`, `PageTransition` — collapsible rail, phone drawer, router-agnostic.
- **SplitView:** `SplitView` (+`List`, `Pane`, `PaneHeader`, `PaneBody`, `PaneFooter`, `Status`), `useSplitViewNavigation` — resizing, unsaved-changes confirmation, full-screen sheet on phones.
- **Combobox:** `Combobox` — single selection filtered as you type, matching Korean initial consonants and in-progress IME composition, async loading and empty results, free-form input.
- **CommandPalette:** `CommandPalette` — ⌘K/Ctrl+K modal, groups, shortcuts, recent items, search filter.
- **TagInput:** `TagInput` — add chips with Enter, comma or paste; keyboard navigation and removal; no duplicates; suggestion list.
- **DatePicker:** `Calendar`, `DatePicker`, `DateRangePicker`, `parseISODate`, `toISODate` — ARIA date grid, ranges, min/max, disabled dates, `Intl` localization, direct typing.
- **Drawer:** `Drawer` (+subparts) — modal sheet from any of four sides, sizes, drag a bottom sheet to close.
- **ContextMenu:** `ContextMenu` — right click, long press, Shift+F10, opens at the pointer.
- **HoverCard:** `HoverCard` — delayed preview card, opens on keyboard focus.
- **Accordion:** `Accordion`, `Disclosure` — single or multiple open, opening and closing continues from the current height.
- **Display:** `Avatar`, `AvatarGroup`, `Skeleton`, `Progress`, `Spinner`, `Pagination`, `EmptyState`.
- **Input:** `Slider` (single and range, built on native range), `FileUpload` (drop zone, validation, file list).

### Publishing and quality
- Each source module is emitted as its own file (`preserveModules`), so together with `sideEffects` it tree-shakes. Importing only `Button` is about 0.5 kB (min).
- Every component renders without errors under server rendering (`react-dom/server`).
- The published tarball is unpacked into an empty project to check Node import and `moduleResolution: nodenext` type checking (`npm run check:pack`).
- CI (GitHub Actions): type checking, unit tests, build, package check, size check, browser tests on Chromium, WebKit and Firefox.
- Closing animations of Dialog, Popover and Menu are visible in WebKit and Firefox too (fallback implementation).
- Fixed-position (`position: fixed`) children don't move while `PageTransition` is entering.
- `Field`: fixed keystrokes disappearing in an input showing an error, and the hint rising in on first render.
- `stratum.css` is published flattened into one file so `@import ... layer()` doesn't break in Next.js (webpack).
- Removed first-render mismatches between server and client in Toaster, Calendar, DataTable, SplitView and Tabs.
- Under reduced motion, progress indicators (Spinner, circular Progress, buttons, toasts, save bar, Combobox spinner) keep spinning slowly.
