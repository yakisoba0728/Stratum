// Built-in text, Korean and English: the `toaster` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const toasterMessages: MessageSection<"toaster"> = {
  name: "toaster",
  ko: { label: "알림", close: "닫기" },
  en: { label: "Notifications", close: "Close" },
};
