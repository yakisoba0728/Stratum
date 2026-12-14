// Built-in text, Korean and English: the `appShell`, `breadcrumb`, `nav` sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const appShellMessages: MessageSection<"appShell"> = {
  name: "appShell",
  ko: { drawer: "메뉴", menu: "메뉴 열기" },
  en: { drawer: "Menu", menu: "Open menu" },
};

export const breadcrumbMessages: MessageSection<"breadcrumb"> = {
  name: "breadcrumb",
  ko: { label: "위치" },
  en: { label: "Breadcrumb" },
};

export const navMessages: MessageSection<"nav"> = {
  name: "nav",
  ko: {
    label: "주 메뉴",
    close: "메뉴 닫기",
    search: "메뉴 검색",
    searchPlaceholder: "검색 또는 이동",
    searchTooltip: "검색",
    collapse: "사이드바 접기",
    expand: "사이드바 펼치기",
  },
  en: {
    label: "Main",
    close: "Close menu",
    search: "Search menu",
    searchPlaceholder: "Search or jump to",
    searchTooltip: "Search",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
  },
};
