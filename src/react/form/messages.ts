// Built-in text, Korean and English: the `numberInput`, `passwordInput`, `saveBar`, `searchInput`, `select`, `textarea`
// sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { frag } from "../locale/text.js";

export const numberInputMessages: MessageSection<"numberInput"> = {
  name: "numberInput",
  ko: {
    decrement: "줄이기",
    increment: "늘리기",
    range: (min, max) =>
      min != null && max != null ? `${min}에서 ${max} 사이로 입력하세요.` : min != null ? `${min} 이상으로 입력하세요.` : max != null ? `${max} 이하로 입력하세요.` : "숫자를 입력하세요.",
  },
  en: {
    decrement: "Decrease",
    increment: "Increase",
    range: (min, max) =>
      min != null && max != null ? `Enter a number from ${min} to ${max}.` : min != null ? `Enter ${min} or more.` : max != null ? `Enter ${max} or less.` : "Enter a number.",
  },
};

export const passwordInputMessages: MessageSection<"passwordInput"> = {
  name: "passwordInput",
  ko: { reveal: "비밀번호 보기", capsLock: "Caps Lock이 켜져 있습니다." },
  en: { reveal: "Show password", capsLock: "Caps Lock is on." },
};

export const saveBarMessages: MessageSection<"saveBar"> = {
  name: "saveBar",
  ko: {
    dirty: (n) => frag("저장하지 않은 변경 ", n, "건"),
    guard: (n) => frag("변경 ", n, "건을 저장하지 않아 이동하지 않았습니다. 저장하거나 버리고 이동하세요."),
    saving: "저장하는 중…",
    saved: "저장했습니다",
    error: (n, e) => frag("저장하지 못했습니다", e instanceof Error && e.message ? ` (${e.message})` : "", ". 변경 ", n, "건은 그대로 있습니다."),
    save: "저장",
    retry: "다시 시도",
    revert: "되돌리기",
    discard: "버리고 이동",
    region: "저장",
  },
  en: {
    dirty: (n) => frag("Unsaved changes: ", n),
    guard: (n) => frag("You have unsaved changes (", n, "). Save them, or discard them and leave."),
    saving: "Saving…",
    saved: "Saved",
    error: (n, e) => frag("Couldn't save", e instanceof Error && e.message ? ` (${e.message})` : "", ". Your changes (", n, ") are still here."),
    save: "Save",
    retry: "Try again",
    revert: "Revert",
    discard: "Discard and leave",
    region: "Save",
  },
};

export const searchInputMessages: MessageSection<"searchInput"> = {
  name: "searchInput",
  ko: { label: "검색", placeholder: "검색", clear: "검색어 지우기" },
  en: { label: "Search", placeholder: "Search", clear: "Clear search" },
};

export const selectMessages: MessageSection<"select"> = {
  name: "select",
  ko: { placeholder: "선택하세요", required: "항목을 선택하세요." },
  en: { placeholder: "Select…", required: "Select an option." },
};

export const textareaMessages: MessageSection<"textarea"> = {
  name: "textarea",
  ko: { limit: (over, max) => `${max}자를 넘었습니다. ${over}자를 줄이세요.` },
  en: { limit: (over, max) => `Over the ${max}-character limit. Remove ${over}.` },
};
