// The toolbar's icons: 24px grid, 2px strokes, like the rest of the system's.
import type { ReactNode } from "react";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const icons = {
  bold: <Svg><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" /><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" /></Svg>,
  italic: <Svg><path d="M19 4h-9" /><path d="M14 20H5" /><path d="M15 4 9 20" /></Svg>,
  underline: <Svg><path d="M6 4v6a6 6 0 0 0 12 0V4" /><path d="M4 20h16" /></Svg>,
  strike: <Svg><path d="M16 4H9a3 3 0 0 0-2.83 4" /><path d="M14 12a4 4 0 0 1 0 8H6" /><path d="M4 12h16" /></Svg>,
  code: <Svg><path d="m16 18 6-6-6-6" /><path d="m8 6-6 6 6 6" /></Svg>,
  link: <Svg><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></Svg>,
  heading2: <Svg><path d="M4 12h8" /><path d="M4 18V6" /><path d="M12 18V6" /><path d="M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1" /></Svg>,
  heading3: <Svg><path d="M4 12h8" /><path d="M4 18V6" /><path d="M12 18V6" /><path d="M17.5 10.5c1.7-1 3.5 0 3.5 1.5a2 2 0 0 1-2 2" /><path d="M17 17.5c2 1.5 4 .3 4-1.5a2 2 0 0 0-2-2" /></Svg>,
  bulletList: <Svg><path d="M9 6h11" /><path d="M9 12h11" /><path d="M9 18h11" /><path d="M4.5 6h.01" /><path d="M4.5 12h.01" /><path d="M4.5 18h.01" /></Svg>,
  orderedList: <Svg><path d="M10 6h10" /><path d="M10 12h10" /><path d="M10 18h10" /><path d="M4 6h1v4" /><path d="M4 10h2" /><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></Svg>,
  quote: <Svg><path d="M17 6H3" /><path d="M21 12H8" /><path d="M21 18H8" /><path d="M3 12v6" /></Svg>,
  codeBlock: <Svg><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m10 10-2 2 2 2" /><path d="m14 14 2-2-2-2" /></Svg>,
  divider: <Svg><path d="M4 12h16" /><path d="M8 6h8" opacity="0.4" /><path d="M8 18h8" opacity="0.4" /></Svg>,
  undo: <Svg><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Svg>,
  redo: <Svg><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></Svg>,
};
