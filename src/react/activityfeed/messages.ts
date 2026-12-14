// Built-in text, Korean and English: the `activityFeed` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const activityFeedMessages: MessageSection<"activityFeed"> = {
  name: "activityFeed",
  ko: {
    label: "활동", today: "오늘", yesterday: "어제", showNew: (n) => `새 이벤트 ${n}개`, newEvents: (n) => `새 이벤트 ${n}개`,
    loading: "이전 활동 불러오는 중", empty: "아직 활동이 없습니다",
  },
  en: {
    label: "Activity", today: "Today", yesterday: "Yesterday", showNew: (n) => `${n} new ${plural(n, "event", "events")}`,
    newEvents: (n) => `${n} new ${plural(n, "event", "events")}`, loading: "Loading earlier activity", empty: "No activity yet",
  },
};
