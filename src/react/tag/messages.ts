// Built-in text, Korean and English: the `tag` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const tagMessages: MessageSection<"tag"> = {
  name: "tag",
  ko: {
    group: "태그",
    empty: "태그 없음",
    remove: (t) => `${t} 삭제`,
    removeUnnamed: "삭제",
    removed: (t) => `${t} 삭제함`,
  },
  en: {
    group: "Tags",
    empty: "No tags",
    remove: (t) => `Remove ${t}`,
    removeUnnamed: "Remove",
    removed: (t) => `${t} removed`,
  },
};
