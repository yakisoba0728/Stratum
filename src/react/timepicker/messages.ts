// Built-in text, Korean and English: the `timePicker` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const timePickerMessages: MessageSection<"timePicker"> = {
  name: "timePicker",
  ko: { invalid: "9:30, 오후 2:15처럼 시간을 입력하세요.", unavailable: "선택할 수 없는 시간입니다.", open: "시간 목록 열기", dialog: "시간 선택" },
  en: { invalid: "Enter a time, like 9:30 or 2:15 PM.", unavailable: "This time isn't available.", open: "Show times", dialog: "Choose a time" },
};
