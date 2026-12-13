// Where a dragged item lands and how far the others step aside, as plain maths over boxes (no DOM): Sortable measures
// the boxes and applies the offsets. A list moves items by the dragged item's size (rows of any height); a grid moves
// each item into the next or previous slot (cells of one size).

export interface Rect { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }
/** The direction items follow: down (vertical), right (horizontal LTR) or left (horizontal RTL). */
export interface Flow { x: -1 | 0 | 1; y: 0 | 1 }

const ZERO: Point = { x: 0, y: 0 };
const size = (r: Rect, f: Flow) => (f.y ? r.h : r.w);
const mid = (r: Rect, f: Flow) => (f.y ? r.y + r.h / 2 : r.x + r.w / 2);
const along = (p: Point, f: Flow) => (f.y ? p.y : p.x);
const scale = (f: Flow, n: number): Point => ({ x: f.x * n, y: f.y * n });

/** The space between two neighbours along the flow (0 with fewer than two items). */
export function gapOf(rects: readonly Rect[], f: Flow): number {
  if (rects.length < 2) return 0;
  const a = rects[0]!, b = rects[1]!;
  const g = f.y ? b.y - (a.y + a.h) : f.x > 0 ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
  return Math.max(0, g);
}

/** How many of `others` (in order, the dragged item left out) lie before the dragged item's centre along the flow. */
export function listIndex(others: readonly Rect[], center: Point, f: Flow): number {
  const c = along(center, f);
  let n = 0;
  for (const r of others) if (f.x < 0 ? mid(r, f) > c : mid(r, f) < c) n++;
  return n;
}

/** The slot whose centre is nearest the dragged item's centre. */
export function gridIndex(slots: readonly Rect[], center: Point): number {
  let best = 0, d = Infinity;
  slots.forEach((r, i) => {
    const dx = r.x + r.w / 2 - center.x, dy = r.y + r.h / 2 - center.y, e = dx * dx + dy * dy;
    if (e < d) { d = e; best = i; }
  });
  return best;
}

/** The slot after the last one of a grid (or a list), where an item added at the end would go. */
export function nextSlot(slots: readonly Rect[], f: Flow, gap: number, item: { w: number; h: number }): Rect | null {
  const n = slots.length;
  if (!n) return null;
  const last = slots[n - 1]!, first = slots[0]!;
  if (f.y) return { x: last.x, y: last.y + last.h + gap, w: item.w, h: item.h };
  const cols = slots.filter((r) => Math.abs(r.y - first.y) < 1).length;
  // One row so far: the next box follows the last one along the row.
  if (cols === n) return { x: f.x < 0 ? last.x - gap - item.w : last.x + last.w + gap, y: last.y, w: item.w, h: item.h };
  if (n % cols !== 0) {
    const step = slots[1]!.x - first.x;
    return { x: last.x + step, y: last.y, w: item.w, h: item.h };
  }
  const row = slots[cols] ? slots[cols]!.y - first.y : last.h + gap;
  return { x: first.x, y: last.y + row, w: item.w, h: item.h };
}

const minus = (a: Rect, b: Rect): Point => ({ x: a.x - b.x, y: a.y - b.y });

/**
 * Offsets within one list while its item at `from` is dragged to `to` (both indexes into `rects`, which hold every item
 * with the dragged one's slot at `from`). The slot at `from` (the placeholder) gets the offset to where it lands.
 */
export function shiftsWithin(rects: readonly Rect[], from: number, to: number, f: Flow, grid: boolean): Point[] {
  const n = rects.length;
  if (grid) {
    const order = rects.map((_, i) => i);
    order.splice(from, 1);
    order.splice(to, 0, from);
    const out: Point[] = new Array(n).fill(ZERO);
    order.forEach((i, j) => (out[i] = minus(rects[j]!, rects[i]!)));
    return out;
  }
  const gap = gapOf(rects, f);
  const d = size(rects[from]!, f) + gap;
  return rects.map((_, i) => {
    if (i === from) {
      let sum = 0;
      if (to > from) for (let k = from + 1; k <= to; k++) sum += size(rects[k]!, f) + gap;
      else for (let k = to; k < from; k++) sum -= size(rects[k]!, f) + gap;
      return scale(f, sum);
    }
    if (from < i && i <= to) return scale(f, -d);
    if (to <= i && i < from) return scale(f, d);
    return ZERO;
  });
}

/** Offsets in the list the item left: the ones after its slot close the gap (its slot at `from` stays, hidden). */
export function shiftsLeaving(rects: readonly Rect[], from: number, f: Flow, grid: boolean): Point[] {
  const gap = gapOf(rects, f);
  const d = rects[from] ? size(rects[from]!, f) + gap : 0;
  return rects.map((_, i) => (i <= from ? ZERO : grid ? minus(rects[i - 1]!, rects[i]!) : scale(f, -d)));
}

/**
 * Offsets in a list the item is over (it isn't one of `rects`) when it would be inserted at `at`, and the box it would
 * land in. `start` is where the first item goes in an empty list.
 */
export function shiftsEntering(rects: readonly Rect[], at: number, f: Flow, grid: boolean, item: { w: number; h: number }, start: Point): { shifts: Point[]; landing: Point } {
  const gap = gapOf(rects, f);
  const end = nextSlot(rects, f, gap, item);
  const slot = (i: number) => (i < rects.length ? rects[i]! : end);
  const shifts = rects.map((r, i) => {
    if (i < at) return ZERO;
    if (grid) {
      const s = slot(i + 1);
      return s ? minus(s, r) : ZERO;
    }
    return scale(f, size(item as Rect, f) + gap);
  });
  const s = slot(at);
  // Right to left, a box lines up with the slot's right edge.
  const landing = s ? { x: f.x < 0 && !grid ? s.x + s.w - item.w : s.x, y: s.y } : start;
  return { shifts, landing };
}
