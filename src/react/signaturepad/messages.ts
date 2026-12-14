// Built-in text, Korean and English: the `signaturePad` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const signaturePadMessages: MessageSection<"signaturePad"> = {
  name: "signaturePad",
  ko: {
    label: "서명",
    placeholder: "여기에 서명하세요",
    undo: "실행 취소",
    clear: "지우기",
    empty: "서명 없음",
    signed: (n) => `서명함, 획 ${n}개`,
    hint: "마우스·손가락·펜으로 그립니다. Ctrl+Z는 마지막 획 취소, Delete는 모두 지우기입니다.",
    required: "필수",
  },
  en: {
    label: "Signature",
    placeholder: "Sign here",
    undo: "Undo",
    clear: "Clear",
    empty: "Not signed",
    signed: (n) => `Signed, ${n} ${plural(n, "stroke", "strokes")}`,
    hint: "Draw with a mouse, finger or pen. Ctrl+Z undoes the last stroke; Delete clears it all.",
    required: "Required",
  },
};
