// Built-in text, Korean and English: the `calendar`, `datePicker` sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const calendarMessages: MessageSection<"calendar"> = {
  name: "calendar",
  ko: { prev: "이전 달", next: "다음 달", single: "날짜 선택", range: "기간 선택" },
  en: { prev: "Previous month", next: "Next month", single: "Choose a date", range: "Choose a date range" },
};

export const datePickerMessages: MessageSection<"datePicker"> = {
  name: "datePicker",
  ko: {
    invalid: "YYYY-MM-DD 형식의 날짜를 입력하세요.",
    unavailable: "선택할 수 없는 날짜입니다.",
    open: "달력 열기",
    dialog: "날짜 선택",
    start: "시작 날짜",
    end: "끝 날짜",
    order: "끝 날짜가 시작 날짜보다 빠릅니다.",
    presets: "빠른 선택",
  },
  en: {
    invalid: "Enter a date as YYYY-MM-DD.",
    unavailable: "This date isn't available.",
    open: "Open calendar",
    dialog: "Choose a date",
    start: "Start date",
    end: "End date",
    order: "The end date is before the start date.",
    presets: "Presets",
  },
};
