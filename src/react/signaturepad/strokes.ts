// Signature strokes: points in units of the pad's width (so a resize scales the drawing evenly, never stretches it),
// each with the pen's width there. Smoothing and output (canvas, SVG, PNG) are plain functions over them.

export interface SignaturePoint {
  /** Position in pad widths: x 0–1 across, y from the top in the same unit. */
  x: number;
  y: number;
  /** Pen width at this point, in pad widths. */
  w: number;
}
export type SignatureStroke = SignaturePoint[];

export interface PenOptions {
  /** Thinnest and thickest line, in CSS px at the pad's width. Default 1 and 3.5. */
  minWidth?: number;
  maxWidth?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The pen's width for a new point, in px: from pressure when the device reports it (a pen), otherwise from speed (a
 * fast stroke thins like ink does), eased toward the previous width so it never jumps.
 */
export function penWidth(prev: number | null, info: { pressure?: number; pointerType?: string; speed: number }, options: PenOptions = {}): number {
  const { minWidth = 1, maxWidth = 3.5 } = options;
  const pressured = info.pointerType === "pen" && info.pressure != null && info.pressure > 0 && info.pressure !== 0.5;
  const target = pressured
    ? minWidth + (maxWidth - minWidth) * clamp(info.pressure!, 0, 1)
    : maxWidth - (maxWidth - minWidth) * clamp(info.speed / 2.5, 0, 1); // px per ms
  return prev == null ? target : prev * 0.65 + target * 0.35;
}

/**
 * The stroke as quadratic curves through the midpoints of its points (each point is a control point), so the line
 * passes smoothly with no corners. Calls `segment` per piece with its width (the mean of its ends).
 */
export function walkStroke(
  stroke: SignatureStroke,
  scale: number,
  segment: (from: [number, number], ctrl: [number, number] | null, to: [number, number], width: number) => void,
) {
  const p = (i: number): [number, number] => [stroke[i]!.x * scale, stroke[i]!.y * scale];
  const n = stroke.length;
  if (n === 0) return;
  if (n === 1) return segment(p(0), null, p(0), stroke[0]!.w * scale);
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const w = (i: number, j: number) => ((stroke[i]!.w + stroke[j]!.w) / 2) * scale;
  if (n === 2) return segment(p(0), null, p(1), w(0, 1));
  // A line to the first midpoint, a curve per inner point (it is the control, the midpoints the ends), a line to the end.
  let from = mid(p(0), p(1));
  segment(p(0), null, from, w(0, 1));
  for (let i = 1; i < n - 1; i++) {
    const to = mid(p(i), p(i + 1));
    segment(from, p(i), to, w(i, i));
    from = to;
  }
  segment(from, null, p(n - 1), w(n - 2, n - 1));
}

/** Draws strokes onto a 2D context sized `width` CSS px across (scale the context for the device pixel ratio first). */
export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: SignatureStroke[], width: number, color: string) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  for (const s of strokes) {
    walkStroke(s, width, (from, ctrl, to, w) => {
      if (from[0] === to[0] && from[1] === to[1] && !ctrl) {
        ctx.beginPath();
        ctx.arc(from[0], from[1], w / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.lineWidth = w;
      ctx.moveTo(from[0], from[1]);
      if (ctrl) ctx.quadraticCurveTo(ctrl[0], ctrl[1], to[0], to[1]);
      else ctx.lineTo(to[0], to[1]);
      ctx.stroke();
    });
  }
}

const r = (v: number) => Math.round(v * 100) / 100;

/** The strokes as an SVG document `width` × `height` px, in `color`: a path per piece (widths vary along a stroke). */
export function signatureToSVG(strokes: SignatureStroke[], options: { width: number; height: number; color?: string }): string {
  const { width, height, color = "#000" } = options;
  let paths = "", dots = "";
  for (const s of strokes) {
    walkStroke(s, width, (from, ctrl, to, w) => {
      if (from[0] === to[0] && from[1] === to[1] && !ctrl) dots += `<circle cx="${r(from[0])}" cy="${r(from[1])}" r="${r(w / 2)}"/>`;
      else paths += `<path d="M${r(from[0])} ${r(from[1])}${ctrl ? `Q${r(ctrl[0])} ${r(ctrl[1])} ` : "L"}${r(to[0])} ${r(to[1])}" stroke-width="${r(w)}"/>`;
    });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r(width)}" height="${r(height)}" viewBox="0 0 ${r(width)} ${r(height)}">`
    + `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">${paths}</g><g fill="${color}">${dots}</g></svg>`;
}

/** An SVG data URL of the strokes. */
export const signatureToSVGDataURL = (strokes: SignatureStroke[], options: { width: number; height: number; color?: string }) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(signatureToSVG(strokes, options))}`;

/**
 * A PNG data URL of the strokes, drawn at `scale` × the size (2 by default, sharp when printed) on a transparent ground.
 * Browser only (it needs a canvas); null where there is none.
 */
export function signatureToPNGDataURL(strokes: SignatureStroke[], options: { width: number; height: number; color?: string; scale?: number }): string | null {
  if (typeof document === "undefined") return null;
  const { width, height, color = "#000", scale = 2 } = options;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width * scale));
  c.height = Math.max(1, Math.round(height * scale));
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.scale(scale, scale);
  drawStrokes(ctx, strokes, width, color);
  return c.toDataURL("image/png");
}
