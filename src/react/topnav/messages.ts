// Built-in text, Korean and English: the `topNav` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const topNavMessages: MessageSection<"topNav"> = {
  name: "topNav",
  ko: { label: "주 메뉴", menu: "메뉴 열기", menuTitle: "메뉴" },
  en: { label: "Main", menu: "Open menu", menuTitle: "Menu" },
};
