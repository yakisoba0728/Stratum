// Pure list bookkeeping for DataTable's rendered rows (kept apart so it can be tested without a DOM).
import type { RowId } from "./DataTable.js";

export type Item<T> = { id: RowId; row: T; leaving: boolean };

/** Leaving rows stay right after the row they followed, so they fold away in place. Linear in both lists. */
export function merge<T>(prev: readonly Item<T>[], next: readonly Item<T>[]): Item<T>[] {
  const ids = new Set(next.map((i) => i.id));
  const after = new Map<RowId | null, Item<T>[]>();
  let anchor: RowId | null = null;
  for (const it of prev) {
    if (ids.has(it.id)) {
      anchor = it.id;
      continue;
    }
    let bucket = after.get(anchor);
    if (!bucket) after.set(anchor, (bucket = []));
    bucket.push(it.leaving ? it : { ...it, leaving: true });
  }
  const out: Item<T>[] = [];
  for (const it of after.get(null) ?? []) out.push(it);
  for (const it of next) {
    out.push(it);
    for (const l of after.get(it.id) ?? []) out.push(l);
  }
  return out;
}

/** Drops the leaving rows in `ids`. Returns `list` itself when none of them is there, so React can skip the render. */
export function drop<T>(list: Item<T>[], ids: ReadonlySet<RowId>): Item<T>[] {
  if (!ids.size || !list.some((i) => i.leaving && ids.has(i.id))) return list;
  return list.filter((i) => !(i.leaving && ids.has(i.id)));
}
