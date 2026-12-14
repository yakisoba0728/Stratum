// Built-in text, Korean and English: the `incidentBanner` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { frag } from "../locale/text.js";

export const incidentBannerMessages: MessageSection<"incidentBanner"> = {
  name: "incidentBanner",
  ko: {
    label: "장애 알림",
    status: { investigating: "조사 중", identified: "원인 확인", monitoring: "모니터링", resolved: "해결됨" },
    affected: (s) => `영향: ${s}`,
    started: (t) => frag(t, " 시작"),
    position: (i, n) => `${n}건 중 ${i}번째`,
    prev: "이전 알림",
    next: "다음 알림",
    expand: "자세히",
    collapse: "접기",
    dismiss: "이 알림 숨기기",
    announce: (t, st) => `새 장애 알림: ${t}, ${st}`,
  },
  en: {
    label: "Incident notices",
    status: { investigating: "Investigating", identified: "Identified", monitoring: "Monitoring", resolved: "Resolved" },
    affected: (s) => `Affects ${s}`,
    started: (t) => frag("Started ", t),
    position: (i, n) => `${i} of ${n}`,
    prev: "Previous notice",
    next: "Next notice",
    expand: "Details",
    collapse: "Less",
    dismiss: "Hide this notice",
    announce: (t, st) => `New incident: ${t}, ${st}`,
  },
};
