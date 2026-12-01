import { afterEach, describe, expect, it } from "vitest";
import { focusIsQuiet, focusMarked, returnFocus } from "./focus.js";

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

describe("focusMarked", () => {
  afterEach(() => document.body.replaceChildren());

  it("passes over a marked control that can't take focus and focuses the next one", () => {
    const root = document.createElement("div");
    const hidden = document.createElement("div");
    hidden.hidden = true;
    const inHidden = button(false), disabled = button(false), mine = button(false);
    inHidden.dataset.autofocus = disabled.dataset.autofocus = mine.dataset.autofocus = "";
    disabled.disabled = true;
    hidden.append(inHidden);
    root.append(hidden, disabled, mine);
    document.body.append(root);
    expect(focusMarked(root)).toBe(true);
    expect(document.activeElement).toBe(mine);
  });

  it("returns false when nothing marked could take focus", () => {
    const root = document.createElement("div");
    const b = button(false);
    b.dataset.autofocus = "";
    b.disabled = true;
    root.append(b, button(false));
    document.body.append(root);
    expect(focusMarked(root)).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});
