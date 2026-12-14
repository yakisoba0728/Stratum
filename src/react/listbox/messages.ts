// Built-in text, Korean and English: the `listbox` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const listboxMessages: MessageSection<"listbox"> = {
  name: "listbox",
  ko: { empty: "항목이 없습니다" },
  en: { empty: "No items" },
};
