// Built-in text, Korean and English: the `slider` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const sliderMessages: MessageSection<"slider"> = {
  name: "slider",
  ko: { min: "최솟값", max: "최댓값" },
  en: { min: "Minimum", max: "Maximum" },
};
