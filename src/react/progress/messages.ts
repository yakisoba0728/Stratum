// Built-in text, Korean and English: the `progress` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const progressMessages: MessageSection<"progress"> = {
  name: "progress",
  ko: { label: "진행률", spinner: "불러오는 중" },
  en: { label: "Progress", spinner: "Loading" },
};
