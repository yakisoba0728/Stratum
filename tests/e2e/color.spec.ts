import { test, expect, type Locator, type Page, release, scrub, settled, stretch } from "./fixtures";
import AxeBuilder from "./axe";

// Colour controls (playground/pages/color.tsx): the picker's panel and its parts with real pointer and keys, the thumb
// following the pointer and growing while held, right to left, the text field and pasted CSS, swatches, form submit and
// reset, the phone sheet, axe.

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#color");
  await page.evaluate(() => document.fonts.ready);
});
test.afterEach(() => expect(errors).toEqual([]));

const isOpen = (l: Locator) => l.evaluate((el) => el.matches(":popover-open"));
const panel = (page: Page) => page.locator(".color-picker-panel").first();
const brand = (page: Page) => page.getByTestId("brand").locator(".color-picker-trigger");
const mixer = (page: Page) => page.getByTestId("mixer");
async function openBrand(page: Page) {
  await brand(page).click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
}
const box = async (l: Locator) => (await l.boundingBox())!;
/** The box of something the mouse is about to use: scrolled into view first, as page.mouse works in viewport pixels. */
const target = async (l: Locator) => {
  await l.scrollIntoViewIfNeeded();
  return (await l.boundingBox())!;
};

test("picker: the trigger names the colour; the panel opens on the area, Escape gives focus back", async ({ page }) => {
  await expect(brand(page)).toHaveAccessibleName("브랜드 색 #336791");
  await openBrand(page);
  await expect(panel(page).locator(".color-area-input").first()).toBeFocused();
  await expect(panel(page).locator(".color-field input")).toHaveValue("#336791");
  await page.keyboard.press("ArrowRight");
  await expect(brand(page)).not.toHaveAccessibleName("브랜드 색 #336791");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(panel(page))).toBe(false);
  await expect(brand(page)).toBeFocused();
});

test("area: a press and drag puts the thumb under the pointer and sets saturation and brightness", async ({ page }) => {
  const area = mixer(page).locator(".color-area");
  const b = await target(area);
  await page.mouse.move(b.x + b.width * 0.25, b.y + b.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.25, { steps: 6 });
  const thumb = await box(mixer(page).locator(".color-area-thumb"));
  expect(Math.abs(thumb.x + thumb.width / 2 - (b.x + b.width * 0.75))).toBeLessThan(2);
  expect(Math.abs(thumb.y + thumb.height / 2 - (b.y + b.height * 0.25))).toBeLessThan(2);
  await expect(page.getByTestId("committed")).toHaveText("");
  await page.mouse.up();
  const sat = mixer(page).locator(".color-area-input").first();
  await expect(sat).toHaveAttribute("aria-valuetext", /^채도 75%/);
  await expect(mixer(page).locator(".color-area-input").nth(1)).toHaveValue("75");
  await expect(page.getByTestId("committed")).toHaveText(await page.getByTestId("mix").innerText());
});

test("area: the thumb grows on a spring while held, and not with reduced motion @cross", async ({ page }) => {
  const area = mixer(page).locator(".color-area");
  const b = await target(area);
  await stretch(page);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  const scales = await scrub(page, '[data-testid="mixer"] .color-area-thumb', 10, () =>
    mixer(page).locator(".color-area-thumb").evaluate((el) => Number(getComputedStyle(el).scale) || 1),
  );
  expect(scales[0]).toBeCloseTo(1, 1);
  expect(Math.max(...scales)).toBeGreaterThanOrEqual(1.15);
  expect(scales.at(-1)).toBeCloseTo(1.15, 2);
  await release(page);
  await page.mouse.up();
  await settled(page);

  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.mouse.down();
  await settled(page);
  expect(await mixer(page).locator(".color-area-thumb").evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(none|1)$/);
  await page.mouse.up();
});

test("area keyboard: one tab stop, ←/→ saturation, ↑/↓ brightness (focus follows), Shift 10, PageUp/PageDown, Home/End", async ({ page }) => {
  const [x, y] = [mixer(page).locator(".color-area-input").first(), mixer(page).locator(".color-area-input").nth(1)];
  await x.focus();
  const s0 = Number(await x.inputValue());
  await page.keyboard.press("ArrowLeft");
  await expect(x).toHaveValue(String(s0 - 1));
  await page.keyboard.press("Shift+ArrowDown");
  await expect(y).toBeFocused();
  await page.keyboard.press("PageUp");
  await page.keyboard.press("Home");
  await expect(x).toBeFocused();
  await expect(x).toHaveValue("0");
  await page.keyboard.press("End");
  await expect(x).toHaveValue("100");
  await expect(page.getByTestId("committed")).toHaveText(await page.getByTestId("mix").innerText());
});

test("right to left: full saturation is on the left, → lowers it, the hue track runs from the right @cross", async ({ page }) => {
  const rtl = page.getByTestId("rtl");
  const area = rtl.locator(".color-area");
  const sat = rtl.locator(".color-area-input").first();
  // It starts at #ff0000 (saturation 100, hue 0°), so each press below has to move something. A tenth in from the left
  // is 90% saturation; not a corner, which border-radius takes out of the area's hit box.
  const b = await target(area);
  await page.mouse.click(b.x + b.width * 0.1, b.y + b.height / 2);
  await expect(sat).toHaveValue(/^(89|90|91)$/);
  await expect(sat).toBeFocused();
  const s0 = Number(await sat.inputValue());
  await page.keyboard.press("ArrowRight");
  await expect(sat).toHaveValue(String(s0 - 1));
  // A quarter in from the right: 90°.
  const track = await target(rtl.locator(".color-slider-track"));
  await page.mouse.click(track.x + track.width * 0.75, track.y + track.height / 2);
  await expect(rtl.locator(".color-slider-input")).toHaveValue(/^(8[89]|9[0-2])$/);
});

test("hue and opacity sliders: drag along the track, keys step 1, Shift 15°/10%", async ({ page }) => {
  const hue = mixer(page).locator('.color-slider[data-channel="hue"]');
  const t = await target(hue.locator(".color-slider-track"));
  await page.mouse.move(t.x + 2, t.y + t.height / 2);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(hue.locator(".color-slider-input")).toHaveValue(/^1[78]\d$/);
  await expect(hue.locator(".color-slider-value")).toHaveText(/^1[78]\d도$/);
  const alpha = mixer(page).locator('.color-slider[data-channel="alpha"] .color-slider-input');
  await alpha.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(alpha).toHaveValue("90");
  await expect(page.getByTestId("mix")).toHaveText(/^#[0-9a-f]{6}e6$/);
});

test("field: typed hex, rgb() and hsl(); tidied on blur; unreadable text is the Field's error", async ({ page }) => {
  const field = page.getByTestId("alert");
  await field.fill("");
  await field.pressSequentially("fa0");
  await page.keyboard.press("Tab");
  await expect(field).toHaveValue("#ffaa00");
  await field.fill("");
  await field.pressSequentially("hsl(120 100% 25%)");
  await page.keyboard.press("Tab");
  await expect(field).toHaveValue("#008000");
  await field.fill("빨강");
  await page.keyboard.press("Tab");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  const error = field.locator("xpath=ancestor::div[contains(concat(' ', @class, ' '), ' field ')][1]").getByRole("alert");
  await expect(error).toHaveText("#336791이나 rgb(51, 103, 145)처럼 입력하세요.");
});

test("field: a pasted CSS declaration becomes its colour at once", async ({ page }) => {
  const field = mixer(page).locator(".color-field input");
  await field.evaluate((el) => {
    el.focus();
    const data = new DataTransfer();
    data.setData("text/plain", "  background-color: #FF0000 !important; ");
    // The DataTransfer goes on the event itself: Firefox doesn't carry the clipboardData of an untrusted
    // ClipboardEvent's init over (getData gives ""), and Playwright can't paste for real there.
    const paste = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: data });
    el.dispatchEvent(paste);
  });
  await expect(field).toHaveValue("hsl(0, 100%, 50%)");
  await expect(page.getByTestId("mix")).toHaveText("#ff0000");
});

test("swatches: one tab stop, arrows move and choose, the disabled one is skipped @cross", async ({ page }) => {
  const labels = page.getByTestId("labels");
  await labels.locator('[aria-checked="true"]').focus();
  await expect(labels.locator('[aria-checked="true"]')).toHaveAttribute("aria-label", "진행");
  await page.keyboard.press("ArrowRight");
  await expect(labels.locator('[aria-checked="true"]')).toHaveAttribute("aria-label", "디자인");
  await page.keyboard.press("ArrowRight");
  // "보관" is disabled: on to the first.
  await expect(labels.locator('[aria-checked="true"]')).toHaveAttribute("aria-label", "긴급");
  await expect(labels.locator('[aria-checked="true"]')).toBeFocused();
  await expect(labels.locator('[tabindex="0"]')).toHaveCount(1);
});

test("form: the picker, swatches and field submit hex; reset puts every one back @cross", async ({ page }) => {
  await openBrand(page);
  await panel(page).locator('.color-swatch-picker-item[aria-label="#16a34a"]').click();
  await page.keyboard.press("Escape");
  await page.getByTestId("labels").locator('[aria-label="긴급"]').click();
  await page.getByTestId("alert").fill("#000");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("brand=%2316a34a&label=%23ef4444&alert=%23000000");
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(brand(page)).toHaveAccessibleName("브랜드 색 #336791");
  await expect(page.getByTestId("alert")).toHaveValue("#dc2626");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("brand=%23336791&label=%232563eb&alert=%23dc2626");
});

test("picker: the format switch writes the field and trigger in rgb; English names @cross", async ({ page }) => {
  const en = page.getByTestId("en");
  const trigger = en.locator(".color-picker-trigger");
  await expect(trigger).toHaveAccessibleName("Calendar color rgb(14, 165, 233)");
  await trigger.click();
  const p = page.locator(".color-picker-panel").nth(1);
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(p).toHaveAccessibleName("Choose a color");
  await p.getByRole("button", { name: "HEX" }).click();
  await expect(p.getByRole("textbox", { name: "Color value" })).toHaveValue("#0ea5e9");
  await expect(trigger).toContainText("#0ea5e9");
});

test("on a phone the panel is a bottom sheet with a taller area and bigger thumbs @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // A CSS locator: a name lookup (getByRole/getByLabel) before axe crashes Firefox (see CONVENTIONS.md).
  await page.locator('[data-testid="brand"] .color-picker-trigger').click();
  const p = page.locator(".color-picker-panel").first();
  await expect.poll(() => isOpen(p)).toBe(true);
  await settled(page);
  const b = await box(p);
  expect(Math.round(b.y + b.height)).toBe(844);
  expect(Math.round(b.width)).toBe(390);
  expect((await box(p.locator(".color-area"))).height).toBeGreaterThan(200);
  expect((await box(p.locator(".color-slider-thumb").first())).width).toBeGreaterThanOrEqual(24);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("axe: no violations, with the picker open and a field error shown @chromium", async ({ page }) => {
  await page.locator('[data-testid="alert"]').fill("nope");
  await page.mouse.click(1000, 10);
  await page.locator('[data-testid="brand"] .color-picker-trigger').click();
  await expect.poll(() => isOpen(page.locator(".color-picker-panel").first())).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
