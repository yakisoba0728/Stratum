// The one token source. Writes:
//   src/css/tokens.css  — every token on :root (plain CSS, no Tailwind needed)
//   src/css/utilities.css — Stratum's own utility classes (Tailwind-like names, token values; no Tailwind needed)
//   design/tokens.json  — resolved hex per theme, for Pencil `SetVariables(...)`
// Colours keep their light-dark()/color-mix() formulas in CSS, so overriding --color-accent re-derives the palette.
// Run: npm run tokens
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------- colours ----------
// A value is a [light, dark] pair of literals, or a mix: { mix: [a, b, share of b], space? }; the share may be a
// [light, dark] pair too.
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
  // Light #a15b00: #a35c00 read 4.47:1 on --color-bg, where a field's warning help and count sit. Checked below.
  warning: pair("#a15b00", "#e3a548"),
  "warning-soft": mix("warning", "surface", 0.88),
  danger: pair("#b42335", "#f07c86"),
  "danger-text": pair("#ffffff", "#101214"),
  "danger-hover": mix("danger", ink, 0.1),
  "danger-active": mix("danger", ink, 0.2),
  "danger-soft": mix("danger", "surface", 0.9),
  bg: mix("accent", pair("#f6f7f9", "#0a0b0d"), 0.95, "oklab"),
  surface: pair("#ffffff", "#18191d"),
  "surface-raised": pair("#ffffff", "#1f2125"),
  "surface-1": mix("accent", pair("#f4f5f7", "#202226"), 0.98, "oklab"),
  "surface-2": mix("accent", pair("#ebedf0", "#282a2f"), 0.97, "oklab"),
  "surface-3": mix("accent", pair("#dfe2e6", "#33363c"), 0.97, "oklab"),
  line: pair("#10182817", "#ffffff1c"),
  hover: mix("text", "transparent", 0.94),
  text: pair("#1b1e23", "#e8e9eb"),
  "text-hint": pair("#5d636b", "#9da2aa"),
  "text-disabled": pair("#949aa2", "#686c73"),
  // Light 20%: at 30% it was 2.55:1 on --color-bg; controls drawn only by this colour (switch-off edge, slider
  // marks, checkbox and radio rims) need 3:1 (WCAG 1.4.11). Checked below for every page background.
  "border-control": mix("text-hint", "surface", [0.2, 0.3]),
  backdrop: pair("#10162038", "#000000b8"),
  "shadow-near": pair("#10182814", "#00000059"),
  "shadow-far": pair("#1018281a", "#00000080"),
  thumb: pair("#ffffff", "#40444c"),
  knob: pair("#ffffff", "#e8e9eb"),
  tooltip: pair("#24272d", "#3b3f46"),
  "tooltip-text": pair("#f4f5f7", "#eceef0"),
  "tooltip-hint": pair("#a9aeb6", "#b3b8c0"),
  "tooltip-kbd": pair("#3b3f46", "#4b5058"),
};
// ---------- neutral fills and the overlay ring ----------
// Translucent ink: a fill reads the same on the page, a card or a stage (an opaque surface-2 sat at ~1.01:1 on the light
// page background, so secondary buttons, grey badges and key caps vanished there). `fill` is a neutral chip, secondary
// button, key cap or count; `fill-strong` its hover and press; `accent-fill` the translucent accent wash (the current
// page, the keyboard's highlight). `line-overlay` rings a floating panel: the hairline fades into a dimmed dark page.
Object.assign(colors, {
  fill: mix("text", "transparent", [0.93, 0.9]),
  "fill-strong": mix("text", "transparent", [0.87, 0.84]),
  "accent-fill": mix("accent", "transparent", [0.9, 0.8]),
  "line-overlay": pair("#10182817", "#ffffff26"),
});

// ---------- everything else ----------
const fonts = {
  sans: '"Pretendard Variable", Pretendard, system-ui, -apple-system, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", Roboto, sans-serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, "D2Coding", monospace',
};
// size / line height. 12 is for marks that are not read as text; informative text is 13 or larger.
const text = { xs: [12, 18], sm: [13, 18], base: [14, 22], title: [18, 26], display: [24, 32] };
// Fluid sizes for landing pages: [size, line height, letter spacing]. The hero title grows with the viewport from 40px
// (at 400px wide) to 64px (at 1000px); a section heading from 28px to 40px; the lead paragraph from 18px to 20px.
const fluid = {
  hero: ["clamp(40px, 24px + 4vw, 64px)", "1.08", "-0.025em"],
  headline: ["clamp(28px, 20px + 2vw, 40px)", "1.2", "-0.02em"],
  lead: ["clamp(18px, 16px + 0.5vw, 20px)", "1.6", "0em"],
};
// xs: checkbox, key cap; sm: small controls, chips, list rows; md: controls; lg: cards, panels, dialogs.
const radius = { xs: 4, sm: 6, md: 8, lg: 12 };
// A heading step between body (14) and title (18): empty-state titles, section headings.
Object.assign(text, { md: [16, 24] });
const ease = {
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
  in: "cubic-bezier(0.5, 0, 0.75, 0)",
  emph: "cubic-bezier(0.05, 0.7, 0.1, 1)",
  spring: "cubic-bezier(0.34, 1.32, 0.64, 1)",
};
const shadow = {
  1: "0 1px 2px var(--color-shadow-near), 0 4px 16px -8px var(--color-shadow-far)",
  2: "0 0 0 1px var(--color-line-overlay), 0 2px 4px var(--color-shadow-near), 0 16px 40px -12px var(--color-shadow-far)",
};
// Plain custom properties (no utility class of their own).
const plain = {
  "dur-fast": "120ms", dur: "180ms", "dur-slow": "320ms",
  rise: "6px", drop: "12px", slide: "32px", "scale-from": "0.96", press: "0.96", stagger: "32ms", "reveal-delay": "150ms",
  "disabled-opacity": "0.45",
  "control-md": "40px", "control-sm": "34px", "control-xs": "28px", row: "48px", "row-head": "40px", tab: "40px",
  check: "18px", chip: "26px", dot: "8px", "icon-sm": "16px", icon: "18px", "icon-lg": "24px",
  nav: "240px", "nav-item": "38px", rail: "64px", header: "64px", "pane-header": "56px",
  "modal-w": "480px", "modal-w-lg": "560px", "menu-w": "220px", "toast-w": "420px", "peek-w": "540px",
  "drawer-w-sm": "320px", "drawer-w": "400px", "drawer-edge": "48px", "sheet-h-sm": "240px", "hovercard-w": "320px",
  "container-sm": "720px", "container-md": "960px", container: "1200px", "container-lg": "1440px", "reveal-stagger": "64ms",
  "z-raised": "1", "z-raised-over": "2", "z-sticky": "3", "z-sticky-over": "4", "z-pane": "20", "z-sheet": "26", "z-drawer-scrim": "29", "z-drawer": "30", "z-toast": "100",
};
// Reduced motion: nothing travels or scales.
const still = { rise: "0px", drop: "0px", slide: "0px", "scale-from": "1", press: "1", stagger: "0ms", "reveal-stagger": "0ms" };

// ---------- CSS emission ----------
const lit = (v) => (Array.isArray(v) ? (v[0] === v[1] ? v[0] : `light-dark(${v[0]}, ${v[1]})`) : v);
const operand = (o) => (o === "transparent" ? "transparent" : typeof o === "string" && colors[o] ? `var(--color-${o})` : lit(o));
const colorMix = (v, p) => `color-mix(in ${v.space}, ${operand(v.mix[0])}, ${operand(v.mix[1])} ${Math.round(p * 1000) / 10}%)`;
const colorCss = (v) => {
  if (!v.mix) return lit(v);
  const p = v.mix[2];
  return Array.isArray(p) && p[0] !== p[1] ? `light-dark(${colorMix(v, p[0])}, ${colorMix(v, p[1])})` : colorMix(v, Array.isArray(p) ? p[0] : p);
};

const decls = {
  colors: Object.entries(colors).map(([k, v]) => `--color-${k}: ${colorCss(v)};`),
  fonts: Object.entries(fonts).map(([k, v]) => `--font-${k}: ${v};`),
  text: Object.entries(text).flatMap(([k, [s, l]]) => [`--text-${k}: ${s}px;`, `--text-${k}--line-height: ${l}px;`])
    .concat(Object.entries(fluid).flatMap(([k, [s, l, t]]) => [`--text-${k}: ${s};`, `--text-${k}--line-height: ${l};`, `--text-${k}--tracking: ${t};`])),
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

// ---------- utility classes ----------
// Tailwind-like names, values from the tokens above. Static: every class is in the file (no build step, no purge).
// Spacing is a 4px grid: p-1 = 4px, p-2.5 = 10px. Responsive prefixes (sm: md: lg: min-width, max-sm: max-md: below)
// exist only for the layout set, so the file stays small.
const space = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16];
const sp = (n) => (n ? `${n * 4}px` : "0");
const esc = (c) => c.replace(/[.:/]/g, (m) => "\\" + m);
const u = {}; // class -> declarations
const add = (name, d) => (u[name] = d);
const spaceProps = { p: ["padding"], px: ["padding-inline"], py: ["padding-block"], pt: ["padding-top"], pr: ["padding-right"], pb: ["padding-bottom"], pl: ["padding-left"],
  ps: ["padding-inline-start"], pe: ["padding-inline-end"],
  m: ["margin"], mx: ["margin-inline"], my: ["margin-block"], mt: ["margin-top"], mr: ["margin-right"], mb: ["margin-bottom"], ml: ["margin-left"],
  ms: ["margin-inline-start"], me: ["margin-inline-end"],
  gap: ["gap"], "gap-x": ["column-gap"], "gap-y": ["row-gap"] };
// Later wins at equal specificity, so a narrower class comes after a broader one it overlaps (as in Tailwind): all sides,
// then an axis, then one side, each with its `-auto` (`m-auto mt-4` keeps the top at 4, `mx-4 ms-auto` pushes the
// start). Logical sides (ps/pe, ms/me: start and end of the line, so right to left mirrors them) come after the physical
// ones. Checked below.
for (const [k, props] of Object.entries(spaceProps)) {
  for (const n of space) add(`${k}-${n}`, props.map((pr) => `${pr}: ${sp(n)}`).join("; "));
  if (k[0] === "m") add(`${k}-auto`, props.map((pr) => `${pr}: auto`).join("; "));
}
const layout = {}; // the subset that also gets responsive variants
const lay = (name, d) => (add(name, d), (layout[name] = d));
for (const d of ["block", "inline-block", "inline", "flex", "inline-flex", "grid", "inline-grid", "contents"]) lay(d, `display: ${d}`);
lay("hidden", "display: none");
lay("flex-row", "flex-direction: row"); lay("flex-col", "flex-direction: column"); lay("flex-wrap", "flex-wrap: wrap");
lay("flex-1", "flex: 1 1 0%"); lay("flex-none", "flex: none"); lay("shrink-0", "flex-shrink: 0"); lay("grow", "flex-grow: 1");
// The shorthand before items-* and justify-items-*, so `place-items-center items-start` starts.
add("place-items-center", "place-items: center");
for (const [k, v] of Object.entries({ start: "flex-start", center: "center", end: "flex-end", baseline: "baseline", stretch: "stretch" })) lay(`items-${k}`, `align-items: ${v}`);
for (const [k, v] of Object.entries({ start: "flex-start", center: "center", end: "flex-end", between: "space-between" })) lay(`justify-${k}`, `justify-content: ${v}`);
for (const k of ["start", "center", "end", "stretch"]) lay(`self-${k}`, `align-self: ${k}`);
for (let n = 1; n <= 6; n++) lay(`grid-cols-${n}`, `grid-template-columns: repeat(${n}, minmax(0, 1fr))`);
lay("grid-cols-12", "grid-template-columns: repeat(12, minmax(0, 1fr))");
for (let n = 1; n <= 6; n++) lay(`col-span-${n}`, `grid-column: span ${n} / span ${n}`);
lay("col-span-full", "grid-column: 1 / -1");
add("content-start", "align-content: flex-start");
for (const k of ["start", "center", "end"]) add(`justify-self-${k}`, `justify-self: ${k}`);
for (const k of ["start", "center"]) add(`justify-items-${k}`, `justify-items: ${k}`);
for (const n of space) lay(`gap-${n}`, `gap: ${sp(n)}`);
for (const k of ["p", "px", "py"]) for (const n of [0, 2, 3, 4, 6, 8]) lay(`${k}-${n}`, spaceProps[k].map((pr) => `${pr}: ${sp(n)}`).join("; "));
// size-* (width and height) before the single-axis sizes.
for (const n of [4, 5, 6, 8, 10, 12]) add(`size-${n}`, `width: ${sp(n)}; height: ${sp(n)}`);
lay("w-full", "width: 100%"); lay("w-auto", "width: auto");
for (const k of ["left", "center", "right"]) lay(`text-${k}`, `text-align: ${k}`);
add("h-full", "height: 100%"); add("h-auto", "height: auto"); add("h-dvh", "height: 100dvh"); add("min-h-dvh", "min-height: 100dvh");
add("min-w-0", "min-width: 0"); add("min-h-0", "min-height: 0"); add("max-w-full", "max-width: 100%");
// Fixed sizes on the 4px grid (16–64px): icons, avatars, control and row heights.
for (const [k, pr] of Object.entries({ h: "height", w: "width", "min-h": "min-height", "min-w": "min-width" })) for (const n of [4, 5, 6, 8, 10, 11, 12, 14, 15, 16]) add(`${k}-${n}`, `${pr}: ${sp(n)}`);
for (const [k, v] of Object.entries({ xs: 320, sm: 384, md: 448, lg: 512, xl: 576, "2xl": 672, "3xl": 768, "4xl": 896, "5xl": 1024, "6xl": 1152, "7xl": 1280 })) add(`max-w-${k}`, `max-width: ${v}px`);
add("max-w-prose", "max-width: 65ch");
for (const [k, v] of Object.entries({ auto: "auto", square: "1 / 1", video: "16 / 9", "4/3": "4 / 3", "3/2": "3 / 2" })) add(`aspect-${k}`, `aspect-ratio: ${v}`);
for (const d of ["static", "relative", "absolute", "fixed", "sticky"]) add(d, `position: ${d}`);
add("inset-0", "inset: 0"); for (const k of ["top", "right", "bottom", "left"]) add(`${k}-0`, `${k}: 0`);
// truncate (overflow, text-overflow, white-space) before the classes that set one of those; overflow before -x and -y.
add("truncate", "overflow: hidden; text-overflow: ellipsis; white-space: nowrap");
for (const k of ["overflow", "overflow-x", "overflow-y"]) for (const d of ["auto", "hidden", "visible", "clip"]) add(`${k}-${d}`, `${k}: ${d}`);
for (const k of Object.keys(text)) add(`text-${k}`, `font-size: var(--text-${k}); line-height: var(--text-${k}--line-height)`);
for (const k of Object.keys(fluid)) add(`text-${k}`, `font-size: var(--text-${k}); line-height: var(--text-${k}--line-height); letter-spacing: var(--text-${k}--tracking)`);
add("text-balance", "text-wrap: balance"); add("text-pretty", "text-wrap: pretty");
for (const k of Object.keys(fonts)) add(`font-${k}`, `font-family: var(--font-${k})`);
for (const [k, v] of Object.entries({ normal: 400, medium: 500, semibold: 600, bold: 700 })) add(`font-${k}`, `font-weight: ${v}`);
add("tabular-nums", "font-variant-numeric: tabular-nums"); add("uppercase", "text-transform: uppercase");
add("tracking-wide", "letter-spacing: 0.025em"); add("tracking-wider", "letter-spacing: 0.05em");
add("leading-none", "line-height: 1"); add("leading-tight", "line-height: 1.25");
for (const n of [4, 5, 6, 7]) add(`leading-${n}`, `line-height: ${sp(n)}`);
// break-words is break-word, as in base.css: `anywhere` also counts its emergency breaks in the min-content width, so a
// flex or grid item shrinks to one syllable. wrap-anywhere is that, for a box that should shrink.
add("whitespace-nowrap", "white-space: nowrap"); add("break-words", "overflow-wrap: break-word"); add("wrap-anywhere", "overflow-wrap: anywhere"); add("no-underline", "text-decoration: none");
add("underline", "text-decoration-line: underline"); add("text-ellipsis", "text-overflow: ellipsis"); add("list-none", "list-style: none");
// A list with a class starts bare (reset.css); these bring the markers back.
add("list-disc", "list-style: disc"); add("list-decimal", "list-style: decimal");
// Border shorthands come before the colour classes: later wins at equal specificity, so `border border-accent` is accent.
const line = "1px solid var(--color-line)";
add("border", `border: ${line}`); add("border-0", "border-width: 0");
for (const [k, v] of Object.entries({ t: "top", r: "right", b: "bottom", l: "left" })) add(`border-${k}`, `border-${v}: ${line}`);
add("border-dashed", "border-style: dashed");
for (const k of Object.keys(colors)) { add(`text-${k}`, `color: var(--color-${k})`); add(`bg-${k}`, `background-color: var(--color-${k})`); add(`border-${k}`, `border-color: var(--color-${k})`); }
add("bg-transparent", "background-color: transparent");
add("divide-y", ""); // children rule, written below
add("ring", "box-shadow: 0 0 0 1px var(--color-line)");
for (const k of Object.keys(radius)) add(`rounded-${k}`, `border-radius: var(--radius-${k})`);
add("rounded-full", "border-radius: 9999px"); add("rounded-none", "border-radius: 0");
for (const k of Object.keys(shadow)) add(`shadow-${k}`, `box-shadow: var(--shadow-${k})`);
add("shadow-none", "box-shadow: none");
add("opacity-0", "opacity: 0"); add("opacity-100", "opacity: 1");
add("overscroll-contain", "overscroll-behavior: contain");
add("cursor-pointer", "cursor: pointer"); add("pointer-events-none", "pointer-events: none"); add("select-none", "user-select: none");
add("sr-only", "position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border-width: 0");
const rule = (sel, d) => `${sel} { ${d}; }\n`;
// Later wins at equal specificity, so the narrower query must come last on each side: min-* narrowest first, max-*
// widest first (below 640px both max-md and max-sm match, and max-sm must win). Checked below.
const media = { sm: "(min-width: 640px)", md: "(min-width: 768px)", lg: "(min-width: 1024px)", xl: "(min-width: 1280px)", "max-md": "(max-width: 767.98px)", "max-sm": "(max-width: 639.98px)" };
const utilitiesCss = banner +
  Object.entries(u).filter(([, d]) => d).map(([k, d]) => rule(`.${esc(k)}`, d)).join("") +
  rule(".divide-y > * + *", `border-top: ${line}`) +
  Object.entries(media).map(([bp, q]) => `@media ${q} {\n${Object.entries(layout).map(([k, d]) => "  " + rule(`.${esc(`${bp}:${k}`)}`, d)).join("")}}\n`).join("");
// Self-check: every colour token has its three utilities, and responsive classes are escaped.
for (const k of Object.keys(colors)) if (!utilitiesCss.includes(`.bg-${k} {`)) throw new Error(`missing .bg-${k}`);
if (!utilitiesCss.includes(".sm\\:grid-cols-2 {") || !utilitiesCss.includes(".xl\\:grid-cols-6 {") || !utilitiesCss.includes(".p-2\\.5 {")) throw new Error("utility escaping broke");
// Breakpoint order: each min-width wider than the one before it, then each max-width narrower than the one before it.
{
  const qs = [...utilitiesCss.matchAll(/@media \((min|max)-width: ([\d.]+)px\)/g)].map(([, side, px]) => ({ side, px: Number(px) }));
  const firstMax = qs.findIndex((q) => q.side === "max");
  const ok = qs.every((q, i) => i === 0 || (q.side === "min" ? qs[i - 1].side === "min" && q.px > qs[i - 1].px : qs[i - 1].side === "min" || q.px < qs[i - 1].px));
  if (!ok || firstMax < 0 || qs.slice(firstMax).some((q) => q.side === "min")) throw new Error(`breakpoint order: ${qs.map((q) => `${q.side}-${q.px}`).join(", ")}`);
}
// Order: a shorthand that resets the border colour or style must come before the classes that set them.
const at = (c) => utilitiesCss.indexOf(`\n.${c} {`);
for (const s of ["border", "border-t", "border-r", "border-b", "border-l", "border-0"]) for (const c of ["border-accent", "border-dashed"])
  if (!(at(s) >= 0 && at(s) < at(c))) throw new Error(`.${s} must come before .${c}`);
// A broader class before the narrower ones it overlaps (see the spacing loop).
const narrower = {
  "m-auto": ["mx-2", "my-auto", "mt-4", "mb-0", "ms-4", "me-auto"], "mx-auto": ["ms-4", "ml-2", "me-0"], "my-auto": ["mt-2", "mb-auto"],
  "m-4": ["mt-auto", "ms-auto"], "mx-4": ["ms-auto"], "p-4": ["px-2", "pt-0", "ps-0"], "px-4": ["ps-0", "pr-2"], "gap-4": ["gap-x-2", "gap-y-0"],
  "overflow-hidden": ["overflow-x-auto", "overflow-y-auto"], "overflow-auto": ["overflow-x-hidden", "overflow-y-clip"],
  truncate: ["overflow-visible", "overflow-x-auto", "whitespace-nowrap", "text-ellipsis"],
  "place-items-center": ["items-start", "justify-items-start"], "size-8": ["w-full", "h-auto", "w-4", "h-12"], "inset-0": ["top-0", "left-0"],
};
for (const [b, ns] of Object.entries(narrower)) for (const n of ns)
  if (!(at(b) >= 0 && at(b) < at(n))) throw new Error(`.${b} must come before .${n}`);
for (const c of ["list-none", "ms-auto", "me-auto", "ps-4", "me-2", "h-11", "w-15", "min-h-16", "min-w-4", "place-items-center", "justify-self-end", "justify-items-center", "content-start", "underline", "text-ellipsis", "overscroll-contain", "leading-7", "tracking-wider", "max-w-5xl", "max-w-7xl", "aspect-video", "aspect-4\\/3", "text-hero", "text-lead", "text-balance"])
  if (at(c) < 0) throw new Error(`missing .${c}`);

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
    const [a, b, share] = o.mix, p = Array.isArray(share) ? share[t] : share, A = resolve(a, t), B = resolve(b, t);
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
const expect = { "color-accent-soft": ["#E7EDF2", "#262C34"], "color-bg": ["#ECEFF4", "#0F1215"], "color-focus-ring": ["#3367914D", "#8DB4DC4D"], "color-success-soft": ["#E4EFE9", "#202D2A"], "color-border-control": ["#7D8289", "#757980"] };
for (const [k, v] of Object.entries(expect)) {
  const got = pen[k].value.map((e) => e.value);
  if (got[0] !== v[0] || got[1] !== v[1]) throw new Error(`${k}: expected ${v}, got ${got}`);
}
// Non-text contrast (WCAG 1.4.11): a control drawn only by --color-border-control must read 3:1 on every page background.
const luminance = (rgb) => { const [r, g, b] = rgb.map(toLin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a.rgb), luminance(b.rgb)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const t of [0, 1]) for (const bg of ["bg", "surface", "surface-1"]) {
  const r = contrast(resolve("border-control", t), resolve(bg, t));
  if (r < 3) throw new Error(`border-control on ${bg} (${t ? "dark" : "light"}): ${r.toFixed(2)}:1, needs 3:1`);
}
// Tone colours are also text (a field's help and count, code tokens): 4.5:1 on every page background.
for (const t of [0, 1]) for (const bg of ["bg", "surface", "surface-1"]) for (const fg of ["text-hint", "accent", "success", "warning", "danger"]) {
  const r = contrast(resolve(fg, t), resolve(bg, t));
  if (r < 4.5) throw new Error(`${fg} on ${bg} (${t ? "dark" : "light"}): ${r.toFixed(2)}:1, needs 4.5:1`);
}
// Text on a translucent fill (a key cap, a count, the current page) must read 4.5:1 wherever the fill lands.
const over = (top, under) => ({ rgb: top.rgb.map((v, i) => v * top.a + under.rgb[i] * (1 - top.a)), a: 1 });
for (const t of [0, 1]) for (const bg of ["bg", "surface", "surface-1"]) for (const [fg, fill] of [["text-hint", "fill"], ["accent", "accent-fill"]]) {
  const r = contrast(resolve(fg, t), over(resolve(fill, t), resolve(bg, t)));
  if (r < 4.5) throw new Error(`${fg} on ${fill} over ${bg} (${t ? "dark" : "light"}): ${r.toFixed(2)}:1, needs 4.5:1`);
}

const write = (p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };
write("src/css/tokens.css", tokensCss);
write("src/css/utilities.css", utilitiesCss);
write("design/tokens.json", JSON.stringify(pen, null, 2) + "\n");
console.log(`tokens: ${Object.keys(colors).length} colours, ${Object.keys(pen).length} Pencil variables, ${Object.keys(u).length} utilities`);
