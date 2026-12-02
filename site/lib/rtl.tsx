import type { ReactNode } from "react";
import { ctl } from "./docs";
import { tr } from "./i18n";

// An RTL switch for a page's Playground: add `rtl: rtlControl` to its controls and wrap the preview in <Dir rtl={v.rtl}>.
// Stratum reads direction from the computed `direction` of each element (a `dir` anywhere above it counts), so a wrapper
// is enough: keys, placement and sliding motion mirror inside it while the rest of the page stays LTR.

export const rtlControl = ctl.bool("RTL", false, { description: tr("미리보기를 dir=\"rtl\" 안에 둡니다.", "Puts the preview inside dir=\"rtl\".") });

/** A layout-neutral wrapper that sets `dir="rtl"` on what it holds (display: contents keeps the stage's flex layout). */
export function Dir({ rtl, children }: { rtl: boolean; children: ReactNode }) {
  return <div dir={rtl ? "rtl" : "ltr"} style={{ display: "contents" }}>{children}</div>;
}

/** `dir="rtl"` around a snippet when the switch is on (for the code panel). */
export const dirCode = (rtl: boolean, body: string) =>
  rtl ? `<div dir="rtl">\n${body.split("\n").map((l) => (l ? `  ${l}` : l)).join("\n")}\n</div>` : body;
