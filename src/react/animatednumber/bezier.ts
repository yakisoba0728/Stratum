// A CSS easing as a function, for motion a script draws frame by frame (AnimatedNumber's count). Pure: no React.

const NAMED: Record<string, [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

/**
 * `cubic-bezier(x1, y1, x2, y2)` (as a token reads, minified or not: ".22,1,.36,1") or a named easing, as a function
 * from progress in time (0–1) to progress in value. Anything else counts as `ease`.
 */
export function cubicBezier(css: string): (x: number) => number {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css);
  const nums = m?.[1]!.split(",").map(Number);
  const [x1, y1, x2, y2] = nums?.length === 4 && nums.every(Number.isFinite) ? nums : NAMED[css.trim()] ?? NAMED.ease!;
  const at = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // x(t) is monotonic for x1, x2 in [0, 1]: bisect for the t that gives x.
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 40; i++) {
      const v = at(t, x1!, x2!);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(t, y1!, y2!);
  };
}
