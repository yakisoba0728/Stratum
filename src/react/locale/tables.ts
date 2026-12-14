// koMessages and enMessages: every section in one table per language, for an app that reads or extends them. Built
// by a pure call from the per-component sections, so only a bundle that imports them carries them (components import
// their own sections).
import type { Messages } from "./messages.js";
import { alertMessages } from "../alert/messages.js";
import { appShellMessages, breadcrumbMessages, navMessages } from "../shell/messages.js";
import { avatarGroupMessages } from "../avatar/messages.js";
import { calendarMessages, datePickerMessages } from "../datepicker/messages.js";
import { checkboxMessages } from "../selection/messages.js";
import { codeBlockMessages, copyButtonMessages } from "../clipboard/messages.js";
import { comboboxMessages } from "../combobox/messages.js";
import { commandPaletteMessages } from "../commandpalette/messages.js";
import { confirmDialogMessages } from "../dialog/messages.js";
import { contextMenuMessages } from "../contextmenu/messages.js";
import { dataTableMessages, columnsMenuMessages, selectionBarMessages } from "../table/messages.js";
import { drawerMessages } from "../drawer/messages.js";
import { fileUploadMessages } from "../fileupload/messages.js";
import { listboxMessages } from "../listbox/messages.js";
import { menuMessages } from "../menu/messages.js";
import { numberInputMessages, passwordInputMessages, saveBarMessages, searchInputMessages, selectMessages, textareaMessages } from "../form/messages.js";
import { otpInputMessages } from "../otpinput/messages.js";
import { paginationMessages } from "../pagination/messages.js";
import { popoverMessages } from "../popover/messages.js";
import { pricingTableMessages } from "../pricing/messages.js";
import { progressMessages } from "../progress/messages.js";
import { relativeTimeMessages } from "../relativetime/messages.js";
import { sliderMessages } from "../slider/messages.js";
import { splitViewMessages } from "../splitview/messages.js";
import { statMessages } from "../stat/messages.js";
import { stepperMessages } from "../stepper/messages.js";
import { tagMessages } from "../tag/messages.js";
import { tagInputMessages } from "../taginput/messages.js";
import { toasterMessages } from "../toast/messages.js";
import { toolbarMessages } from "../toolbar/messages.js";
import { topNavMessages } from "../topnav/messages.js";
import { treeMessages } from "../tree/messages.js";
import { cascaderMessages } from "../cascader/messages.js";
import { menubarMessages } from "../menubar/messages.js";
import { tableOfContentsMessages } from "../tableofcontents/messages.js";
import { bottomNavMessages } from "../bottomnav/messages.js";
import { sortableMessages } from "../sortable/messages.js";
import { transferMessages } from "../transfer/messages.js";
import { tourMessages } from "../tour/messages.js";
import { carouselMessages } from "../carousel/messages.js";
import { timelineMessages } from "../timeline/messages.js";
import { dataListMessages } from "../datalist/messages.js";
import { imageMessages, lightboxMessages } from "../image/messages.js";
import { ratingMessages } from "../rating/messages.js";
import { statusDotMessages } from "../statusdot/messages.js";
import { statusStripMessages } from "../statusstrip/messages.js";
import { incidentBannerMessages } from "../incidentbanner/messages.js";
import { marqueeMessages } from "../marquee/messages.js";
import { timePickerMessages } from "../timepicker/messages.js";
import { dateTimePickerMessages } from "../datetimepicker/messages.js";
import { timeRangePickerMessages } from "../timerangepicker/messages.js";
import { schedulerMessages } from "../scheduler/messages.js";
import { colorAreaMessages, colorSliderMessages, colorSwatchMessages, colorFieldMessages, colorPickerMessages } from "../color/messages.js";
import { chartMessages } from "../chart/messages.js";
import { ganttMessages } from "../gantt/messages.js";
import { stageBarMessages } from "../stagebar/messages.js";
import { qrCodeMessages } from "../qrcode/messages.js";
import { signaturePadMessages } from "../signaturepad/messages.js";
import { angleSliderMessages } from "../angleslider/messages.js";
import { splitButtonMessages } from "../splitbutton/messages.js";
import { splitterMessages } from "../splitter/messages.js";
import { editableMessages } from "../editable/messages.js";
import { virtualListMessages } from "../virtual/messages.js";
import { logViewerMessages } from "../logviewer/messages.js";
import { chatMessages } from "../chat/messages.js";
import { activityFeedMessages } from "../activityfeed/messages.js";
import { richTextEditorMessages } from "../richtexteditor/messages.js";
import { mentionsMessages } from "../mentions/messages.js";

const table = (lang: "ko" | "en"): Messages => ({
  alert: alertMessages[lang],
  appShell: appShellMessages[lang],
  avatarGroup: avatarGroupMessages[lang],
  breadcrumb: breadcrumbMessages[lang],
  calendar: calendarMessages[lang],
  checkbox: checkboxMessages[lang],
  codeBlock: codeBlockMessages[lang],
  combobox: comboboxMessages[lang],
  commandPalette: commandPaletteMessages[lang],
  confirmDialog: confirmDialogMessages[lang],
  contextMenu: contextMenuMessages[lang],
  copyButton: copyButtonMessages[lang],
  dataTable: dataTableMessages[lang],
  columnsMenu: columnsMenuMessages[lang],
  datePicker: datePickerMessages[lang],
  drawer: drawerMessages[lang],
  fileUpload: fileUploadMessages[lang],
  listbox: listboxMessages[lang],
  menu: menuMessages[lang],
  nav: navMessages[lang],
  numberInput: numberInputMessages[lang],
  otpInput: otpInputMessages[lang],
  pagination: paginationMessages[lang],
  passwordInput: passwordInputMessages[lang],
  popover: popoverMessages[lang],
  pricingTable: pricingTableMessages[lang],
  progress: progressMessages[lang],
  relativeTime: relativeTimeMessages[lang],
  saveBar: saveBarMessages[lang],
  searchInput: searchInputMessages[lang],
  select: selectMessages[lang],
  selectionBar: selectionBarMessages[lang],
  slider: sliderMessages[lang],
  splitView: splitViewMessages[lang],
  stat: statMessages[lang],
  stepper: stepperMessages[lang],
  tag: tagMessages[lang],
  tagInput: tagInputMessages[lang],
  textarea: textareaMessages[lang],
  toaster: toasterMessages[lang],
  toolbar: toolbarMessages[lang],
  topNav: topNavMessages[lang],
  tree: treeMessages[lang],
  cascader: cascaderMessages[lang],
  menubar: menubarMessages[lang],
  tableOfContents: tableOfContentsMessages[lang],
  bottomNav: bottomNavMessages[lang],
  sortable: sortableMessages[lang],
  transfer: transferMessages[lang],
  tour: tourMessages[lang],
  carousel: carouselMessages[lang],
  timeline: timelineMessages[lang],
  dataList: dataListMessages[lang],
  image: imageMessages[lang],
  lightbox: lightboxMessages[lang],
  rating: ratingMessages[lang],
  statusDot: statusDotMessages[lang],
  statusStrip: statusStripMessages[lang],
  incidentBanner: incidentBannerMessages[lang],
  marquee: marqueeMessages[lang],
  timePicker: timePickerMessages[lang],
  dateTimePicker: dateTimePickerMessages[lang],
  timeRangePicker: timeRangePickerMessages[lang],
  scheduler: schedulerMessages[lang],
  colorArea: colorAreaMessages[lang],
  colorSlider: colorSliderMessages[lang],
  colorSwatch: colorSwatchMessages[lang],
  colorField: colorFieldMessages[lang],
  colorPicker: colorPickerMessages[lang],
  chart: chartMessages[lang],
  gantt: ganttMessages[lang],
  stageBar: stageBarMessages[lang],
  qrCode: qrCodeMessages[lang],
  signaturePad: signaturePadMessages[lang],
  angleSlider: angleSliderMessages[lang],
  splitButton: splitButtonMessages[lang],
  splitter: splitterMessages[lang],
  editable: editableMessages[lang],
  virtualList: virtualListMessages[lang],
  logViewer: logViewerMessages[lang],
  chat: chatMessages[lang],
  activityFeed: activityFeedMessages[lang],
  richTextEditor: richTextEditorMessages[lang],
  mentions: mentionsMessages[lang],
});

/** Every component's built-in Korean text, one section per component. Importing it brings all of them into the bundle. */
export const ko: Messages = /* @__PURE__ */ table("ko");
/** Every component's built-in English text, one section per component. Importing it brings all of them into the bundle. */
export const en: Messages = /* @__PURE__ */ table("en");
