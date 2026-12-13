import { describe, expect, it } from "vitest";
import { contrastRatio, formatColor, formatHex, formatHsl, formatRgb, hslToHsv, hsvToHsl, hsvToRgb, normalizeHex, parseColor, rgbToHsl, rgbToHsv } from "./color.js";
import { cleanColorText } from "./ColorField.js";
import { hsvFrom } from "./state.js";

const near = (a: object, b: object, d = 0.5) => {
  for (const k of Object.keys(b)) expect(Math.abs((a as Record<string, number>)[k]! - (b as Record<string, number>)[k]!), k).toBeLessThanOrEqual(d);
};

describe("color", () => {
  it("parses hex (3, 4, 6, 8 digits, with or without #), rgb(), hsl() in both syntaxes, transparent", () => {
    expect(parseColor("#336791")).toEqual({ r: 51, g: 103, b: 145, a: 1 });
    expect(parseColor("336791")).toEqual({ r: 51, g: 103, b: 145, a: 1 });
    expect(parseColor("#FFF")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("#0008")!.a).toBeCloseTo(0.5333, 3);
    expect(parseColor("#33679180")!.a).toBeCloseTo(0.502, 3);
    expect(parseColor("rgb(51, 103, 145)")).toEqual({ r: 51, g: 103, b: 145, a: 1 });
    expect(parseColor("rgba(51,103,145,.5)")).toEqual({ r: 51, g: 103, b: 145, a: 0.5 });
    expect(parseColor("rgb(51 103 145 / 50%)")).toEqual({ r: 51, g: 103, b: 145, a: 0.5 });
    expect(parseColor("rgb(100% 0% 0%)")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    near(parseColor("hsl(207, 48%, 38%)")!, { r: 50.4, g: 101.6, b: 143.4 }, 0.2);
    near(parseColor("hsl(0.5turn 100% 50%)")!, { r: 0, g: 255, b: 255 }, 0.5);
    expect(parseColor("transparent")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor("  #336791;  ")).toEqual({ r: 51, g: 103, b: 145, a: 1 });
    for (const bad of ["", "#12", "#12345", "rgb(1, 2)", "hsl(10%, 50%, 50%)", "rgb(10deg, 2, 3)", "red", "#gggggg"]) expect(parseColor(bad), bad).toBeNull();
  });

  it("formats hex (alpha only when not opaque), rgb(), hsl()", () => {
    const c = { r: 51, g: 103, b: 145, a: 1 };
    expect(formatHex(c)).toBe("#336791");
    expect(formatHex({ ...c, a: 0.5 })).toBe("#33679180");
    expect(formatHex(c, { alpha: true })).toBe("#336791ff");
    expect(formatHex({ ...c, a: 0.5 }, { alpha: false })).toBe("#336791");
    expect(formatRgb(c)).toBe("rgb(51, 103, 145)");
    expect(formatRgb({ ...c, a: 0.25 })).toBe("rgba(51, 103, 145, 0.25)");
    expect(formatHsl(c)).toBe("hsl(207, 48%, 38%)");
    expect(formatColor({ ...c, a: 0.5 }, "hsl")).toBe("hsla(207, 48%, 38%, 0.5)");
    expect(normalizeHex("RGB(255, 0, 0)")).toBe("#ff0000");
    expect(normalizeHex("nope")).toBeNull();
  });

  it("converts between rgb, hsv and hsl both ways", () => {
    const rgb = { r: 51, g: 103, b: 145, a: 1 };
    const hsv = rgbToHsv(rgb);
    near(hsv, { h: 206.8, s: 64.8, v: 56.9 }, 0.2);
    near(hsvToRgb(hsv), rgb, 0.001);
    const hsl = rgbToHsl(rgb);
    near(hsl, { h: 206.8, s: 48, l: 38.4 }, 0.2);
    near(hsvToHsl(hsv), hsl, 0.001);
    near(hslToHsv(hsl), hsv, 0.001);
    expect(rgbToHsv({ r: 0, g: 0, b: 0, a: 1 })).toEqual({ h: 0, s: 0, v: 0, a: 1 });
    near(hsvToRgb({ h: 360, s: 100, v: 100, a: 1 }), { r: 255, g: 0, b: 0 });
  });

  it("keeps the hue through grey and black (what the pickers hold while moving)", () => {
    const blue = hsvFrom("#336791");
    expect(hsvFrom("#000000", blue)).toMatchObject({ h: blue.h, s: blue.s, v: 0 });
    expect(hsvFrom("#808080", blue)).toMatchObject({ h: blue.h, s: 0 });
    expect(hsvFrom("not a colour", blue)).toBe(blue);
  });

  it("contrast ratio, and pasted CSS cleaned to its value", () => {
    expect(contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(21, 5);
    expect(contrastRatio({ r: 51, g: 103, b: 145, a: 1 }, { r: 255, g: 255, b: 255, a: 1 })).toBeGreaterThan(4.5);
    expect(cleanColorText("color: #FFF;")).toBe("#FFF");
    expect(cleanColorText("  background-color : rgb(1, 2, 3) !important; ")).toBe("rgb(1, 2, 3)");
    expect(cleanColorText('"#336791"')).toBe("#336791");
  });
});
