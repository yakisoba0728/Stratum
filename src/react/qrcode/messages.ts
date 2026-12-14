// Built-in text, Korean and English: the `qrCode` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const qrCodeMessages: MessageSection<"qrCode"> = {
  name: "qrCode",
  ko: {
    label: "QR 코드",
    loading: "불러오는 중",
    expired: "만료된 코드입니다",
    refresh: "새로 고침",
    tooLong: "QR 코드에 담기에 너무 깁니다",
  },
  en: {
    label: "QR code",
    loading: "Loading",
    expired: "This code has expired",
    refresh: "Refresh",
    tooLong: "Too long for a QR code",
  },
};
