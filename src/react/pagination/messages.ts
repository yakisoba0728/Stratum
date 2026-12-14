// Built-in text, Korean and English: the `pagination` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const paginationMessages: MessageSection<"pagination"> = {
  name: "pagination",
  ko: { label: "페이지 이동", prev: "이전 페이지", next: "다음 페이지" },
  en: { label: "Pagination", prev: "Previous page", next: "Next page" },
};
