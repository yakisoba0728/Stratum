// Built-in text, Korean and English: the `bottomNav` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const bottomNavMessages: MessageSection<"bottomNav"> = {
  name: "bottomNav",
  ko: { label: "하단 메뉴", badge: (n) => `새 항목 ${n}개` },
  en: { label: "Main", badge: (n) => `${n} new` },
};
