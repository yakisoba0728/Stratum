// Built-in text, Korean and English: the `confirmDialog` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { frag } from "../locale/text.js";

export const confirmDialogMessages: MessageSection<"confirmDialog"> = {
  name: "confirmDialog",
  ko: {
    confirm: "확인",
    cancel: "취소",
    done: "완료",
    mismatch: "입력한 문구가 일치하지 않습니다.",
    error: "작업을 마치지 못했습니다. 다시 시도해 주세요.",
    requireText: (phrase) => frag("확인하려면 ", phrase, " 문구를 입력하세요"),
  },
  en: {
    confirm: "Confirm",
    cancel: "Cancel",
    done: "Done",
    mismatch: "The text doesn't match.",
    error: "Something went wrong. Try again.",
    requireText: (phrase) => frag("Type ", phrase, " to confirm"),
  },
};
