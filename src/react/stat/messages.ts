// Built-in text, Korean and English: the `stat` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const statMessages: MessageSection<"stat"> = {
  name: "stat",
  ko: { up: "증가", down: "감소", flat: "변동 없음" },
  en: { up: "increase", down: "decrease", flat: "no change" },
};
