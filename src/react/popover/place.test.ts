import { afterEach, describe, expect, it } from "vitest";
import { ARROW, layout, place, viewport } from "./place.js";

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

  it("keeps inside the visible viewport: a classic scrollbar (innerWidth counts it) is left out", () => {
    // A 1024px window with a 17px root scrollbar: what can be seen ends at clientWidth 1007.
    const root = document.documentElement;
    Object.defineProperty(root, "clientWidth", { configurable: true, get: () => innerWidth - 17 });
    Object.defineProperty(root, "clientHeight", { configurable: true, get: () => innerHeight - 17 });
    try {
      expect(viewport()).toEqual({ w: innerWidth - 17, h: innerHeight - 17 });
      const { anchor, panel } = setup();
      // An icon button at the far right of a header, as a tooltip or a start-aligned menu sees it.
      const right = innerWidth - 32;
      anchor.getBoundingClientRect = () => ({ left: right - 32, right, top: 10, bottom: 42, width: 32, height: 32, x: right - 32, y: 10, toJSON() {} });
      place(panel, anchor, { align: "start" }, true);
      expect(parseFloat(panel.style.left) + 200).toBe(innerWidth - 17 - 8);
    } finally {
      delete (root as { clientWidth?: number }).clientWidth;
      delete (root as { clientHeight?: number }).clientHeight;
    }
    // Without layout (jsdom) the root reports 0: the window's inner size.
    expect(viewport()).toEqual({ w: innerWidth, h: innerHeight });
  });
});

/** A box at x 400–500, y 300–332 in a 1000 × 800 viewport, unless given. */
const box = (left = 400, top = 300, width = 100, height = 32) => ({ left, top, width, height, right: left + width, bottom: top + height });
const view = { w: 1000, h: 800 };
const size = { w: 200, h: 120 };
// The default gap (GAP in place.ts), read rather than restated.
const gap = layout(box(), size, { view }).y - box().bottom;

describe("place on a closed panel (measured on a hidden clone)", () => {
  /** jsdom has no layout: a clone is 420px wide under [data-wide] (as a --popover-w set there would make it), else
   * 300px, and has no box at all under [hidden]. Where each clone was measured is kept. */
  function measured() {
    const seen: { inWide: boolean; box: CSSStyleDeclaration | undefined }[] = [];
    const size = (el: HTMLElement, w: number) => {
      if (!el.classList.contains("panel") || el.closest("[hidden]")) return 0;
      if (w === 420) seen.push({ inWide: !!el.closest("[data-wide]"), box: el.parentElement?.style });
      return el.closest("[data-wide]") ? w : 300;
    };
    const proto = HTMLElement.prototype;
    const w = Object.getOwnPropertyDescriptor(proto, "offsetWidth")!, h = Object.getOwnPropertyDescriptor(proto, "offsetHeight")!;
    Object.defineProperty(proto, "offsetWidth", { configurable: true, get() { return size(this, 420); } });
    Object.defineProperty(proto, "offsetHeight", { configurable: true, get() { return size(this, 0) && 120; } });
    return { seen, restore: () => { Object.defineProperty(proto, "offsetWidth", w); Object.defineProperty(proto, "offsetHeight", h); } };
  }
  function setup(attr: "data-wide" | "hidden") {
    const host = document.body.appendChild(document.createElement("div"));
    host.setAttribute(attr, "");
    const anchor = document.body.appendChild(document.createElement("button"));
    anchor.getBoundingClientRect = () => ({ left: 400, right: 500, top: 100, bottom: 132, width: 100, height: 32, x: 400, y: 100, toJSON() {} });
    const panel = host.appendChild(document.createElement("div"));
    panel.className = "panel";
    panel.setAttribute("popover", "auto");
    return { anchor, panel, host };
  }

  it("measures it beside the panel, so what it inherits there (a width set on a wrapper) counts on the first open", () => {
    const m = measured();
    try {
      const { anchor, panel, host } = setup("data-wide");
      place(panel, anchor, "end");
      // End-aligned: its right edge on the anchor's, at the width it has there (not the 300px it would have elsewhere).
      expect(panel.style.left).toBe("80px");
      expect(m.seen.map((s) => s.inWide)).toEqual([true]);
      // Inside a box that stands in for the viewport (an ancestor's transform can't cap its width) and scrolls nothing.
      const box = m.seen[0]!.box!;
      expect([box.position, box.width, box.height, box.contain, box.visibility]).toEqual(["fixed", `${innerWidth}px`, "0px", "layout paint", "hidden"]);
      expect(host.children).toHaveLength(1);
      expect(document.querySelectorAll(".panel")).toHaveLength(1);
    } finally {
      m.restore();
    }
  });

  it("in a hidden subtree (no box there) it is measured at the end of the body instead", () => {
    const m = measured();
    try {
      const { anchor, panel } = setup("hidden");
      place(panel, anchor, "end");
      expect(panel.style.left).toBe("200px");
      expect(document.querySelectorAll(".panel")).toHaveLength(1);
    } finally {
      m.restore();
    }
  });
});

describe("layout", () => {
  it("defaults to below, start-aligned, a small gap away, growing from the corner nearest the anchor", () => {
    expect(layout(box(), size, { view })).toEqual({ side: "bottom", x: 400, y: 332 + gap, bottom: 800 - 300 + gap, maxHeight: 800 - 332 - 8 - gap, arrow: 50, origin: "left top" });
  });

  it("flips to the other side when the preferred one lacks room, and keeps the side with more room when neither fits", () => {
    expect(layout(box(400, 700), size, { view }).side).toBe("top");
    expect(layout(box(400, 50), size, { view, side: "top" }).side).toBe("bottom");
    // 150px of room above, 94 below, 200 needed: the roomier side, its height capped to that room.
    const tight = layout(box(400, 162), { w: 200, h: 200 }, { view: { w: 1000, h: 300 }, sideOffset: 4 });
    expect([tight.side, tight.maxHeight]).toEqual(["top", 150]);
    expect(layout(box(900, 300), size, { view, side: "right" }).side).toBe("left");
    expect(layout(box(50, 300), size, { view, side: "left" }).side).toBe("right");
  });

  it("on the top side it hangs from its bottom edge", () => {
    const l = layout(box(), size, { view, side: "top" });
    expect([l.side, l.y, l.bottom, l.origin]).toEqual(["top", 300 - gap - 120, 800 - 300 + gap, "left bottom"]);
  });

  it("start/end sides mirror in RTL; left/right don't", () => {
    expect(layout(box(), size, { view, side: "end" }).side).toBe("right");
    expect(layout(box(), size, { view, side: "end", rtl: true }).side).toBe("left");
    expect(layout(box(), size, { view, side: "start" }).side).toBe("left");
    expect(layout(box(), size, { view, side: "start", rtl: true }).side).toBe("right");
    expect(layout(box(), size, { view, side: "right", rtl: true }).side).toBe("right");
  });

  it("aligns start, centre or end along a top or bottom edge, mirrored in RTL", () => {
    expect(layout(box(), size, { view, align: "start" }).x).toBe(400);
    expect(layout(box(), size, { view, align: "center" }).x).toBe(350);
    expect(layout(box(), size, { view, align: "end" }).x).toBe(300);
    expect(layout(box(), size, { view, align: "start", rtl: true }).x).toBe(300);
    expect(layout(box(), size, { view, align: "end", rtl: true }).x).toBe(400);
    expect(layout(box(), size, { view, align: "center" }).origin).toBe("100px top");
  });

  it("alignOffset moves it into the anchor from the aligned edge (toward the end when centred)", () => {
    expect(layout(box(), size, { view, align: "start", alignOffset: 10 }).x).toBe(410);
    expect(layout(box(), size, { view, align: "end", alignOffset: 10 }).x).toBe(290);
    expect(layout(box(), size, { view, align: "center", alignOffset: 10 }).x).toBe(360);
    expect(layout(box(), size, { view, align: "start", alignOffset: 10, rtl: true }).x).toBe(290);
    expect(layout(box(), size, { view, align: "center", alignOffset: 10, rtl: true }).x).toBe(340);
  });

  it("beside the anchor it aligns down the block axis (not mirrored), sideOffset away", () => {
    const right = layout(box(), size, { view, side: "right", sideOffset: 10 });
    expect([right.x, right.y, right.origin, right.maxHeight]).toEqual([510, 300, "left top", 784]);
    const left = layout(box(), size, { view, side: "left", align: "end", rtl: true });
    expect([left.x, left.y, left.origin]).toEqual([400 - gap - 200, 332 - 120, "right bottom"]);
    // Centred, 6px down: it grows from the anchor's centre, 54px down its edge.
    const mid = layout(box(), size, { view, side: "end", align: "center", alignOffset: 6 });
    expect([mid.y, mid.origin]).toEqual([316 - 60 + 6, "left 54px"]);
  });

  it("shifts to stay 8px inside the viewport", () => {
    expect(layout(box(10), size, { view, align: "end" }).x).toBe(8);
    expect(layout(box(950), size, { view }).x).toBe(1000 - 200 - 8);
    expect(layout(box(400, 5, 100, 20), size, { view, side: "right" }).y).toBe(8);
    expect(layout(box(400, 780, 100, 20), size, { view, side: "right" }).y).toBe(800 - 8 - 120);
    // Neither side has room for it: it stays inside rather than off screen.
    expect(layout(box(100, 300, 800), { w: 300, h: 120 }, { view, side: "right" }).x).toBe(1000 - 300 - 8);
  });

  it("an arrow adds its length to the gap, points at the anchor's centre and is kept clear of the corners", () => {
    const l = layout(box(), size, { view, arrow: true, arrowPad: 14 });
    expect([l.y, l.arrow, l.origin]).toEqual([332 + gap + ARROW, 50, "50px top"]);
    // The panel shifted away from an anchor at the viewport's edge: the arrow stops at the corner's padding.
    const edge = layout(box(0, 300, 10), size, { view, arrow: true, arrowPad: 14, align: "center" });
    expect([edge.x, edge.arrow, edge.origin]).toEqual([8, 14, "14px top"]);
    const side = layout(box(), size, { view, side: "left", arrow: true, arrowPad: 14, sideOffset: 0 });
    expect([side.x, side.arrow, side.origin]).toEqual([400 - ARROW - 200, 16, "right 16px"]);
  });
});

describe("place with options", () => {
  it("takes { side, align } and reports the final placement as data attributes", () => {
    const { anchor, panel } = setup();
    expect(place(panel, anchor, { side: "end", align: "center" }, true)).toBe("right");
    expect([panel.dataset.side, panel.dataset.align, panel.style.left, panel.style.top, panel.style.bottom]).toEqual(["right", "center", `${500 + gap}px`, "56px", ""]);
    expect(panel.style.getPropertyValue("--available-height")).toBe(`${innerHeight - 16}px`);
    place(panel, anchor, "end", true);
    expect([panel.dataset.side, panel.dataset.align, panel.style.left, panel.style.top]).toEqual(["bottom", "end", "300px", `${132 + gap}px`]);
  });

  it("an older Align string places like { align }", () => {
    const a = setup(), b = setup();
    place(a.panel, a.anchor, "end", true);
    place(b.panel, b.anchor, { align: "end" }, true);
    expect(a.panel.style.cssText).toBe(b.panel.style.cssText);
  });

  it("moves its arrow to point at the anchor's centre", () => {
    const { anchor, panel } = setup();
    const tip = panel.appendChild(document.createElement("span"));
    tip.className = "popover-arrow";
    panel.setAttribute("data-arrow", "");
    place(panel, anchor, { align: "start", arrow: true }, true);
    expect([tip.style.left, tip.style.top, panel.style.top, panel.style.transformOrigin]).toEqual(["50px", "", `${132 + gap + ARROW}px`, "50px top"]);
    place(panel, anchor, { side: "start", arrow: true }, true);
    expect([tip.style.left, tip.style.top, panel.dataset.side]).toEqual(["", "16px", "left"]);
  });
});
