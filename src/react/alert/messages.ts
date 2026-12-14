// Built-in text, Korean and English: the `alert` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const alertMessages: MessageSection<"alert"> = {
  name: "alert",
  ko: { dismiss: "닫기" },
  en: { dismiss: "Dismiss" },
};
