import { createContext } from "react";

/** Set inside a Toolbar: a ToggleGroup there leaves its tab stop and arrow keys to the toolbar (one roving order). */
export const ToolbarContext = createContext<{ orientation: "horizontal" | "vertical" } | null>(null);
