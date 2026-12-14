// Built-in text, Korean and English: the `avatarGroup` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const avatarGroupMessages: MessageSection<"avatarGroup"> = {
  name: "avatarGroup",
  ko: { more: (n) => `외 ${n}명` },
  en: { more: (n) => `${n} more` },
};
