// Built-in text, Korean and English: the `virtualList` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const virtualListMessages: MessageSection<"virtualList"> = {
  name: "virtualList",
  ko: { loading: "더 불러오는 중" },
  en: { loading: "Loading more" },
};
