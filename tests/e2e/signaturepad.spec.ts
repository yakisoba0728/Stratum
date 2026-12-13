import { test, expect, type Page, type Locator } from "./fixtures";
import AxeBuilder from "./axe";

// SignaturePad (playground/pages/signaturepad.tsx): drawing with a real mouse, the pixel ratio, resizing, undo and clear
// by key, a required SVG signature in a form with a reset, the dark-mode ink, axe.

test.beforeEach(async ({ page }) => {
  await page.goto("/#signaturepad");
  await page.evaluate(() => document.fonts.ready);
});

const surface = (page: Page, id: string) => page.getByTestId(id).locator(".signature-pad");
/** Draws a zigzag across the pad with the mouse. */
async function sign(page: Page, pad: Locator, from = 0.15, to = 0.8) {
  await pad.scrollIntoViewIfNeeded(); // page.mouse only reaches what is on screen (the lower pads start below the fold)
  // …and the pointer must land on the pad itself, or a "no ink" check (disabled) would pass for the wrong reason.
  expect(await pad.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
  const b = (await pad.boundingBox())!;
  await page.mouse.move(b.x + b.width * from, b.y + b.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + b.width * (from + ((to - from) * i) / 8), b.y + b.height * (i % 2 ? 0.35 : 0.65), { steps: 3 });
  await page.mouse.up();
}
/** How many canvas pixels have ink, and the mean colour of those. */
const ink = (page: Page, id: string) =>
  page.getByTestId(id).locator("canvas").evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let n = 0, r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 128) { n++; r += d[i]!; g += d[i + 1]!; b += d[i + 2]!; }
    return { n, light: n ? (r + g + b) / (3 * n) : 0 };
  });

test("drawing with the mouse puts ink down and gives a PNG data URL @cross", async ({ page }) => {
  const pad = surface(page, "delivery");
  await expect(pad).toHaveAccessibleDescription(/서명 없음/);
  await sign(page, pad);
  expect((await ink(page, "delivery")).n).toBeGreaterThan(300);
  await expect(page.getByTestId("delivery-url")).toContainText("data:image/png;base64");
  await expect(pad).toHaveAccessibleDescription(/서명함, 획 1개/);
  // The exported image loads (and is black ink on transparent, whatever the theme).
  await expect.poll(() => page.getByTestId("delivery-img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
});

test.describe("at a pixel ratio of 2", () => {
  test.use({ deviceScaleFactor: 2 });
  test("the canvas has two device pixels per CSS pixel; a resize keeps the strokes, scaled @cross", async ({ page }) => {
    const canvas = page.getByTestId("delivery").locator("canvas");
    const w = await canvas.evaluate((c: HTMLCanvasElement) => [c.width, c.clientWidth]);
    expect(w[0]).toBe(w[1]! * 2);
    await sign(page, surface(page, "delivery"));
    const before = await ink(page, "delivery");
    await page.setViewportSize({ width: 420, height: 900 });
    // Wait for the backing store, not just the CSS box: the box shrinks first, the canvas is re-sized (and redrawn)
    // when the ResizeObserver reports, and reading ink in between counts the old, unscaled pixels.
    await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => (c.width === c.clientWidth * 2 ? c.clientWidth : 1e9))).toBeLessThan(w[1]!);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const after = await ink(page, "delivery");
    expect(after.n).toBeGreaterThan(before.n * 0.2);
    expect(after.n).toBeLessThan(before.n);
  });
});

test("keyboard: Tab reaches the pad; Ctrl+Z undoes the last stroke, Delete clears @cross", async ({ page }) => {
  const pad = surface(page, "delivery");
  await sign(page, pad, 0.1, 0.4);
  await sign(page, pad, 0.5, 0.9);
  await expect(pad).toHaveAccessibleDescription(/획 2개/);
  await pad.focus();
  await expect(pad).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(pad).toHaveAccessibleDescription(/획 1개/);
  await page.keyboard.press("Delete");
  await expect(pad).toHaveAccessibleDescription(/서명 없음/);
  expect((await ink(page, "delivery")).n).toBe(0);
  await expect(page.getByTestId("delivery-url")).toHaveText("아직 서명 없음");
});

test("required in a form: an empty submit shows the Field's error on the pad; a signature goes with the form as SVG; reset clears @cross", async ({ page }) => {
  const pad = page.getByRole("img", { name: "계약자 서명" });
  await page.getByTestId("submit").click();
  await expect(pad).toBeFocused();
  await expect(pad).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("sent")).toHaveText("아직 보내지 않음");
  await sign(page, pad);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("sent")).toHaveText("보냄: data:image/svg+xml;charset…"); // the demo shows the first 26 characters
  await page.getByTestId("reset").click();
  await expect(pad).toHaveAccessibleDescription(/서명 없음/);
  // The keyboard alternative is a real field.
  await page.getByRole("textbox", { name: "서명을 그릴 수 없다면 이름을 입력하세요" }).fill("김서명");
});

test("disabled: no ink, not focusable @cross", async ({ page }) => {
  const pad = surface(page, "disabled");
  await sign(page, pad);
  expect((await ink(page, "disabled")).n).toBe(0);
  await expect(pad).toHaveAttribute("tabindex", "-1");
});

test("the pad's ink is the text colour: dark on light, light on dark @cross", async ({ page }) => {
  await sign(page, surface(page, "delivery"));
  expect((await ink(page, "delivery")).light).toBeLessThan(100);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(async () => (await ink(page, "delivery")).light).toBeGreaterThan(150);
});

test("no axe violations, signed and with the error shown @chromium", async ({ page }) => {
  await sign(page, surface(page, "delivery"));
  await page.getByTestId("submit").click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
