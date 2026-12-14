// Built-in text, Korean and English: the `richTextEditor` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";

export const richTextEditorMessages: MessageSection<"richTextEditor"> = {
  name: "richTextEditor",
  ko: {
    label: "본문", toolbar: "서식", hint: "Markdown처럼 써도 됩니다(## 제목, - 목록, **굵게**). 목록에서 Tab은 들여쓰기, Esc를 누른 뒤 Tab은 편집기 밖으로 나갑니다.",
    bold: "굵게", italic: "기울임", underline: "밑줄", strike: "취소선", code: "인라인 코드", link: "링크",
    heading2: "제목 2", heading3: "제목 3", bulletList: "글머리 기호 목록", orderedList: "번호 목록", quote: "인용", codeBlock: "코드 블록", divider: "구분선",
    undo: "실행 취소", redo: "다시 실행",
    linkTitle: "링크", linkUrl: "주소", linkText: "표시할 글자", linkApply: "적용", linkRemove: "링크 없애기",
    linkInvalid: "http·https·mailto·tel 주소나 상대 주소만 쓸 수 있습니다.",
    count: (n, max) => (max === undefined ? `${n}자` : `${n} / ${max}자`), over: (over, max) => `${max}자를 넘었습니다. ${over}자를 줄이세요.`,
    required: "내용을 입력하세요.",
  },
  en: {
    label: "Text", toolbar: "Formatting", hint: "Markdown works as you type (## heading, - list, **bold**). In a list, Tab indents; press Esc, then Tab, to leave the editor.",
    bold: "Bold", italic: "Italic", underline: "Underline", strike: "Strikethrough", code: "Inline code", link: "Link",
    heading2: "Heading 2", heading3: "Heading 3", bulletList: "Bulleted list", orderedList: "Numbered list", quote: "Quote", codeBlock: "Code block", divider: "Divider",
    undo: "Undo", redo: "Redo",
    linkTitle: "Link", linkUrl: "Address", linkText: "Text to show", linkApply: "Apply", linkRemove: "Remove link",
    linkInvalid: "Use an http, https, mailto or tel address, or a relative one.",
    count: (n, max) => (max === undefined ? `${n} ${plural(n, "character", "characters")}` : `${n} / ${max}`),
    over: (over, max) => `Over the ${max}-character limit. Remove ${over}.`,
    required: "Enter some text.",
  },
};
