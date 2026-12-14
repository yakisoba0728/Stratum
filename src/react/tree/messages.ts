// Built-in text, Korean and English: the `tree` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const treeMessages: MessageSection<"tree"> = {
  name: "tree",
  ko: { empty: "항목이 없습니다", loading: "불러오는 중" },
  en: { empty: "No items", loading: "Loading" },
};
