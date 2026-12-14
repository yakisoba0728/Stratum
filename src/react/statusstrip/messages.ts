// Built-in text, Korean and English: the `statusStrip` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const statusStripMessages: MessageSection<"statusStrip"> = {
  name: "statusStrip",
  ko: {
    label: "서비스 상태",
    summary: (s, n) =>
      s === "operational" ? "모든 시스템 정상"
      : `${n}개 서비스 ${{ degraded: "성능 저하", "partial-outage": "부분 장애", outage: "장애", maintenance: "점검 중", unknown: "상태 알 수 없음" }[s]}`,
    history: (name, n, p) => `${name}, 지난 ${n}${p === "hour" ? "시간" : "일"} 업타임`,
    cell: (when, up, k) => `${when}: ${up === null ? "데이터 없음" : `업타임 ${up}`}${k ? `, 사건 ${k}건` : ""}`,
    uptime: (p) => `업타임 ${p}`,
    ago: (n, p) => `${n}${p === "hour" ? "시간" : "일"} 전`,
    today: "오늘",
    now: "지금",
    expand: "서비스별 상태 보기",
    collapse: "서비스별 상태 접기",
  },
  en: {
    label: "Service status",
    summary: (s, n) =>
      s === "operational" ? "All systems operational"
      : `${n} ${plural(n, "service", "services")} ${{ degraded: "degraded", "partial-outage": "partially down", outage: "down", maintenance: "under maintenance", unknown: "unknown" }[s]}`,
    history: (name, n, p) => `${name}, uptime over the last ${n} ${p === "hour" ? plural(n, "hour", "hours") : plural(n, "day", "days")}`,
    cell: (when, up, k) => `${when}: ${up === null ? "no data" : `${up} uptime`}${k ? `, ${k} ${plural(k, "incident", "incidents")}` : ""}`,
    uptime: (p) => `${p} uptime`,
    ago: (n, p) => `${n} ${p === "hour" ? plural(n, "hour", "hours") : plural(n, "day", "days")} ago`,
    today: "Today",
    now: "Now",
    expand: "Show each service",
    collapse: "Hide each service",
  },
};
