import { useId, useImperativeHandle, useMemo, useState, type ComponentProps, type CSSProperties, type FocusEvent, type ReactNode, type Ref } from "react";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Spinner } from "../progress/Progress.js";
import { useVirtualizer, type UseVirtualizerOptions, type Virtualizer, type VirtualItem, type VirtualKey } from "./useVirtualizer.js";
import { virtualListMessages } from "./messages.js";

/** What `handleRef` gets: the virtualizer's scrolling and reading functions. */
export type VirtualListHandle = Pick<Virtualizer, "scrollToIndex" | "scrollToOffset" | "scrollToStart" | "scrollToEnd" | "visibleRange" | "indexOf">;

export interface VirtualListProps<T>
  extends Omit<ComponentProps<"div">, "children">,
    Pick<
      UseVirtualizerOptions,
      | "estimateSize" | "horizontal" | "overscan" | "initialRect" | "initialCount" | "initialAlign" | "follow" | "edgeThreshold"
      | "onStartReached" | "onEndReached" | "reachThreshold" | "enabled"
    > {
  /** The data. Only the items near the view are rendered. */
  items: readonly T[];
  /** Renders one item (its content: the list item element around it is VirtualList's). */
  children: (item: T, index: number, virtual: VirtualItem) => ReactNode;
  /** A stable key per item (an id): sizes and the item in view follow it when items are added or moved. Default the index. */
  getKey?: (item: T, index: number) => VirtualKey;
  /** Scroll the page instead of the list's own box (the list then grows to its full length). */
  window?: boolean;
  /** Shown instead of the list when there are no items. */
  empty?: ReactNode;
  /** More items are loading: a busy row after the last item (or before the first, with `initialAlign="end"`). */
  loading?: boolean;
  /** The busy row's text. Default "더 불러오는 중" / "Loading more", from the locale. */
  loadingLabel?: string;
  /** Before the items, inside the scroller (a heading, a filter). */
  header?: ReactNode;
  /** After the items, inside the scroller. */
  footer?: ReactNode;
  /** The element that holds the items: role="list" (default), or "listbox", "feed", "none"… Items take the matching role. */
  listRole?: "list" | "feed" | "none" | "presentation" | (string & {});
  /** Each item's role. Default from `listRole`: listitem for a list, article for a feed. */
  itemRole?: string;
  /** Props for each item's element (className per item, data attributes). */
  itemProps?: (item: T, index: number) => ComponentProps<"div">;
  /** Scrolling and reading, from outside. */
  handleRef?: Ref<VirtualListHandle>;
}

const ITEM_ROLE: Record<string, string> = { list: "listitem", feed: "article", listbox: "option", grid: "row", tree: "treeitem" };

/**
 * A long list that renders only what is near the view: fixed or measured sizes, vertical or horizontal, its own box or
 * the page as the scroller, scrolling to an index, starting at the end, staying at a followed edge, and loading more
 * at either end. Each rendered item says where it is in the whole (aria-setsize, aria-posinset), and an item holding
 * focus stays rendered when it scrolls out of the range, so the keyboard never loses its place.
 */
export function VirtualList<T>(props: VirtualListProps<T>) {
  const m = useMessages(virtualListMessages);
  const {
    items, children, getKey, estimateSize, horizontal = false, overscan, window: inWindow = false, enabled, initialRect,
    initialCount, initialAlign, follow, edgeThreshold, onStartReached, onEndReached, reachThreshold,
    empty, loading, loadingLabel = m.loading, header, footer, listRole = "list", itemRole, itemProps, handleRef,
    className, style, ref, tabIndex, onFocus, onBlur, onKeyDown, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, ...rest
  } = props;
  const count = items.length;
  const itemKey = useMemo(() => (getKey ? (i: number) => getKey(items[i], i) : undefined), [getKey, items]);
  // The item holding focus (by key, so it is found again when items move): kept rendered outside the range.
  const [focused, setFocused] = useState<VirtualKey | null>(null);
  const v = useVirtualizer({
    count, getItemKey: itemKey, estimateSize, horizontal, overscan, window: inWindow, enabled, initialRect, initialCount,
    initialAlign, follow, edgeThreshold, onStartReached, onEndReached, reachThreshold,
    keepMounted: focused === null ? undefined : [focusedIndex()],
  });
  function focusedIndex() {
    if (focused === null) return -1;
    if (!itemKey) return typeof focused === "number" && focused < count ? focused : -1;
    for (let i = 0; i < count; i++) if (itemKey(i) === focused) return i;
    return -1;
  }
  useImperativeHandle(handleRef, () => ({
    scrollToIndex: v.scrollToIndex, scrollToOffset: v.scrollToOffset, scrollToStart: v.scrollToStart,
    scrollToEnd: v.scrollToEnd, visibleRange: v.visibleRange, indexOf: v.indexOf,
  }));
  const refs = useMergedRefs(inWindow ? undefined : v.scrollRef, ref);
  const listId = useId();
  const role = listRole === "none" || listRole === "presentation" ? undefined : listRole;
  const childRole = itemRole ?? (role ? ITEM_ROLE[role] : undefined);

  const track = (e: FocusEvent<HTMLDivElement>) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>("[data-virtual-index]");
    const i = item ? Number(item.dataset.virtualIndex) : -1;
    setFocused(i >= 0 && i < count ? v.keyAt(i) : null);
  };
  const leave = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(null);
  };

  const busy = loading ? (
    <div className="virtual-list-loading" role="status">
      <Spinner size="sm" aria-hidden label="" />
      <span>{loadingLabel}</span>
    </div>
  ) : null;
  // In its own box the scroller is a Tab stop (to scroll it from the keyboard) and, when named, a group.
  const named = !inWindow && (ariaLabel !== undefined || ariaLabelledby !== undefined);
  const pad: CSSProperties = horizontal
    ? { paddingInlineStart: v.before, paddingInlineEnd: v.after }
    : { paddingBlockStart: v.before, paddingBlockEnd: v.after };

  return (
    <div
      {...rest}
      ref={refs}
      className={cx("virtual-list", inWindow && "virtual-list-window", className)}
      data-orientation={horizontal ? "horizontal" : "vertical"}
      data-empty={count === 0 ? "" : undefined}
      style={style}
      tabIndex={tabIndex ?? (inWindow ? undefined : 0)}
      role={named ? "group" : undefined}
      aria-label={named ? ariaLabel : undefined}
      aria-labelledby={named ? ariaLabelledby : undefined}
      aria-busy={loading || undefined}
      onFocus={(e) => {
        onFocus?.(e);
        track(e);
      }}
      onBlur={(e) => {
        onBlur?.(e);
        leave(e);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        // Home and End on the scroller itself: to the real start and end. The browser's own End aims at the end as it
        // is when pressed, and items measured on the way (taller than estimated) move the end further.
        if (e.defaultPrevented || e.target !== e.currentTarget || inWindow || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (e.key === "End" || e.key === "Home") {
          e.preventDefault();
          if (e.key === "End") v.scrollToEnd({ behavior: "smooth" });
          else v.scrollToStart({ behavior: "smooth" });
        }
      }}
    >
      {header}
      {initialAlign === "end" && busy}
      {count === 0 && empty !== undefined ? (
        <div className="virtual-list-empty">{empty}</div>
      ) : (
        <div
          ref={v.listRef}
          id={listId}
          className="virtual-list-items"
          role={role}
          aria-label={named ? undefined : ariaLabel}
          aria-labelledby={named ? undefined : ariaLabelledby}
          aria-busy={role === "feed" ? loading || undefined : undefined}
          style={pad}
        >
          {v.items.map((it) => {
            const extra = itemProps?.(items[it.index], it.index);
            const place: CSSProperties | undefined = it.kept
              ? horizontal
                ? { position: "absolute", insetInlineStart: it.start, insetBlock: 0 }
                : { position: "absolute", insetBlockStart: it.start, insetInline: 0 }
              : undefined;
            return (
              <div
                {...extra}
                key={it.key}
                ref={v.measureElement}
                className={cx("virtual-list-item", extra?.className)}
                style={place ? { ...extra?.style, ...place } : extra?.style}
                role={childRole}
                aria-setsize={childRole ? count : undefined}
                aria-posinset={childRole ? it.index + 1 : undefined}
                data-index={it.index}
                data-virtual-index={it.index}
                data-kept={it.kept ? "" : undefined}
              >
                {children(items[it.index], it.index, it)}
              </div>
            );
          })}
        </div>
      )}
      {initialAlign !== "end" && busy}
      {footer}
    </div>
  );
}
