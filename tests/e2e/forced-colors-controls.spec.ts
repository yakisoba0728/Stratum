import { test, expect, type Page, settled } from "./fixtures";

// Forced colours (Windows High Contrast): backgrounds become the system Canvas and box-shadows are dropped, so state
// drawn with fills or shadows disappears. Each control must show its state and focus with borders, outlines or system
// colours instead. Emulated by Chromium only (Playwright's forcedColors), so none of these run on the other engines.

test.beforeEach(async ({ page, browserName }) => {
  // Also out of the all-engines run: WebKit and Firefox can't emulate forced colours.
  test.skip(browserName !== "chromium", "forced-colors emulation is Chromium-only");
  await page.emulateMedia({ forcedColors: "active" });
});

/** One computed property of the first element matching `selector` (optionally of its pseudo-element). */
const css = (page: Page, selector: string, prop: string, pseudo = "") =>
  page.locator(selector).first().evaluate((el, [p, ps]) => getComputedStyle(el, ps || null).getPropertyValue(p), [prop, pseudo] as const);
/** A system colour as the page resolves it now (rgb()), for comparing with computed colours. */
const system = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = name;
    document.body.append(probe);
    const v = getComputedStyle(probe).color;
    probe.remove();
    return v;
  }, name);
/** The outline of the first match: style, width and colour. */
const outline = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor };
  });

async function open(page: Page, hash: string) {
  await page.goto(`/#${hash}`);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  // Highlight has to differ from the text colour, or "drawn in Highlight" would prove nothing.
  expect(await system(page, "Highlight")).not.toBe(await system(page, "CanvasText"));
}

test("switch: a real edge, and track and knob colours that follow on / off", async ({ page }) => {
  await open(page, "selection");
  const track = (id: string) => `label:has([data-testid="${id}"]) .switch-track`;
  const knob = (id: string) => `${track(id)} > .switch-knob`;
  const [highlight, highlightText, canvasText] = [await system(page, "Highlight"), await system(page, "HighlightText"), await system(page, "CanvasText")];

  // "weekly" starts off, "small" on.
  for (const id of ["weekly", "small"]) {
    expect(parseFloat(await css(page, track(id), "border-top-width"))).toBeGreaterThan(0);
    expect(await css(page, track(id), "border-top-style")).toBe("solid");
  }
  await expect.poll(() => css(page, knob("weekly"), "background-color")).toBe(canvasText);
  await expect.poll(() => css(page, track("small"), "background-color")).toBe(highlight);
  await expect.poll(() => css(page, knob("small"), "background-color")).toBe(highlightText);
  expect(await css(page, track("weekly"), "background-color")).not.toBe(highlight);

  // The knob still sits inside the edge at both ends.
  const inside = (id: string) => page.locator(knob(id)).evaluate((k) => {
    const a = k.getBoundingClientRect(), b = k.parentElement!.getBoundingClientRect();
    return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  });
  await settled(page);
  expect(await inside("weekly")).toBe(true);
  expect(await inside("small")).toBe(true);

  await page.getByTestId("weekly").click();
  await expect(page.getByTestId("weekly")).toBeChecked();
  await expect.poll(() => css(page, track("weekly"), "background-color")).toBe(highlight);
  await expect.poll(() => css(page, knob("weekly"), "background-color")).toBe(highlightText);
  await settled(page);
  expect(await inside("weekly")).toBe(true);
});

test("checkbox and radio: the checked state shows in Highlight", async ({ page }) => {
  await open(page, "selection");
  const highlight = await system(page, "Highlight");

  const checked = 'label:has([data-testid="dep"]) .check-box';
  await expect(page.getByTestId("dep")).toBeChecked();
  await expect.poll(() => css(page, checked, "background-color")).toBe(highlight);
  expect(await css(page, `${checked} > svg`, "stroke")).toBe(await system(page, "HighlightText"));
  await expect.poll(async () => Number(await css(page, `${checked} .check-tick`, "opacity"))).toBe(1);
  const unchecked = ".check:has(> .choice-input:not(:checked, :indeterminate, :disabled)) > .check-box";
  expect(await css(page, unchecked, "background-color")).not.toBe(highlight);

  const ring = ".radio:has(> .choice-input:checked) > .radio-ring";
  expect(await css(page, ring, "border-top-color")).toBe(highlight);
  expect(await css(page, ring, "background-color", "::after")).toBe(highlight);
  await expect.poll(async () => Number(await css(page, ring, "opacity", "::after"))).toBe(1);
});

test("checkbox, radio and switch: keyboard focus is an outline, and none rests on them", async ({ page }) => {
  await open(page, "selection");
  const track = 'label:has([data-testid="mail"]) .switch-track';
  // The resting ring is transparent normally; forced colours would paint it, so there is none until focus.
  expect((await outline(page, track)).style).toBe("none");
  expect((await outline(page, 'label:has([data-testid="dep"]) .check-box')).style).toBe("none");
  await page.getByTestId("mail").focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("mail")).toBeFocused();
  const ring = await outline(page, track);
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  // The ring's colour eases in (the outline transitions with the track): read it once it has settled.
  const highlight = await system(page, "Highlight");
  await expect.poll(async () => (await outline(page, track)).color).toBe(highlight);
});

test("tabs: the selected tab's underline and the segmented thumb are Highlight", async ({ page }) => {
  await open(page, "tabs");
  const highlight = await system(page, "Highlight");
  const list = '[data-testid="page-tabs"]';
  expect(await css(page, list, "background-color", "::after")).toBe(highlight);
  expect(parseFloat(await css(page, list, "width", "::after"))).toBeGreaterThan(0);
  expect(parseFloat(await css(page, list, "height", "::after"))).toBeGreaterThan(0);

  const seg = '[data-testid="view-seg"]';
  expect(await css(page, seg, "background-color", "::before")).toBe(highlight);
  expect(parseFloat(await css(page, seg, "width", "::before"))).toBeGreaterThan(0);
  expect(await css(page, `${seg} .segmented-item[aria-selected="true"], ${seg} .segmented-item[aria-pressed="true"]`, "color"))
    .toBe(await system(page, "HighlightText"));
});

test("pagination: the current page is Highlight", async ({ page }) => {
  await open(page, "pagination");
  const current = '[data-testid="short"] .pagination-item[aria-current="page"]';
  await expect(page.locator(current)).toHaveText("3");
  expect(await css(page, current, "background-color")).toBe(await system(page, "Highlight"));
  expect(await css(page, current, "color")).toBe(await system(page, "HighlightText"));
  const other = '[data-testid="short"] .pagination-page > .pagination-item:not([aria-current])';
  expect(await css(page, other, "background-color")).not.toBe(await system(page, "Highlight"));
});

test("app shell: the current item's highlight is a Highlight frame, and the search shows its edge and focus", async ({ page }) => {
  await open(page, "shell");
  const highlight = await system(page, "Highlight");
  const ind = ".nav-list > .nav-ind";
  await expect.poll(async () => Number(await css(page, ind, "opacity"))).toBe(1);
  await settled(page);
  expect(parseFloat(await css(page, ind, "border-top-width"))).toBeGreaterThan(0);
  expect(parseFloat(await css(page, ind, "border-left-width"))).toBeGreaterThanOrEqual(4);
  expect(await css(page, ind, "border-left-color")).toBe(highlight);
  expect(await css(page, ind, "border-top-style")).toBe("solid");
  // The frame sits on the current item.
  const [a, b] = await page.locator(".nav-list").evaluate((l) => {
    const r = (el: Element | null) => el!.getBoundingClientRect();
    return [r(l.querySelector(":scope > .nav-ind")), r(l.querySelector('.nav-item[aria-current="page"]'))].map((x) => ({ top: x.top, height: x.height }));
  });
  expect(Math.abs(a.top - b.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);

  const box = ".nav .nav-search-box";
  const rest = await outline(page, box);
  expect(rest.style).toBe("solid");
  expect(rest.width).toBeGreaterThan(0);
  await page.locator(".nav input[type=search]").focus();
  const ring = await outline(page, box);
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.color).toBe(highlight);
});

test("progress: the bar has an edge and its value shows in Highlight", async ({ page }) => {
  await open(page, "avatar");
  const bar = '[data-testid="upload"]';
  await expect(page.locator(bar)).toHaveAttribute("aria-valuenow", "40");
  await settled(page);
  expect((await outline(page, bar)).style).toBe("solid");
  expect(await css(page, `${bar} > .progress-bar`, "background-color")).toBe(await system(page, "Highlight"));
  // The part of the bar inside the track is the value.
  const shown = await page.locator(bar).evaluate((track) => {
    const t = track.getBoundingClientRect(), b = track.querySelector(".progress-bar")!.getBoundingClientRect();
    return (Math.min(b.right, t.right) - Math.max(b.left, t.left)) / t.width;
  });
  expect(shown).toBeCloseTo(0.4, 1);
  // The ring: a Highlight arc over a CanvasText track.
  const ring = '[data-testid="ring"]';
  expect(await css(page, `${ring} .progress-circle-bar`, "stroke")).toBe(await system(page, "Highlight"));
  expect(await css(page, `${ring} .progress-circle-track`, "stroke")).toBe(await system(page, "CanvasText"));
});

test("tag input: the chip focused from the keyboard has an outline", async ({ page }) => {
  await open(page, "taginput");
  const box = '.field:has([data-testid="labels"]) .tag-input';
  expect((await outline(page, `${box} .tag`)).style).toBe("solid"); // every chip has an edge
  await page.getByTestId("labels").click();
  await page.keyboard.press("ArrowLeft");
  const chip = `${box} .tag:has(> .tag-remove:focus-visible)`;
  await expect(page.locator(chip)).toHaveCount(1);
  const ring = await outline(page, chip);
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.color).toBe(await system(page, "Highlight"));
});

test("split view: the resize handle shows keyboard focus", async ({ page }) => {
  await open(page, "splitview");
  const inbox = "[data-testid=inbox]";
  await page.locator(`${inbox} [role=option]`).first().click();
  await expect(page.locator(`${inbox} .splitview-pane`)).toBeFocused();
  await settled(page);
  const handle = `${inbox} .splitview-handle`;
  // The edge between list and pane is a line at rest (the slot's shadow is gone).
  expect(await css(page, handle, "background-color", "::after")).toBe(await system(page, "CanvasText"));
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator(handle)).toBeFocused();
  const ring = await outline(page, handle);
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.color).toBe(await system(page, "Highlight"));
  await expect.poll(() => css(page, handle, "background-color", "::after")).toBe(await system(page, "Highlight"));
});
