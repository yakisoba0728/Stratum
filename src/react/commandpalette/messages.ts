// Built-in text, Korean and English: the `commandPalette` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const commandPaletteMessages: MessageSection<"commandPalette"> = {
  name: "commandPalette",
  ko: {
    label: "명령 팔레트",
    placeholder: "명령 검색",
    empty: "일치하는 명령이 없습니다",
    status: (n) => (n ? `명령 ${n}개` : "결과 없음"),
    loading: "불러오는 중…",
    recent: "최근",
    back: "뒤로",
    hintMove: "이동",
    hintRun: "실행",
    hintClose: "닫기",
    hintBack: "뒤로",
  },
  en: {
    label: "Command palette",
    placeholder: "Search commands",
    empty: "No matching commands",
    status: (n) => (n ? `${n} ${plural(n, "command", "commands")}` : "No results"),
    loading: "Loading…",
    recent: "Recent",
    back: "Back",
    hintMove: "Navigate",
    hintRun: "Run",
    hintClose: "Close",
    hintBack: "Back",
  },
};
