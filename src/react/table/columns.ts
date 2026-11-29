// Small column helpers shared by DataTable and its columns menu.
import type { Column } from "./DataTable.js";

/** A column's plain-text name: `label`, else a text `header`, else its key. */
export const columnName = <T,>(c: Column<T>) =>
  c.label ?? (typeof c.header === "string" || typeof c.header === "number" ? String(c.header) : c.key);
