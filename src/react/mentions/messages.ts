// Built-in text, Korean and English: the `mentions` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const mentionsMessages: MessageSection<"mentions"> = {
  name: "mentions",
  ko: {
    list: "제안", loading: "찾는 중…", empty: "맞는 항목이 없습니다", status: (n) => (n ? `제안 ${n}개` : "제안 없음"),
    hint: (p) => `${p} 다음에 이름을 쓰면 제안이 열립니다. 위아래 화살표로 고르고 Enter나 Tab으로 넣습니다.`,
  },
  en: {
    list: "Suggestions", loading: "Searching…", empty: "No matches", status: (n) => (n ? `${n} ${plural(n, "suggestion", "suggestions")}` : "No suggestions"),
    hint: (p) => `Type ${p} for suggestions. Use the arrow keys to choose, Enter or Tab to insert.`,
  },
};
