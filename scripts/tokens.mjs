// The one token source. Writes:
//   src/css/tokens.css  — every token on :root (plain CSS, no Tailwind needed)
//   src/css/theme.css   — the same tokens for Tailwind v4: namespaced ones in `@theme static`, the rest on :root
//   design/tokens.json  — resolved hex per theme, for Pencil `SetVariables(...)`
// Colours keep their light-dark()/color-mix() formulas in CSS, so overriding --color-accent re-derives the palette.
// Run: npm run tokens
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------- colours ----------
// A value is a [light, dark] pair of literals, or a mix: { mix: [a, b, share of b], space? }.
// Mix operands are token names, literals, [light, dark] pairs or "transparent".
const pair = (l, d = l) => [l, d];
const mix = (a, b, p, space = "srgb") => ({ mix: [a, b, p], space });
const ink = pair("#000", "#fff");
export const colors = {
  accent: pair("#336791", "#8db4dc"),
  "accent-text": pair("#ffffff", "#101214"),
  "accent-hover": mix("accent", ink, 0.1),
  "accent-active": mix("accent", ink, 0.2),
  "accent-soft": mix("accent", "surface", 0.88),
  "accent-faint": mix("accent", "surface", 0.95),
  "focus-ring": mix("accent", "transparent", 0.7),
  selection: mix("accent", "transparent", 0.72),
  success: pair("#1d7a4a", "#5cc28b"),
  "success-soft": mix("success", "surface", 0.88),
  warning: pair("#a35c00", "#e3a548"),
  "warning-soft": mix("warning", "surface", 0.88),
  danger: pair("#b42335", "#f07c86"),
  "danger-text": pair("#ffffff", "#101214"),
  "danger-hover": mix("danger", ink, 0.1),
  "danger-active": mix("danger", ink, 0.2),
  "danger-soft": mix("danger", "surface", 0.9),
  bg: mix("accent", pair("#edeff2", "#0d0e10"), 0.95, "oklab"),
  surface: pair("#ffffff", "#16171a"),
  "surface-raised": pair("#ffffff", "#1d1f23"),
  "surface-1": mix("accent", pair("#f4f5f7", "#202226"), 0.98, "oklab"),
  "surface-2": mix("accent", pair("#ebedf0", "#282a2f"), 0.97, "oklab"),
  "surface-3": mix("accent", pair("#dfe2e6", "#33363c"), 0.97, "oklab"),
  line: pair("#10182817", "#ffffff16"),
  hover: mix("text", "transparent", 0.94),
  text: pair("#1b1e23", "#e8e9eb"),
  "text-hint": pair("#5d636b", "#9da2aa"),
  "text-disabled": pair("#949aa2", "#686c73"),
  "border-control": mix("text-hint", "surface", 0.3),
  backdrop: pair("#10162038", "#00000080"),
  "shadow-near": pair("#1018280f", "#00000059"),
  "shadow-far": pair("#1018281a", "#00000080"),
  thumb: pair("#ffffff", "#363940"),
  knob: pair("#ffffff", "#e8e9eb"),
  tooltip: pair("#24272d", "#3b3f46"),
  "tooltip-text": pair("#f4f5f7", "#eceef0"),
  "tooltip-hint": pair("#a9aeb6", "#b3b8c0"),
  "tooltip-kbd": pair("#3b3f46", "#4b5058"),
};

// ---------- everything else ----------
const fonts = {
  sans: '"Pretendard Variable", Pretendard, system-ui, -apple-system, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", Roboto, sans-serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, "D2Coding", monospace',
};
// size / line height. 12 is for marks that are not read as text; informative text is 13 or larger.
const text = { xs: [12, 18], sm: [13, 18], base: [14, 22], title: [18, 26], display: [24, 32] };
const radius = { xs: 3, sm: 4, md: 6, lg: 8 };
const ease = {
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
  in: "cubic-bezier(0.5, 0, 0.75, 0)",
  emph: "cubic-bezier(0.05, 0.7, 0.1, 1)",
  spring: "cubic-bezier(0.34, 1.32, 0.64, 1)",
};
const shadow = {
  1: "0 1px 2px var(--color-shadow-near), 0 4px 16px -8px var(--color-shadow-far)",
  2: "0 0 0 1px var(--color-line), 0 2px 4px var(--color-shadow-near), 0 16px 40px -12px var(--color-shadow-far)",
};
// Not Tailwind namespaces: plain custom properties.
const plain = {
  "dur-fast": "120ms", dur: "180ms", "dur-slow": "320ms",
  rise: "6px", drop: "12px", slide: "32px", "scale-from": "0.96", press: "0.96", stagger: "32ms", "reveal-delay": "150ms",
  "disabled-opacity": "0.45",
  "control-md": "40px", "control-sm": "34px", "control-xs": "28px", row: "48px", "row-head": "40px", tab: "40px",
  check: "18px", chip: "26px", dot: "8px", "icon-sm": "16px", icon: "18px", "icon-lg": "24px",
  nav: "240px", "nav-item": "38px", rail: "64px", header: "64px", "pane-header": "56px",
  "modal-w": "480px", "modal-w-lg": "560px", "menu-w": "220px", "toast-w": "420px", "peek-w": "540px",
  "z-raised": "1", "z-raised-over": "2", "z-pane": "20", "z-sheet": "26", "z-drawer-scrim": "29", "z-drawer": "30", "z-toast": "100",
};
// Reduced motion: nothing travels or scales.
const still = { rise: "0px", drop: "0px", slide: "0px", "scale-from": "1", press: "1", stagger: "0ms" };

// ---------- CSS emission ----------
const lit = (v) => (Array.isArray(v) ? (v[0] === v[1] ? v[0] : `light-dark(${v[0]}, ${v[1]})`) : v);
const operand = (o) => (o === "transparent" ? "transparent" : typeof o === "string" && colors[o] ? `var(--color-${o})` : lit(o));
const colorCss = (v) => (v.mix ? `color-mix(in ${v.space}, ${operand(v.mix[0])}, ${operand(v.mix[1])} ${Math.round(v.mix[2] * 1000) / 10}%)` : lit(v));

const decls = {
  colors: Object.entries(colors).map(([k, v]) => `--color-${k}: ${colorCss(v)};`),
  fonts: Object.entries(fonts).map(([k, v]) => `--font-${k}: ${v};`),
  text: Object.entries(text).flatMap(([k, [s, l]]) => [`--text-${k}: ${s}px;`, `--text-${k}--line-height: ${l}px;`]),
  radius: Object.entries(radius).map(([k, v]) => `--radius-${k}: ${v}px;`),
  ease: Object.entries(ease).map(([k, v]) => `--ease-${k}: ${v};`),
  shadow: Object.entries(shadow).map(([k, v]) => `--shadow-${k}: ${v};`),
  plain: Object.entries(plain).map(([k, v]) => `--${k}: ${v};`),
};
const block = (sel, lines, pad = "  ") => `${sel} {\n${lines.map((l) => pad + l).join("\n")}\n}\n`;
const banner = "/* Generated by scripts/tokens.mjs — edit the script, not this file. */\n";
const themes = `:root[data-theme="light"] { color-scheme: light; }\n:root[data-theme="dark"] { color-scheme: dark; }\n`;
const stillDecls = Object.entries(still).map(([k, v]) => `--${k}: ${v};`);
// `<html data-motion="reduce">` forces the same as the OS setting (tests, demos, an in-app preference).
const reduced = `@media (prefers-reduced-motion: reduce) {\n${block(":root", stillDecls, "    ").replace(/^/gm, "  ").trimEnd()}\n}\n` + block(':root[data-motion="reduce"]', stillDecls);
const namespaced = [...decls.colors, ...decls.fonts, ...decls.text, ...decls.radius, ...decls.ease, ...decls.shadow];

const tokensCss = banner + block(":root", ["color-scheme: light dark;", ...namespaced, ...decls.plain]) + themes + reduced;
// `static` keeps every variable in the output even when no utility uses it: the component classes read them with var().
const themeCss = banner + block("@theme static", namespaced) + block(":root", ["color-scheme: light dark;", ...decls.plain]) + themes + reduced;

// ---------- hex resolution (for Pencil) ----------
const hex = (h) => {
  h = h.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const n = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) / 255 : 1));
  return { rgb: n.slice(0, 3), a: n[3] };
};
const toHex = ({ rgb, a }) => "#" + [...rgb, ...(a < 0.999 ? [a] : [])].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const toLab = (rgb) => {
  const [r, g, b] = rgb.map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const fromLab = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(toGam);
};
function resolve(o, t) {
  if (o === "transparent") return null;
  if (typeof o === "string" && colors[o]) return resolve(colors[o], t);
  if (Array.isArray(o)) return hex(o[t]);
  if (o.mix) {
    const [a, b, p] = o.mix, A = resolve(a, t), B = resolve(b, t);
    if (!B) return { rgb: A.rgb, a: A.a * (1 - p) }; // color-mix with transparent: the colour at (1 - p) alpha
    if (o.space === "oklab") { const x = toLab(A.rgb), y = toLab(B.rgb); return { rgb: fromLab(x.map((v, i) => v * (1 - p) + y[i] * p)), a: 1 }; }
    return { rgb: A.rgb.map((v, i) => v * (1 - p) + B.rgb[i] * p), a: 1 };
  }
  return hex(o);
}
const pen = {};
for (const k of Object.keys(colors)) pen[`color-${k}`] = { type: "color", value: [0, 1].map((t, i) => ({ value: toHex(resolve(k, t)), theme: { mode: i ? "dark" : "light" } })) };
const num = (k, v) => (pen[k] = { type: "number", value: v });
const str = (k, v) => (pen[k] = { type: "string", value: v });
str("font-sans", "Noto Sans KR"); // Pencil has no Pretendard; the code uses Pretendard.
str("font-mono", "JetBrains Mono");
for (const [k, [s, l]] of Object.entries(text)) { num(`text-${k}`, s); num(`leading-${k}`, Math.round((l / s) * 10000) / 10000); }
str("weight-regular", "400"); str("weight-medium", "500"); str("weight-bold", "600");
for (const [k, v] of Object.entries(radius)) num(`radius-${k}`, v);
num("radius-pill", 999);
for (const s of [2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40]) num(`space-${s}`, s);
for (const k of ["control-md", "control-sm", "control-xs", "row", "row-head", "check", "chip", "dot", "icon-sm", "icon-lg"]) num(k, parseInt(plain[k]));
num("icon-md", 18);

// Self-checks: a few resolved values must match what the design was drawn with.
const expect = { "color-accent-soft": ["#E7EDF2", "#242A31"], "color-bg": ["#E3E8ED", "#121518"], "color-focus-ring": ["#3367914D", "#8DB4DC4D"], "color-success-soft": ["#E4EFE9", "#1E2C28"], "color-border-control": ["#8E9297", "#75787F"] };
for (const [k, v] of Object.entries(expect)) {
  const got = pen[k].value.map((e) => e.value);
  if (got[0] !== v[0] || got[1] !== v[1]) throw new Error(`${k}: expected ${v}, got ${got}`);
}

const write = (p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };
write("src/css/tokens.css", tokensCss);
write("src/css/theme.css", themeCss);
write("design/tokens.json", JSON.stringify(pen, null, 2) + "\n");
console.log(`tokens: ${Object.keys(colors).length} colours, ${Object.keys(pen).length} Pencil variables`);
