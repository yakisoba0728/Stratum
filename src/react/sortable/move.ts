// Pure list helpers for reordering (no React, no DOM): a server component may call them.

/** A copy of `list` with the item at `from` moved to `to` (the index it ends up at). Out-of-range indexes are clamped. */
export function arrayMove<T>(list: readonly T[], from: number, to: number): T[] {
  const next = list.slice();
  if (!next.length) return next;
  const f = Math.max(0, Math.min(next.length - 1, from));
  const t = Math.max(0, Math.min(next.length - 1, to));
  const [item] = next.splice(f, 1);
  next.splice(t, 0, item as T);
  return next;
}

/**
 * Moves an item between keyed lists (a board's columns): out of `from.list` at `from.index`, into `to.list` at
 * `to.index` (its index there afterwards). The same list on both sides is `arrayMove`. Returns a new object; the lists
 * it didn't touch are the same arrays.
 */
export function moveBetween<T>(
  lists: Readonly<Record<string, readonly T[]>>,
  move: { from: { list: string; index: number }; to: { list: string; index: number } },
): Record<string, T[]> {
  const { from, to } = move;
  const out = { ...lists } as Record<string, T[]>;
  if (from.list === to.list) {
    out[from.list] = arrayMove(lists[from.list] ?? [], from.index, to.index);
    return out;
  }
  const source = (lists[from.list] ?? []).slice();
  const [item] = source.splice(from.index, 1);
  if (item === undefined) return out;
  const target = (lists[to.list] ?? []).slice();
  target.splice(Math.max(0, Math.min(target.length, to.index)), 0, item);
  out[from.list] = source;
  out[to.list] = target;
  return out;
}
