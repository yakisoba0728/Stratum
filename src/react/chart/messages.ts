// Built-in text, Korean and English: the `chart` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const chartMessages: MessageSection<"chart"> = {
  name: "chart",
  ko: {
    roledescription: "차트",
    legend: "범례",
    showTable: "표로 보기",
    hideTable: "표 숨기기",
    empty: "데이터가 없습니다",
    loading: "불러오는 중",
    hint: "화살표 키로 값을 하나씩 들어 봅니다.",
    rangeHint: "Shift와 화살표로 구간을 고르고 Enter로 확대합니다.",
    noValue: "값 없음",
    x: "항목",
    series: "계열",
    value: "값",
    share: "비율",
    summary: ({ series, from, to, count, thresholds }) =>
      `${series.join(", ")}. ${from}부터 ${to}까지 값 ${count}개.${thresholds.length ? ` 기준선: ${thresholds.join(", ")}.` : ""}`,
    rangeSelected: (from, to) => `${from}부터 ${to}까지 골랐습니다.`,
    sparkline: ({ min, max, last }) => `최저 ${min}, 최고 ${max}, 마지막 ${last}`,
    heatmapHint: "화살표 키로 칸을 옮깁니다. Home·End는 행의 처음과 끝, Ctrl+Home·End는 표의 처음과 끝입니다.",
    total: "합계",
  },
  en: {
    roledescription: "chart",
    legend: "Legend",
    showTable: "Show as table",
    hideTable: "Hide table",
    empty: "No data",
    loading: "Loading",
    hint: "Use the arrow keys to step through the values.",
    rangeHint: "Shift and the arrow keys mark a range; Enter zooms to it.",
    noValue: "No value",
    x: "Item",
    series: "Series",
    value: "Value",
    share: "Share",
    summary: ({ series, from, to, count, thresholds }) =>
      `${series.join(", ")}. ${count} ${plural(count, "value", "values")} from ${from} to ${to}.${thresholds.length ? ` Reference lines: ${thresholds.join(", ")}.` : ""}`,
    rangeSelected: (from, to) => `Selected ${from} to ${to}.`,
    sparkline: ({ min, max, last }) => `Low ${min}, high ${max}, last ${last}`,
    heatmapHint: "Arrow keys move between cells. Home and End go to the start and end of a row; Ctrl+Home and Ctrl+End to the first and last cell.",
    total: "Total",
  },
};
