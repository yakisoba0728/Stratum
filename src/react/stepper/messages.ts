// Built-in text, Korean and English: the `stepper` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const stepperMessages: MessageSection<"stepper"> = {
  name: "stepper",
  ko: { label: "진행 단계", complete: "완료", error: "오류", summary: (n, total) => `단계 ${n}/${total}` },
  en: { label: "Steps", complete: "completed", error: "error", summary: (n, total) => `Step ${n} of ${total}` },
};
