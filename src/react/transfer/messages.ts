// Built-in text, Korean and English: the `transfer` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const transferMessages: MessageSection<"transfer"> = {
  name: "transfer",
  ko: {
    source: "선택 가능",
    target: "선택됨",
    toTarget: "선택한 항목 추가",
    toSource: "선택한 항목 빼기",
    search: (l) => `${l} 검색`,
    selectAll: (l) => `${l} 모두 선택`,
    count: (s, n) => (s ? `${n}개 중 ${s}개 선택` : `${n}개`),
    empty: "항목이 없습니다",
    noMatch: "찾는 항목이 없습니다",
    moved: (n, l) => `${n}개를 ${l}(으)로 옮김`,
  },
  en: {
    source: "Available",
    target: "Selected",
    toTarget: "Add selected",
    toSource: "Remove selected",
    search: (l) => `Search ${l}`,
    selectAll: (l) => `Select all in ${l}`,
    count: (s, n) => (s ? `${s} of ${n} selected` : `${n} ${plural(n, "item", "items")}`),
    empty: "No items",
    noMatch: "No matches",
    moved: (n, l) => `${n} ${plural(n, "item", "items")} moved to ${l}`,
  },
};
