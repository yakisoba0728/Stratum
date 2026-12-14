// Built-in text, Korean and English: the `marquee` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const marqueeMessages: MessageSection<"marquee"> = {
  name: "marquee",
  ko: { pause: "움직임 멈춤", play: "움직임 재생" },
  en: { pause: "Pause motion", play: "Play motion" },
};
