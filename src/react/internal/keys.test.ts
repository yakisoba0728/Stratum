import { describe, expect, it } from "vitest";
import { isKey } from "./keys";

describe("isKey", () => {
  it("matches the typed Latin letter, in either case", () => {
    expect(isKey({ key: "k", code: "KeyK" }, "k")).toBe(true);
    expect(isKey({ key: "K", code: "KeyK" }, "k")).toBe(true);
    expect(isKey({ key: "j", code: "KeyJ" }, "k")).toBe(false);
  });
  it("falls back to the physical key when a Hangul layout types a jamo", () => {
    expect(isKey({ key: "ㅏ", code: "KeyK" }, "k")).toBe(true);
    expect(isKey({ key: "ㅓ", code: "KeyJ" }, "j")).toBe(true);
    expect(isKey({ key: "ㄴ", code: "KeyS" }, "s")).toBe(true);
    expect(isKey({ key: "ㅏ", code: "KeyK" }, "j")).toBe(false);
  });
  it("keeps a remapped Latin layout's letter (Colemak's E on the K key is not K)", () => {
    expect(isKey({ key: "e", code: "KeyK" }, "k")).toBe(false);
  });
});
