import { afterEach, describe, expect, it } from "vitest";
import { place } from "./place.js";

afterEach(() => document.body.replaceChildren());

/** jsdom has no layout: a 100px-wide anchor at x 400–500 and a 200px-wide panel. */
function setup(dir?: "rtl") {
  const host = document.body.appendChild(document.createElement("div"));
  if (dir) host.dir = dir;
  const anchor = host.appendChild(document.createElement("button"));
  anchor.getBoundingClientRect = () => ({ left: 400, right: 500, top: 100, bottom: 132, width: 100, height: 32, x: 400, y: 100, toJSON() {} });
  const panel = host.appendChild(document.createElement("div"));
  Object.defineProperty(panel, "offsetWidth", { value: 200 });
  Object.defineProperty(panel, "scrollHeight", { value: 120 });
  return { anchor, panel };
}

describe("place", () => {
  it("aligns start to the anchor's left edge and end to its right edge in LTR", () => {
    const { anchor, panel } = setup();
    place(panel, anchor, "start", true);
    expect(panel.style.left).toBe("400px");
    expect(panel.style.transformOrigin).toBe("left top");
    place(panel, anchor, "end", true);
    expect(panel.style.left).toBe("300px");
    expect(panel.style.transformOrigin).toBe("right top");
  });

  it("mirrors in RTL: start is the anchor's right edge", () => {
    const { anchor, panel } = setup("rtl");
    place(panel, anchor, "start", true);
    expect(panel.style.left).toBe("300px");
    expect(panel.style.transformOrigin).toBe("right top");
    place(panel, anchor, "end", true);
    expect(panel.style.left).toBe("400px");
    expect(panel.style.transformOrigin).toBe("left top");
  });
});
