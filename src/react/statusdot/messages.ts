// Built-in text, Korean and English: the `statusDot` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const statusDotMessages: MessageSection<"statusDot"> = {
  name: "statusDot",
  ko: {
    operational: "정상", degraded: "성능 저하", partialOutage: "부분 장애", outage: "장애", maintenance: "점검 중", unknown: "알 수 없음",
    success: "정상", warning: "주의", danger: "오류", info: "알림", neutral: "비활성",
  },
  en: {
    operational: "Operational", degraded: "Degraded", partialOutage: "Partial outage", outage: "Outage", maintenance: "Maintenance", unknown: "Unknown",
    success: "OK", warning: "Warning", danger: "Error", info: "Notice", neutral: "Inactive",
  },
};
