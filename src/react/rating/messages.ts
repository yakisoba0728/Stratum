// Built-in text, Korean and English: the `rating` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const ratingMessages: MessageSection<"rating"> = {
  name: "rating",
  ko: { label: "평점", value: (v) => `${v}점`, readOnly: (v, n) => `${n}점 만점에 ${v}점` },
  en: { label: "Rating", value: (v) => `${v} ${plural(v, "star", "stars")}`, readOnly: (v, n) => `Rated ${v} out of ${n}` },
};
