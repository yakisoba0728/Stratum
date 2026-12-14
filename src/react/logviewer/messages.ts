// Built-in text, Korean and English: the `logViewer` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const logViewerMessages: MessageSection<"logViewer"> = {
  name: "logViewer",
  ko: {
    label: "로그", tools: "로그 도구", search: "로그에서 찾기", searchPlaceholder: "찾기", prev: "이전 결과", next: "다음 결과",
    matchCase: "대소문자 구분", regex: "정규식", invalidRegex: "정규식 오류", noMatches: "결과 없음",
    matches: (c, n, capped) => `${c > 0 ? c : "–"} / ${n}${capped ? "+" : ""}`,
    wrap: "줄 바꿈", ansi: "ANSI 색", timestamps: "시각", copyAll: "로그 복사", copySelection: (n) => `선택한 ${n}줄 복사`,
    jump: "맨 아래로", jumpNew: (n) => `맨 아래로 · 새 줄 ${n}개`,
    newLines: (n, e) => (e ? `새 줄 ${n}개, 오류 ${e}개` : `새 줄 ${n}개`), line: (n) => `${n}번 줄`,
    levels: { debug: "디버그", info: "정보", warn: "경고", error: "오류" }, empty: "로그가 없습니다",
  },
  en: {
    label: "Log", tools: "Log tools", search: "Find in log", searchPlaceholder: "Find", prev: "Previous match", next: "Next match",
    matchCase: "Match case", regex: "Regular expression", invalidRegex: "Invalid pattern", noMatches: "No results",
    matches: (c, n, capped) => `${c > 0 ? c : "–"} of ${n}${capped ? "+" : ""}`,
    wrap: "Wrap lines", ansi: "ANSI colours", timestamps: "Timestamps", copyAll: "Copy log", copySelection: (n) => `Copy ${n} selected ${plural(n, "line", "lines")}`,
    jump: "Jump to end", jumpNew: (n) => `Jump to end · ${n} new ${plural(n, "line", "lines")}`,
    newLines: (n, e) => `${n} new ${plural(n, "line", "lines")}${e ? `, ${e} ${plural(e, "error", "errors")}` : ""}`, line: (n) => `Line ${n}`,
    levels: { debug: "debug", info: "info", warn: "warning", error: "error" }, empty: "No log lines",
  },
};
