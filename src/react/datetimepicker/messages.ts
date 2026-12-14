// Built-in text, Korean and English: the `dateTimePicker` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const dateTimePickerMessages: MessageSection<"dateTimePicker"> = {
  name: "dateTimePicker",
  ko: { date: "날짜", time: "시간", missingDate: "날짜도 입력하세요.", missingTime: "시간도 입력하세요." },
  en: { date: "Date", time: "Time", missingDate: "Enter a date too.", missingTime: "Enter a time too." },
};
