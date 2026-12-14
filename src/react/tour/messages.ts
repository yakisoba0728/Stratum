// Built-in text, Korean and English: the `tour` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const tourMessages: MessageSection<"tour"> = {
  name: "tour",
  ko: { label: "둘러보기", prev: "이전", next: "다음", skip: "건너뛰기", done: "완료", close: "닫기", progress: (s, n) => `${n}단계 중 ${s}단계` },
  en: { label: "Tour", prev: "Back", next: "Next", skip: "Skip", done: "Done", close: "Close", progress: (s, n) => `Step ${s} of ${n}` },
};
