// Built-in text, Korean and English: the `tagInput` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const tagInputMessages: MessageSection<"tagInput"> = {
  name: "tagInput",
  ko: {
    list: "입력한 항목",
    required: "하나 이상 입력하세요.",
    remove: (t) => `${t} 삭제`,
    added: (t) => `${t.join(", ")} 추가함`,
    removed: (t) => `${t} 삭제함`,
    duplicate: (t) => `${t}은(는) 이미 있습니다`,
    status: (n) => (n ? `제안 ${n}개` : ""),
    max: (n) => `최대 ${n}개까지 입력할 수 있습니다.`,
  },
  en: {
    list: "Entered items",
    required: "Enter at least one.",
    remove: (t) => `Remove ${t}`,
    added: (t) => `${t.join(", ")} added`,
    removed: (t) => `${t} removed`,
    duplicate: (t) => `${t} is already added`,
    status: (n) => (n ? `${n} ${plural(n, "suggestion", "suggestions")}` : ""),
    max: (n) => `You can add up to ${n}.`,
  },
};
