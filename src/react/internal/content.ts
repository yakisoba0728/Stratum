import type { ReactNode } from "react";

/** Whether a node renders something (not null, undefined, false or ""). */
export const hasContent = (n: ReactNode) => n != null && n !== false && n !== "";
