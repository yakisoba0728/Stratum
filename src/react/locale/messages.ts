// The text components show or announce when you pass none: labels, status lines, error messages. One table per
// language (ko, en); LocaleProvider picks one by its locale and merges your overrides over it. A prop for the same text
// still wins over both. Sections are per component; functions take what the text needs (a count, a name).

export interface Messages {
  toolbar: { label: string };
  calendar: { prev: string; next: string; single: string; range: string };
}

export const ko: Messages = {
  toolbar: { label: "도구 모음" },
  calendar: { prev: "이전 달", next: "다음 달", single: "날짜 선택", range: "기간 선택" },
};

export const en: Messages = {
  toolbar: { label: "Toolbar" },
  calendar: { prev: "Previous month", next: "Next month", single: "Choose a date", range: "Choose a date range" },
};

/** Messages with every key optional, at any depth: what LocaleProvider's `messages` takes. */
export type PartialMessages = { [S in keyof Messages]?: Partial<Messages[S]> };
