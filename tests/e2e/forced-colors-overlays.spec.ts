import { test, expect, type Page, type Locator, settled } from "./fixtures";

// Forced colours (Windows High Contrast): the system palette replaces every colour, fills become Canvas and box-shadows
// are dropped. Panels whose edge was a shadow ring, buttons whose shape was a fill, and highlights that were a tint or a
// box-shadow ring must still show. `emulateMedia({ forcedColors })` is Chromium-only, so nothing here is @cross.

test.beforeEach(async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "forced-colors emulation is Chromium-only");
  await page.emulateMedia({ forcedColors: "active" });
});

const TRANSPARENT = "rgba(0, 0, 0, 0)";

/** A system colour as the page resolves it (an element with forced-color-adjust: none keeps it as given). */
const system = (page: Page, name: string) =>
  page.evaluate((name) => {
    const el = document.createElement("div");
    el.style.cssText = `forced-color-adjust: none; color: ${name};`;
    document.body.append(el);
    const c = getComputedStyle(el).color;
    el.remove();
    return c;
  }, name);

const look = (loc: Locator) =>
  loc.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      borderWidth: parseFloat(s.borderTopWidth), borderStyle: s.borderTopStyle, borderColor: s.borderTopColor,
      background: s.backgroundColor, color: s.color, boxShadow: s.boxShadow,
      outlineStyle: s.outlineStyle, outlineWidth: parseFloat(s.outlineWidth), outlineColor: s.outlineColor,
    };
  });

/** A visible edge: a solid border of some width, in a colour that is neither transparent nor the element's own fill. */
async function expectEdge(loc: Locator) {
  const l = await look(loc);
  expect(l.borderWidth).toBeGreaterThan(0);
  expect(l.borderStyle).toBe("solid");
  expect(l.borderColor).not.toBe(TRANSPARENT);
  expect(l.borderColor).not.toBe(l.background);
}

/** The row the highlight is on: the system highlight fill with its text colour; `ring` (keyboard) adds an outline. */
async function expectHighlighted(page: Page, loc: Locator, { ring = false } = {}) {
  const l = await look(loc);
  expect(l.background).toBe(await system(page, "Highlight"));
  expect(l.color).toBe(await system(page, "HighlightText"));
  if (ring) {
    expect(l.outlineStyle).toBe("solid");
    expect(l.outlineWidth).toBeGreaterThan(0);
  }
}

test("the forced-colours media query is on and shadows are dropped", async ({ page }) => {
  await page.goto("/#popover");
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  await page.getByTestId("view").click();
  await expect.poll(() => page.getByTestId("view-popover").evaluate((el) => el.matches(":popover-open"))).toBe(true);
  expect((await look(page.getByTestId("view-popover"))).boxShadow).toBe("none");
});

test("an open popover has a visible edge", async ({ page }) => {
  await page.goto("/#popover");
  await page.getByTestId("view").click();
  await expect.poll(() => page.getByTestId("view-popover").evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  await expectEdge(page.getByTestId("view-popover"));
});

test("an open combobox list has a visible edge and the active option is highlighted, ringed while the keys drive it", async ({ page }) => {
  await page.goto("/#combobox");
  const input = page.getByTestId("city");
  await input.click();
  await input.press("ControlOrMeta+a");
  await page.keyboard.type("ㅈㅈ");
  const list = page.locator(".combobox-list:popover-open");
  await expect(list.locator("[role=option]")).toHaveCount(2);
  await page.keyboard.press("ArrowDown");
  const active = list.locator("[role=option][data-active]");
  await expect(active).toHaveText("제주");
  await settled(page);
  await expectEdge(list);
  await expectHighlighted(page, active, { ring: true });
});

test("an open dialog has a visible edge, its buttons too, and Tab shows the focus outline", async ({ page }) => {
  await page.goto("/#dialog");
  await page.getByTestId("open-confirm").click();
  const dialog = page.locator("dialog.dialog[open]");
  await expect(dialog).toBeVisible();
  await settled(page);
  await expectEdge(dialog);
  const buttons = dialog.locator(".btn");
  expect(await buttons.count()).toBeGreaterThan(0);
  for (const b of await buttons.all()) await expectEdge(b);
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    return { inside: !!el.closest("dialog"), visible: el.matches(":focus-visible"), style: s.outlineStyle, width: parseFloat(s.outlineWidth), color: s.outlineColor };
  });
  expect(focus.inside).toBe(true);
  expect(focus.visible).toBe(true);
  expect(focus.style).not.toBe("none");
  expect(focus.width).toBeGreaterThan(0);
  expect(focus.color).not.toBe(TRANSPARENT);
});

test("the tooltip bubble has a visible edge, and so does its icon button", async ({ page }) => {
  await page.goto("/#tooltip");
  await page.mouse.move(5, 400);
  const b = (await page.getByTestId("bold").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect.poll(() => page.evaluate(() => !!document.getElementById("st-tooltip")?.matches(":popover-open")), { timeout: 1500 }).toBe(true);
  await settled(page);
  await expectEdge(page.locator("#st-tooltip"));
  await expectEdge(page.getByTestId("bold"));
});

test("every button variant has a visible edge; a disabled one is GrayText", async ({ page }) => {
  await page.goto("/#button");
  const buttons = page.locator("main :is(.btn, .icon-btn)");
  expect(await buttons.count()).toBeGreaterThanOrEqual(13);
  for (const b of await buttons.all()) await expectEdge(b);
  const gray = await system(page, "GrayText");
  const disabled = page.locator("main .btn:disabled").first();
  expect((await look(disabled)).color).toBe(gray);
  expect((await look(disabled)).borderColor).toBe(gray);
});

test("keyboard focus on a button shows an outline", async ({ page }) => {
  await page.goto("/#button");
  const primary = page.getByTestId("primary-md");
  await primary.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(primary).toBeFocused();
  expect(await primary.evaluate((el) => el.matches(":focus-visible"))).toBe(true);
  const l = await look(primary);
  expect(l.outlineStyle).toBe("solid");
  expect(l.outlineWidth).toBeGreaterThan(0);
  expect(l.outlineColor).not.toBe(TRANSPARENT);
});

test("menu: the panel has an edge, the keyboard's row is highlighted and ringed, the pointer's only highlighted", async ({ page }) => {
  await page.goto("/#menu");
  await page.getByTestId("row-2").focus();
  await page.keyboard.press("ArrowDown");
  const menu = page.getByTestId("row-menu-2");
  await expect.poll(() => menu.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  await expectEdge(menu);
  const current = menu.locator(".menu-item[data-current]");
  await expect(current).toHaveCount(1);
  await expect(current).toBeFocused();
  await expectHighlighted(page, current, { ring: true });
  // The disabled row reads GrayText.
  expect((await look(menu.locator(".menu-item:disabled"))).color).toBe(await system(page, "GrayText"));
  // A row under the pointer takes the highlight without the keyboard ring.
  const last = menu.locator(".menu-item:not(:disabled)").last();
  await last.hover();
  await expect(last).toHaveAttribute("data-current", "");
  await settled(page); // the row's fill eases in
  await expectHighlighted(page, last);
  expect((await look(last)).outlineStyle).toBe("none");
});

test("Select: the panel has an edge and the keyboard's option is highlighted and ringed", async ({ page }) => {
  await page.goto("/#form");
  const trigger = page.getByTestId("visibility");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  const list = page.locator(".select-list:popover-open");
  await expect(list).toHaveCount(1);
  await page.keyboard.press("Home");
  const first = list.locator("[role=option]").first();
  await expect(first).toHaveAttribute("data-active", "");
  await settled(page);
  await expectEdge(list);
  await expectHighlighted(page, first, { ring: true });
});

test("CommandPalette: the panel has an edge and the selected item is highlighted and ringed", async ({ page }) => {
  await page.goto("/#commandpalette");
  await page.getByTestId("open").focus();
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.locator("dialog.command-palette[open]");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const selected = dialog.locator("[role=option][aria-selected=true]");
  await expect(selected).toHaveCount(1);
  await settled(page);
  await expectEdge(dialog);
  await expectHighlighted(page, selected, { ring: true });
});

test("surfaces: an alert has an edge, a separator and a key cap still show", async ({ page }) => {
  await page.goto("/#display");
  await expectEdge(page.getByTestId("alert-info"));
  const canvas = await system(page, "Canvas");
  const sep = await look(page.getByTestId("sep-horizontal"));
  expect(sep.background).not.toBe(TRANSPARENT);
  expect(sep.background).not.toBe(canvas);
  const cap = await look(page.getByTestId("kbd-mod-k").locator(".kbd").first());
  expect(cap.outlineStyle).toBe("solid");
  expect(cap.outlineColor).not.toBe(TRANSPARENT);
});

test("the normal look is untouched: no border on panels and buttons, the shadow ring stays", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "none" });
  await page.goto("/#popover");
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(false);
  await page.getByTestId("view").click();
  await expect.poll(() => page.getByTestId("view-popover").evaluate((el) => el.matches(":popover-open"))).toBe(true);
  const p = await look(page.getByTestId("view-popover"));
  expect(p.borderWidth).toBe(0);
  expect(p.boxShadow).not.toBe("none");
  await page.goto("/#button");
  expect((await look(page.getByTestId("primary-md"))).borderWidth).toBe(0);
});
