// Path builders for chart marks (lines, areas, bars, arcs) and the path that morphs between data. Plain string
// functions plus one small component, shared by the charts, Sparkline and your own marks.
import { useEffect, useLayoutEffect, useRef, type SVGProps } from "react";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const f = (n: number) => Math.round(n * 100) / 100;

/** A path through points (null breaks the line): straight, monotone cubic or step. */
export function linePath(pts: ([number, number] | null)[], curve: "linear" | "monotone" | "step" = "linear"): string {
  let d = "";
  let run: [number, number][] = [];
  const flush = () => {
    if (run.length) d += segment(run, curve);
    run = [];
  };
  for (const p of pts) {
    if (p) run.push(p);
    else flush();
  }
  flush();
  return d;
}

const r = (n: number) => Math.round(n * 100) / 100;

export function segment(p: [number, number][], curve: "linear" | "monotone" | "step"): string {
  let d = `M${r(p[0]![0])},${r(p[0]![1])}`;
  if (p.length === 1) return `${d}h0.01`; // a lone point still shows (round cap)
  if (curve === "step") {
    for (let i = 1; i < p.length; i++) d += `H${r(p[i]![0])}V${r(p[i]![1])}`;
    return d;
  }
  if (curve === "linear" || p.length < 3) {
    for (let i = 1; i < p.length; i++) d += `L${r(p[i]![0])},${r(p[i]![1])}`;
    return d;
  }
  // Monotone cubic (as d3's curveMonotoneX): never overshoots a peak, keeps flat runs flat.
  const n = p.length;
  const t = new Array<number>(n).fill(0);
  const s = (i: number) => (p[i + 1]![1] - p[i]![1]) / ((p[i + 1]![0] - p[i]![0]) || 1e-9);
  for (let i = 1; i < n - 1; i++) {
    const h0 = p[i]![0] - p[i - 1]![0], h1 = p[i + 1]![0] - p[i]![0];
    const s0 = s(i - 1), s1 = s(i);
    const q = (s0 * h1 + s1 * h0) / ((h0 + h1) || 1e-9);
    t[i] = (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(q)) || 0;
  }
  t[0] = (3 * s(0) - t[1]!) / 2;
  t[n - 1] = (3 * s(n - 2) - t[n - 2]!) / 2;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = p[i]!, [x1, y1] = p[i + 1]!;
    const dx = (x1 - x0) / 3;
    d += `C${r(x0 + dx)},${r(y0 + dx * t[i]!)},${r(x1 - dx)},${r(y1 - dx * t[i + 1]!)},${r(x1)},${r(y1)}`;
  }
  return d;
}

/** A step line walked backwards (the lower edge of a stacked step area): down or up first, then across. */
export function stepBack(p: [number, number][]): string {
  let d = `L${r(p[0]![0])},${r(p[0]![1])}`;
  for (let i = 1; i < p.length; i++) d += `V${r(p[i]![1])}H${r(p[i]![0])}`;
  return d;
}

/**
 * A bar with a rounded end (radius `r`, the data end only) and a square base. `vertical` bars rise from `base` to `end`
 * (y px); horizontal ones run from `base` to `end` (x px). Always the same commands, so a bar morphs into its next shape.
 */
export function barPath(x: number, w: number, base: number, end: number, r: number, horizontal = false): string {
  const len = Math.abs(end - base);
  const k = Math.max(0, Math.min(r, w / 2, len));
  const dir = end < base ? -1 : 1; // toward the end
  if (!horizontal) {
    // Along one side to the end, round both end corners, back down the other side.
    return `M${f(x)},${f(base)}V${f(end - dir * k)}A${f(k)},${f(k)} 0 0 ${dir < 0 ? 1 : 0} ${f(x + k)},${f(end)}H${f(x + w - k)}A${f(k)},${f(k)} 0 0 ${dir < 0 ? 1 : 0} ${f(x + w)},${f(end - dir * k)}V${f(base)}Z`;
  }
  return `M${f(base)},${f(x)}H${f(end - dir * k)}A${f(k)},${f(k)} 0 0 ${dir > 0 ? 1 : 0} ${f(end)},${f(x + k)}V${f(x + w - k)}A${f(k)},${f(k)} 0 0 ${dir > 0 ? 1 : 0} ${f(end - dir * k)},${f(x + w)}H${f(base)}Z`;
}

/** A ring (or pie) slice from angle a0 to a1 (radians, 0 at the top, clockwise). Same commands for any angle. */
export function arcPath(cx: number, cy: number, r: number, inner: number, a0: number, a1: number): string {
  const span = Math.min(a1 - a0, Math.PI * 2 - 1e-4);
  const end = a0 + span;
  const pt = (rad: number, a: number) => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)] as const;
  const [x0, y0] = pt(r, a0), [x1, y1] = pt(r, end), [x2, y2] = pt(inner, end), [x3, y3] = pt(inner, a0);
  const large = span > Math.PI ? 1 : 0;
  return `M${f(x0)},${f(y0)}A${f(r)},${f(r)} 0 ${large} 1 ${f(x1)},${f(y1)}L${f(x2)},${f(y2)}A${f(inner)},${f(inner)} 0 ${large} 0 ${f(x3)},${f(y3)}Z`;
}

export interface ChartPathProps extends SVGProps<SVGPathElement> {
  d: string;
  /** Morph from the previous shape when `d` changes (the same commands in the same order), unless motion is reduced. */
  animate?: boolean;
}

/**
 * A path that eases from its old shape to its new one when the data changes (the `d` property, animated; engines
 * without it jump). Marks built on ChartBase use it for lines, areas, bars and arcs.
 */
export function ChartPath({ d, animate = true, ref, ...rest }: ChartPathProps) {
  const el = useRef<SVGPathElement>(null);
  const prev = useRef(d);
  const merged = useMergedRefs(el, ref);
  useIsoLayoutEffect(() => {
    const from = prev.current;
    prev.current = d;
    const node = el.current;
    if (!node || from === d || !animate || reducedMotion() || !canAnimateD() || shape(from) !== shape(d)) return;
    animateOnce(node, "d", [{ d: `path("${from}")` }, { d: `path("${d}")` }], { duration: duration("--dur-slow"), easing: easing("--ease-out") });
  }, [d, animate]);
  return <path ref={merged} d={d} {...rest} />;
}
/** The commands of a path without their numbers: two paths morph only when these match. */
const shape = (d: string) => d.replace(/[-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/gi, "").replace(/[\s,]+/g, "");
let dSupport: boolean | undefined;
const canAnimateD = () => (dSupport ??= typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("d", 'path("M0 0")'));
