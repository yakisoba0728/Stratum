// Built-in text, Korean and English: the `editable` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const editableMessages: MessageSection<"editable"> = {
  name: "editable",
  ko: { hint: "눌러서 편집", placeholder: "비어 있음", submit: "저장", cancel: "취소", saving: "저장 중", failed: "저장하지 못했습니다. 이전 값으로 되돌렸습니다." },
  en: { hint: "Press to edit", placeholder: "Empty", submit: "Save", cancel: "Cancel", saving: "Saving", failed: "Couldn't save. The previous value is back." },
};
