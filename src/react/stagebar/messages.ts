// Built-in text, Korean and English: the `stageBar` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const stageBarMessages: MessageSection<"stageBar"> = {
  name: "stageBar",
  ko: {
    roledescription: "단계 막대",
    hint: "화살표 키로 단계를 옮깁니다. 위아래 화살표는 다른 실행의 같은 단계로 갑니다.",
    run: "실행",
    stage: "단계",
    start: "시작",
    duration: "걸린 시간",
    total: "합계",
    share: "비율",
    p95: "p95",
    overP95: (by) => `p95 초과 ${by}`,
    ofP95: (percent) => `p95의 ${percent}`,
    empty: "실행 기록이 없습니다",
  },
  en: {
    roledescription: "stage bar",
    hint: "Arrow keys move between stages; up and down go to the same stage in another run.",
    run: "Run",
    stage: "Stage",
    start: "Start",
    duration: "Duration",
    total: "Total",
    share: "Share",
    p95: "p95",
    overP95: (by) => `over p95 by ${by}`,
    ofP95: (percent) => `${percent} of p95`,
    empty: "No runs yet",
  },
};
