// Built-in text, Korean and English: the `codeBlock`, `copyButton` sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const codeBlockMessages: MessageSection<"codeBlock"> = {
  name: "codeBlock",
  ko: { copy: "코드 복사", name: "코드" },
  en: { copy: "Copy code", name: "Code" },
};

export const copyButtonMessages: MessageSection<"copyButton"> = {
  name: "copyButton",
  ko: { label: "복사", copied: "복사했습니다", failed: "복사하지 못했습니다. 직접 선택해 복사하세요" },
  en: { label: "Copy", copied: "Copied", failed: "Couldn't copy. Select the text and copy it yourself" },
};
