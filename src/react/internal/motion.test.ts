import { afterEach, describe, expect, it } from "vitest";
import { duration, ms, toMs } from "./motion.js";

// Minified CSS writes 320ms as .32s: every token read must land on the same number of ms.
describe("CSS time tokens", () => {
  afterEach(() => {
    document.documentElement.style.removeProperty("--dur-slow");
    delete document.documentElement.dataset.motion;
  });

  it("toMs reads ms, s and bare numbers", () => {
    expect(toMs("320ms")).toBe(320);
    expect(toMs(".32s")).toBe(320);
    expect(toMs(" 0.32s ")).toBe(320);
    expect(toMs("1.5s")).toBe(1500);
    expect(toMs("180")).toBe(180);
    expect(toMs("")).toBe(0);
  });

  it("duration and ms agree whichever unit the token is written in", () => {
    for (const v of ["320ms", ".32s"]) {
      document.documentElement.style.setProperty("--dur-slow", v);
      expect(duration("--dur-slow")).toBe(320);
      expect(ms("--dur-slow")).toBe(320);
    }
    document.documentElement.dataset.motion = "reduce";
    expect(duration("--dur-slow")).toBe(0);
    expect(ms("--dur-slow")).toBe(320);
  });
});
