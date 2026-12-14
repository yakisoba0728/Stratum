// Built-in text, Korean and English: the `combobox` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const comboboxMessages: MessageSection<"combobox"> = {
  name: "combobox",
  ko: {
    loading: "불러오는 중…",
    empty: "결과가 없습니다",
    status: (n) => (n ? `결과 ${n}개` : "결과 없음"),
    open: "목록 열기",
    remove: (l) => `${l} 선택 해제`,
    added: (l) => `${l} 선택함`,
    removed: (l) => `${l} 선택 해제함`,
    list: "선택한 항목",
    required: "하나 이상 선택하세요.",
  },
  en: {
    loading: "Loading…",
    empty: "No results",
    status: (n) => (n ? `${n} ${plural(n, "result", "results")}` : "No results"),
    open: "Show options",
    remove: (l) => `Remove ${l}`,
    added: (l) => `${l} selected`,
    removed: (l) => `${l} removed`,
    list: "Selected items",
    required: "Select at least one.",
  },
};
