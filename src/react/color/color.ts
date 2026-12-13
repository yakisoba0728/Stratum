// Colour conversions and parsing. Pure (no React, no DOM): a server component may call them.
//
// Channels: r, g, b are 0–255 (unrounded while converting), a is 0–1. h is 0–360 (degrees), s, v and l are 0–100.
// The pickers keep HSV as their state (hue survives grey and black, which a hex value can't carry) and report hex.

export interface RGBA { r: number; g: number; b: number; a: number }
export interface HSVA { h: number; s: number; v: number; a: number }
export interface HSLA { h: number; s: number; l: number; a: number }
/** The text formats the picker shows and parses. */
export type ColorFormat = "hex" | "rgb" | "hsl";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** Rounds to `d` decimals, without "-0". */
const round = (n: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f + 0;
};
const hue = (h: number) => ((h % 360) + 360) % 360;

export function rgbToHsv({ r, g, b, a }: RGBA): HSVA {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: hue(h * 60), s: max ? (d / max) * 100 : 0, v: max * 100, a };
}

export function hsvToRgb({ h, s, v, a }: HSVA): RGBA {
  const S = clamp(s, 0, 100) / 100, V = clamp(v, 0, 100) / 100;
  const f = (n: number) => {
    const k = (n + hue(h) / 60) % 6;
    return (V - V * S * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return { r: f(5), g: f(3), b: f(1), a: clamp(a, 0, 1) };
}

export function rgbToHsl({ r, g, b, a }: RGBA): HSLA {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  const l = (max + min) / 2;
  const { h } = rgbToHsv({ r, g, b, a });
  return { h, s: d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0, l: l * 100, a };
}

export function hslToRgb({ h, s, l, a }: HSLA): RGBA {
  const S = clamp(s, 0, 100) / 100, L = clamp(l, 0, 100) / 100;
  const k = S * Math.min(L, 1 - L);
  const f = (n: number) => {
    const m = (n + hue(h) / 30) % 12;
    return (L - k * Math.max(-1, Math.min(m - 3, 9 - m, 1))) * 255;
  };
  return { r: f(0), g: f(8), b: f(4), a: clamp(a, 0, 1) };
}

export const hsvToHsl = (c: HSVA): HSLA => {
  const l = c.v * (1 - c.s / 200);
  const s = l === 0 || l === 100 ? 0 : ((c.v - l) / Math.min(l, 100 - l)) * 100;
  return { h: c.h, s, l, a: c.a };
};
export const hslToHsv = (c: HSLA): HSVA => {
  const v = c.l + (c.s * Math.min(c.l, 100 - c.l)) / 100;
  return { h: c.h, s: v ? 200 * (1 - c.l / v) : 0, v, a: c.a };
};

const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

/**
 * "#rrggbb", or "#rrggbbaa" when the colour is not opaque (`alpha: "auto"`, the default); `alpha: false` drops it and
 * `alpha: true` always writes it. Lower case.
 */
export function formatHex(c: RGBA, { alpha = "auto" }: { alpha?: boolean | "auto" } = {}): string {
  const a = Math.round(clamp(c.a, 0, 1) * 255);
  const withAlpha = alpha === true || (alpha === "auto" && a < 255);
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${withAlpha ? hex2(a) : ""}`;
}

/** Alpha as CSS writes it: up to two decimals ("0.5"). */
const alphaText = (a: number) => String(round(clamp(a, 0, 1), 2));

/** "rgb(51, 103, 145)", or "rgba(51, 103, 145, 0.5)" when not opaque. */
export function formatRgb(c: RGBA): string {
  const [r, g, b] = [c.r, c.g, c.b].map((n) => Math.round(clamp(n, 0, 255)));
  return c.a < 1 ? `rgba(${r}, ${g}, ${b}, ${alphaText(c.a)})` : `rgb(${r}, ${g}, ${b})`;
}

/** "hsl(207, 48%, 38%)", or "hsla(…, 0.5)" when not opaque. */
export function formatHsl(c: RGBA): string {
  const { h, s, l } = rgbToHsl(c);
  const body = `${Math.round(h) % 360}, ${Math.round(s)}%, ${Math.round(l)}%`;
  return c.a < 1 ? `hsla(${body}, ${alphaText(c.a)})` : `hsl(${body})`;
}

/** The colour in one of the picker's formats. */
export function formatColor(c: RGBA, format: ColorFormat): string {
  return format === "rgb" ? formatRgb(c) : format === "hsl" ? formatHsl(c) : formatHex(c);
}

/** One CSS number with an optional unit: "12", "12.5%", ".5", "-3", "1e2". */
const NUM = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
const fn = (names: string) =>
  new RegExp(String.raw`^(?:${names})\(\s*(${NUM})(deg|grad|rad|turn|%)?\s*[,\s]\s*(${NUM})(%)?\s*[,\s]\s*(${NUM})(%)?\s*(?:[,/]\s*(${NUM})(%)?\s*)?\)$`, "i");
const RGB_FN = fn("rgba?");
const HSL_FN = fn("hsla?");

const alphaOf = (n?: string, pct?: string) => (n === undefined ? 1 : clamp(Number(n) / (pct ? 100 : 1), 0, 1));
const toDegrees = (n: number, unit?: string) =>
  unit === "turn" ? n * 360 : unit === "rad" ? (n * 180) / Math.PI : unit === "grad" ? n * 0.9 : n;

/**
 * Reads a colour from text: hex (with or without "#", 3, 4, 6 or 8 digits), `rgb()`/`rgba()` and `hsl()`/`hsla()`
 * (comma or space syntax, percentages, a slash alpha, angle units), and "transparent". Surrounding space and a
 * trailing ";" (a pasted CSS declaration's value) are ignored. Returns null for anything else.
 */
export function parseColor(input: string): RGBA | null {
  const s = input.trim().replace(/;$/, "").trim();
  if (!s) return null;
  if (/^transparent$/i.test(s)) return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s)?.[1];
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map((d) => d + d).join("") : hex;
    const n = (i: number) => parseInt(full.slice(i * 2, i * 2 + 2), 16);
    return { r: n(0), g: n(1), b: n(2), a: full.length === 8 ? round(n(3) / 255, 4) : 1 };
  }
  let m = RGB_FN.exec(s);
  if (m) {
    if (m[2] && m[2] !== "%") return null; // an angle in rgb()
    const ch = (n: string, pct?: string) => clamp(pct ? (Number(n) / 100) * 255 : Number(n), 0, 255);
    return { r: ch(m[1]!, m[2]), g: ch(m[3]!, m[4]), b: ch(m[5]!, m[6]), a: alphaOf(m[7], m[8]) };
  }
  m = HSL_FN.exec(s);
  if (m) {
    if (m[2] === "%") return null; // hue is an angle
    return hslToRgb({ h: toDegrees(Number(m[1]), m[2]?.toLowerCase()), s: clamp(Number(m[3]), 0, 100), l: clamp(Number(m[5]), 0, 100), a: alphaOf(m[7], m[8]) });
  }
  return null;
}

/** Any colour `parseColor` reads, as `formatHex` writes it; null when it can't be read. */
export function normalizeHex(input: string, options?: { alpha?: boolean | "auto" }): string | null {
  const c = parseColor(input);
  return c ? formatHex(c, options) : null;
}

/** Relative luminance (WCAG 2), 0 for black to 1 for white; alpha is ignored. */
export function luminance({ r, g, b }: RGBA): number {
  const lin = (n: number) => {
    const c = clamp(n, 0, 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** The WCAG contrast ratio of two colours (1–21). */
export function contrastRatio(a: RGBA, b: RGBA): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}
