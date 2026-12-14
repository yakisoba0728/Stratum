// Built-in text, Korean and English: the `splitView` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const splitViewMessages: MessageSection<"splitView"> = {
  name: "splitView",
  ko: {
    close: "닫기",
    back: "목록으로",
    prev: "이전 항목",
    next: "다음 항목",
    resize: "상세 칸 너비",
    keepEditing: "계속 편집",
    discardClose: "버리고 닫기",
    discardSwitch: "버리고 이동",
    askClose: "저장하지 않은 변경 사항을 버리고 닫을까요?",
    askSwitch: "저장하지 않은 변경 사항을 버리고 다른 항목으로 옮길까요?",
  },
  en: {
    close: "Close",
    back: "Back to list",
    prev: "Previous item",
    next: "Next item",
    resize: "Detail pane width",
    keepEditing: "Keep editing",
    discardClose: "Discard and close",
    discardSwitch: "Discard and switch",
    askClose: "Discard unsaved changes and close?",
    askSwitch: "Discard unsaved changes and switch to another item?",
  },
};
