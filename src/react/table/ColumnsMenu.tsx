import type { ReactNode } from "react";
import { Button } from "../button/Button.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Menu, MenuCheckboxItem, MenuChevron, MenuLabel, type MenuProps } from "../menu/Menu.js";
import type { Column, ColumnVisibility } from "./DataTable.js";
import { columnsMenuMessages } from "./messages.js";

export interface DataTableColumnsMenuProps<T> extends Omit<MenuProps, "trigger" | "children"> {
  /** The table's columns (all of them, hidden ones included). */
  columns: readonly Column<T>[];
  /** The same object the table gets as `columnVisibility`. */
  columnVisibility: ColumnVisibility | undefined;
  onColumnVisibilityChange: (next: ColumnVisibility) => void;
  /** The button that opens the menu. Default: a small secondary "열 표시" / "Columns" button. */
  trigger?: MenuProps["trigger"];
  /** The default trigger's text. */
  label?: ReactNode;
  /** A label over the rows, inside the menu. */
  heading?: ReactNode;
}

/**
 * A "열 표시" menu for a DataTable's toolbar: one checkbox row per column, named by its `label` or `header` (the menu stays
 * open, so several can be toggled). A column with `hideable: false`, and the last one showing, can't be hidden.
 */
export function DataTableColumnsMenu<T>(props: DataTableColumnsMenuProps<T>) {
  const m = useMessages(columnsMenuMessages);
  const { columns, columnVisibility, onColumnVisibilityChange, trigger, label = m.label, heading, align = "end", ...rest } = props;
  const vis = columnVisibility ?? {};
  const shown = (c: Column<T>) => vis[c.key] !== false;
  const count = columns.filter(shown).length;
  return (
    <Menu align={align} trigger={trigger ?? <Button size="sm" variant="secondary">{label}<MenuChevron /></Button>} {...rest}>
      {heading != null && <MenuLabel>{heading}</MenuLabel>}
      {columns.map((c) => {
        const on = shown(c);
        return (
          <MenuCheckboxItem
            key={c.key}
            checked={on}
            disabled={c.hideable === false || (on && count <= 1)}
            onCheckedChange={(next) => onColumnVisibilityChange({ ...vis, [c.key]: next })}
          >
            {c.label ?? c.header}
          </MenuCheckboxItem>
        );
      })}
    </Menu>
  );
}
