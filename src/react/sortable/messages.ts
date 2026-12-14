// Built-in text, Korean and English: the `sortable` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const sortableMessages: MessageSection<"sortable"> = {
  name: "sortable",
  ko: {
    instructions: "Space나 Enter로 들고 화살표로 옮긴 뒤 Space로 놓습니다. Esc는 취소합니다.",
    handle: (t) => (t ? `${t} 옮기기` : "옮기기"),
    lifted: (t, p, n) => `${t} 들어 올림. ${n}개 중 ${p}번째.`,
    moved: (_t, p, n, list) => `${list ? `${list}, ` : ""}${n}개 중 ${p}번째.`,
    dropped: (t, from, to, list) => (list ? `${t}: ${list}의 ${to}번째로 옮김.` : `${t}: ${from}번째에서 ${to}번째로 옮김.`),
    cancelled: (t, p) => `옮기기 취소함. ${t}은(는) ${p}번째 그대로.`,
  },
  en: {
    instructions: "Press Space or Enter to pick up, the arrow keys to move, and Space to drop. Escape cancels.",
    handle: (t) => (t ? `Reorder ${t}` : "Reorder"),
    lifted: (t, p, n) => `Picked up ${t}. Position ${p} of ${n}.`,
    moved: (_t, p, n, list) => `${list ? `${list}, p` : "P"}osition ${p} of ${n}.`,
    dropped: (t, from, to, list) => (list ? `${t} moved to ${list}, position ${to}.` : `${t} moved from position ${from} to ${to}.`),
    cancelled: (t, p) => `Move cancelled. ${t} is back at position ${p}.`,
  },
};
