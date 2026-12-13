// Fewer points to draw than the data holds, without losing its shape: per column of pixels, the first, last, lowest
// and highest point of every series (M4). A line through those looks the same as one through every point, peaks and
// gaps included, at a few points per pixel however long the data. Only the drawing uses it; tooltips and the table
// still read every point.

/**
 * The indices to draw: all of them when there are no more than `buckets × 4`, else per bucket (an equal slice of the
 * x range) the first, last, minimum and maximum of each series, plus each point next to a gap (a null), so gaps stay
 * gaps. Indices come back sorted.
 */
export function downsampleIndices(xs: ArrayLike<number>, series: ArrayLike<number | null>[], buckets: number): number[] {
  const n = xs.length;
  const all = () => Array.from({ length: n }, (_, i) => i);
  if (n <= Math.max(4, buckets * 4) || buckets < 1) return all();
  const x0 = xs[0]!, x1 = xs[n - 1]!;
  const span = x1 - x0 || 1;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  let start = 0;
  while (start < n) {
    const b = Math.min(buckets - 1, Math.floor(((xs[start]! - x0) / span) * buckets));
    let end = start;
    while (end + 1 < n && Math.min(buckets - 1, Math.floor(((xs[end + 1]! - x0) / span) * buckets)) === b) end++;
    keep[start] = keep[end] = 1;
    for (const ys of series) {
      let lo = -1, hi = -1;
      for (let i = start; i <= end; i++) {
        const y = ys[i];
        if (y == null) {
          // Keep the points either side of a gap so the line breaks in the same place.
          if (i > 0) keep[i - 1] = 1;
          keep[i] = 1;
          if (i + 1 < n) keep[i + 1] = 1;
          continue;
        }
        if (lo < 0 || y < ys[lo]!) lo = i;
        if (hi < 0 || y > ys[hi]!) hi = i;
      }
      if (lo >= 0) keep[lo] = 1;
      if (hi >= 0) keep[hi] = 1;
    }
    start = end + 1;
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
  return out;
}
