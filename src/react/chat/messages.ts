// Built-in text, Korean and English: the `chat` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const chatMessages: MessageSection<"chat"> = {
  name: "chat",
  ko: {
    list: "메시지", you: "나", newMessages: (n) => `새 메시지 ${n}개`, jump: "맨 아래로", loadingOlder: "이전 메시지 불러오는 중", empty: "아직 메시지가 없습니다",
    status: { sending: "보내는 중", sent: "보냄", delivered: "전달됨", read: "읽음", failed: "보내지 못했습니다" }, retry: "다시 보내기",
    today: "오늘", yesterday: "어제",
    typing: (names) => (names.length === 0 ? "입력 중" : names.length === 1 ? `${names[0]}님이 입력 중` : names.length === 2 ? `${names[0]}, ${names[1]}님이 입력 중` : `${names[0]} 외 ${names.length - 1}명이 입력 중`),
    composer: "메시지", placeholder: "메시지 입력", send: "보내기",
    composerHint: "Enter로 보내고 Shift+Enter로 줄을 바꿉니다", composerHintMod: "Ctrl+Enter 또는 ⌘+Enter로 보냅니다",
    attachment: {
      uploading: "올리는 중", uploadingPct: (p) => `올리는 중 ${p}%`, uploadingOf: (n) => `${n} 올리는 중`,
      cancel: (n) => `${n} 올리기 취소`, remove: (n) => `${n} 빼기`,
    },
  },
  en: {
    list: "Messages", you: "You", newMessages: (n) => `${n} new ${plural(n, "message", "messages")}`, jump: "Jump to latest", loadingOlder: "Loading earlier messages", empty: "No messages yet",
    status: { sending: "Sending", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not sent" }, retry: "Retry",
    today: "Today", yesterday: "Yesterday",
    typing: (names) => (names.length === 0 ? "Typing" : names.length === 1 ? `${names[0]} is typing` : names.length === 2 ? `${names[0]} and ${names[1]} are typing` : `${names[0]} and ${names.length - 1} others are typing`),
    composer: "Message", placeholder: "Write a message", send: "Send",
    composerHint: "Enter sends, Shift+Enter adds a line", composerHintMod: "Ctrl+Enter or ⌘+Enter sends",
    attachment: {
      uploading: "Uploading", uploadingPct: (p) => `Uploading ${p}%`, uploadingOf: (n) => `Uploading ${n}`,
      cancel: (n) => `Cancel uploading ${n}`, remove: (n) => `Remove ${n}`,
    },
  },
};
