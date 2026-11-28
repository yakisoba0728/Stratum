import { afterEach, describe, expect, it } from "vitest";
import { focusIsQuiet, returnFocus } from "./focus.js";

const button = (attach = true) => {
  const b = document.createElement("button");
  if (attach) document.body.append(b);
  return b;
};

describe("returnFocus", () => {
  afterEach(() => document.body.replaceChildren());

  it("focuses the target quietly", () => {
    const b = button();
    let quietWhileFocusing = false;
    b.addEventListener("focus", () => (quietWhileFocusing = focusIsQuiet()));
    expect(returnFocus(b)).toBe(true);
    expect(document.activeElement).toBe(b);
    expect(quietWhileFocusing).toBe(true);
    expect(focusIsQuiet()).toBe(false);
  });

  it("a detached target hands focus to the fallback instead of leaving it on body", () => {
    const gone = button(false);
    const fallback = button();
    expect(returnFocus(gone, fallback)).toBe(true);
    expect(document.activeElement).toBe(fallback);
    // The fallback may be computed lazily.
    fallback.blur();
    expect(returnFocus(gone, () => fallback)).toBe(true);
    expect(document.activeElement).toBe(fallback);
  });

  it("a target that can't take focus also falls back", () => {
    const disabled = button();
    disabled.disabled = true;
    const fallback = button();
    expect(returnFocus(disabled, fallback)).toBe(true);
    expect(document.activeElement).toBe(fallback);
  });

  it("returns false when nothing could take focus", () => {
    expect(returnFocus(null)).toBe(false);
    expect(returnFocus(button(false))).toBe(false);
    expect(returnFocus(button(false), button(false))).toBe(false);
    expect(returnFocus(undefined, () => null)).toBe(false);
  });
});
