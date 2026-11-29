import { afterEach, describe, expect, it } from "vitest";
import { inlineStep, isRtl } from "./direction.js";

afterEach(() => {
  document.documentElement.removeAttribute("dir");
  document.body.replaceChildren();
});

describe("direction", () => {
  it("reads the computed direction, inherited from a dir attribute above", () => {
    const el = document.body.appendChild(document.createElement("div"));
    expect(isRtl(el)).toBe(false);
    document.documentElement.dir = "rtl";
    expect(isRtl(el)).toBe(true);
    el.dir = "ltr";
    expect(isRtl(el)).toBe(false);
    expect(isRtl(null)).toBe(false);
  });

  it("mirrors ArrowLeft/ArrowRight in RTL and ignores other keys", () => {
    const el = document.body.appendChild(document.createElement("div"));
    expect([inlineStep("ArrowRight", el), inlineStep("ArrowLeft", el), inlineStep("ArrowUp", el)]).toEqual([1, -1, 0]);
    el.dir = "rtl";
    expect([inlineStep("ArrowRight", el), inlineStep("ArrowLeft", el), inlineStep("Home", el)]).toEqual([-1, 1, 0]);
  });
});
