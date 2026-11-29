import { optionText, type ComboboxOption } from "./listbox.js";
import { matchQuery } from "./match.js";

export const CHEVRON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);
export const X = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);
export const defaultFilter = (o: ComboboxOption, q: string) => matchQuery(optionText(o), q);
export const defaultStatus = (n: number) => (n ? `결과 ${n}개` : "결과 없음");
