// Built-in text, Korean and English: the `otpInput` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const otpInputMessages: MessageSection<"otpInput"> = {
  name: "otpInput",
  ko: { label: "인증 코드", incomplete: (missing, n) => `${n}자리를 모두 입력하세요. ${missing}자리가 남았습니다.` },
  en: {
    label: "Verification code",
    incomplete: (missing, n) => `Enter all ${n} characters. ${missing} ${plural(missing, "is", "are")} missing.`,
  },
};
