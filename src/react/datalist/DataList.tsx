import { createContext, useContext, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { hasContent } from "../internal/content.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { dataListMessages } from "./messages.js";

interface DataListContextValue {
  columns: number;
  emptyValue: ReactNode;
  emptyLabel: string;
}
const DataListContext = createContext<DataListContextValue>({ columns: 1, emptyValue: undefined, emptyLabel: "" });

export interface DataListProps extends ComponentProps<"dl"> {
  /** horizontal: the value beside its label, labels lined up in a column (default). vertical: the label above the value. */
  layout?: "horizontal" | "vertical";
  /**
   * Columns of pairs (1–6, default 1). They are the most it shows: narrower than 960px (its own width, a container query)
   * it shows at most 3, under 640px at most 2 and under 400px one.
   */
  columns?: number;
  /** plain: text only (default). bordered: a table-like box, lines between cells and labels on a tinted ground. */
  variant?: "plain" | "bordered";
  size?: "sm" | "md";
  /** Shown for an item with no value (undefined, null, false or ""). Default an em dash, read as "없음" / "None". */
  emptyValue?: ReactNode;
  /** Read for the default empty value (the dash itself is hidden from assistive technology). */
  emptyLabel?: string;
}

const clampColumns = (n: number) => Math.min(6, Math.max(1, Math.round(Number.isFinite(n) ? n : 1)));

/**
 * Label–value pairs (order details, an account's settings, a file's properties) as a description list: each pair is a
 * `<div>` holding a `<dt>` and a `<dd>`, so a screen reader reads them as terms and their descriptions. Lay the pairs
 * out beside or under their labels, in up to six columns that fold as the list gets narrower (its own width), plain
 * or bordered; an item may span columns. An item without a value shows a dash.
 */
function DataListRoot(props: DataListProps) {
  const m = useMessages(dataListMessages);
  const {
    layout = "horizontal", columns: columnsProp = 1, variant = "plain", size = "md", emptyValue, emptyLabel = m.empty,
    className, children, ...rest
  } = props;
  const columns = clampColumns(columnsProp);
  return (
    <div className="datalist-frame">
      <dl
        className={cx("datalist", className)}
        data-layout={layout}
        data-columns={columns}
        data-variant={variant === "bordered" ? "bordered" : undefined}
        data-size={size === "sm" ? "sm" : undefined}
        {...rest}
      >
        <DataListContext value={{ columns, emptyValue, emptyLabel }}>{children}</DataListContext>
      </dl>
    </div>
  );
}

export interface DataListItemProps extends Omit<ComponentProps<"div">, "children"> {
  /** The term: what the value is. */
  label: ReactNode;
  /** The value. Nothing (undefined, null, false, "") shows the list's empty value. */
  children?: ReactNode;
  /** Columns it takes (clamped to the list's columns), or "full" for the whole row. Folds with the list. */
  span?: number | "full";
  /** This item's empty value, over the list's. */
  emptyValue?: ReactNode;
  /** Native attributes for the `<dt>` and the `<dd>`. */
  labelProps?: ComponentProps<"dt">;
  valueProps?: ComponentProps<"dd">;
}

/** One label–value pair: a `<div>` with a `<dt>` and a `<dd>`. Native props go to the `<div>`. */
function DataListItem({ label, children, span, emptyValue, labelProps, valueProps, className, style, ...rest }: DataListItemProps) {
  const ctx = useContext(DataListContext);
  const n = span === "full" ? "full" : Math.min(ctx.columns, Math.max(1, Math.round(span ?? 1)));
  const empty = !hasContent(children);
  const fallback = emptyValue ?? ctx.emptyValue;
  return (
    <div className={cx("datalist-item", className)} data-span={n === 1 ? undefined : n} style={style as CSSProperties} {...rest}>
      <dt {...labelProps} className={cx("datalist-label", labelProps?.className)}>{label}</dt>
      <dd {...valueProps} className={cx("datalist-value", valueProps?.className)} data-empty={empty || undefined}>
        {!empty ? children : fallback !== undefined ? fallback : (
          <>
            <span aria-hidden="true">—</span>
            <span className="datalist-empty-label">{ctx.emptyLabel}</span>
          </>
        )}
      </dd>
    </div>
  );
}

export const DataList = Object.assign(DataListRoot, { Item: DataListItem });
export { DataListItem };
