// Built-in text, Korean and English: the `cascader` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const cascaderMessages: MessageSection<"cascader"> = {
  name: "cascader",
  ko: { placeholder: "선택하세요", search: "검색", empty: "맞는 항목이 없습니다", status: (n) => (n ? `${n}개 찾음` : "맞는 항목 없음"), back: "뒤로", required: "항목을 선택하세요." },
  en: { placeholder: "Select…", search: "Search", empty: "No matches", status: (n) => (n ? `${n} ${plural(n, "match", "matches")}` : "No matches"), back: "Back", required: "Select an option." },
};
