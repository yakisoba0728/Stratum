// Built-in text, Korean and English: the `dataTable`, `columnsMenu`, `selectionBar`
// sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const dataTableMessages: MessageSection<"dataTable"> = {
  name: "dataTable",
  ko: {
    empty: "표시할 항목이 없습니다.",
    selectAll: "모두 선택",
    selectRow: (name) => `${name} 선택`,
    resize: (name) => `${name} 열 너비`,
  },
  en: {
    empty: "Nothing to show.",
    selectAll: "Select all",
    selectRow: (name) => `Select ${name}`,
    resize: (name) => `${name} column width`,
  },
};

export const columnsMenuMessages: MessageSection<"columnsMenu"> = {
  name: "columnsMenu",
  ko: { label: "열 표시" },
  en: { label: "Columns" },
};

export const selectionBarMessages: MessageSection<"selectionBar"> = {
  name: "selectionBar",
  ko: { label: "선택한 항목", unit: "개 선택됨", clear: "선택 해제" },
  en: { label: "Selected items", unit: " selected", clear: "Clear selection" },
};
