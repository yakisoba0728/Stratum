import { test, expect, type Page, type Locator, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Toggle and ToggleGroup. The single-mode background glides like SegmentedControl's thumb: the shape is checked by
// scrubbing the frozen transition. Logical layout and keys only (nothing engine-specific), so Chromium only.
test.describe.configure({ timeout: 60_000 });

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#toggle`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

type Box = { x: number; y: number; w: number; h: number };
/** The painted background of a single-mode group (its ::before): translate and size, and opacity. */
const thumb = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((g) => {
    const cs = getComputedStyle(g, "::before");
    const [x = "0", y = "0"] = cs.translate === "none" ? [] : cs.translate.split(" ");
    const r = (n: number) => Math.round(n * 100) / 100;
    return { x: r(parseFloat(x)), y: r(parseFloat(y)), w: r(parseFloat(cs.width)), h: r(parseFloat(cs.height)), o: Number(cs.opacity) };
  });
/** An item's box in the group's coordinates (what the background is placed from). */
const box = (l: Locator) => l.evaluate((el: HTMLElement): Box => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
const item = (page: Page, testId: string, value: string) => page.getByTestId(testId).locator(`[data-value="${value}"]`);
const landsOn = async (page: Page, testId: string, l: Locator) => {
  const b = await box(l);
  await expect.poll(async () => { const t = await thumb(page, testId); return [t.x, t.y, t.w, t.h, t.o]; }).toEqual([b.x, b.y, b.w, b.h, 1]);
};
/** The colour `token` resolves to, read through a probe. */
const tokenColour = (page: Page, token: string) =>
  page.evaluate((t) => {
    const p = document.body.appendChild(document.createElement("i"));
    p.style.background = `var(${t})`;
    const c = getComputedStyle(p).backgroundColor;
    p.remove();
    return c;
  }, token);

test("Toggle: a real click presses it (soft accent) and again releases it", async ({ page }) => {
  const pin = page.getByTestId("pin");
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("pin-state")).toHaveText("목록 위에 고정됨");
  await page.mouse.move(0, 0);
  await settled(page);
  expect(await pin.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(await tokenColour(page, "--color-accent-soft"));
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "false");
});

test("Toggle: pressing gives a little mid-press and springs back", async ({ page }) => {
  const b = page.getByTestId("toggle-icon");
  const r = (await b.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await stretch(page);
  await page.mouse.down();
  await seek(page, 0.2, '[data-testid="toggle-icon"]');
  const s = Number(await b.evaluate((el) => getComputedStyle(el).scale));
  expect(s).toBeLessThan(1);
  expect(s).toBeGreaterThan(0.96);
  await release(page);
  await page.mouse.up();
  await expect(b).toHaveAttribute("aria-pressed", "true");
});

test("single: the background starts on the pressed item and glides to the new one, decelerating without overshoot", async ({ page }) => {
  await landsOn(page, "align", item(page, "align", "left"));
  const target = await box(item(page, "align", "right"));
  await stretch(page);
  await item(page, "align", "right").click();
  const s = await scrub(page, '[data-testid="align"]', 12, () => thumb(page, "align"));
  await release(page);
  const xs = s.map((t) => t.x);
  expect(xs.some((x) => x > 4 && x < target.x - 4)).toBe(true); // really in between
  for (let i = 1; i < xs.length; i++) expect(xs[i]!).toBeGreaterThanOrEqual(xs[i - 1]! - 0.01); // one way
  expect(Math.max(...xs)).toBeLessThanOrEqual(target.x + 0.5); // no overshoot
  // Decelerates: the first half of the steps covers more than half the way.
  expect(xs[6]! - xs[0]!).toBeGreaterThan((target.x - xs[0]!) / 2);
  await landsOn(page, "align", item(page, "align", "right"));
  await expect(page.getByTestId("group-state")).toContainText("정렬 오른쪽");
});

test("single: between items of different widths the background's width eases too", async ({ page }) => {
  const from = await box(item(page, "view", "grid")), to = await box(item(page, "view", "board"));
  expect(to.w).toBeGreaterThan(from.w + 10);
  await stretch(page);
  await item(page, "view", "board").click();
  const s = await scrub(page, '[data-testid="view"]', 10, () => thumb(page, "view"));
  await release(page);
  expect(s.some((t) => t.w > from.w + 2 && t.w < to.w - 2)).toBe(true);
  await landsOn(page, "view", item(page, "view", "board"));
});

test("single: pressing the pressed item fades the background out in place; the next press brings it back there, not gliding", async ({ page }) => {
  const left = item(page, "align", "left");
  const at = await box(left);
  await stretch(page);
  await left.click();
  await expect(page.getByTestId("align")).toHaveAttribute("data-empty", "");
  const out = await scrub(page, '[data-testid="align"]', 8, () => thumb(page, "align"));
  await release(page);
  expect(out.every((t) => t.x === at.x)).toBe(true);
  expect(out.some((t) => t.o > 0 && t.o < 1)).toBe(true);
  expect(out.at(-1)!.o).toBe(0);
  await expect(page.getByTestId("group-state")).toContainText("정렬 없음");

  const center = item(page, "align", "center");
  const target = await box(center);
  await stretch(page);
  await center.click();
  await seek(page, 0.3, '[data-testid="align"]');
  const back = await thumb(page, "align");
  await release(page);
  expect(back.x).toBe(target.x); // placed, not travelling from the old spot
  expect(back.o).toBeLessThan(1); // fading in
  await landsOn(page, "align", center);
});

test("single, vertical: the background glides down", async ({ page }) => {
  const target = await box(item(page, "vertical", "shapes"));
  await stretch(page);
  await item(page, "vertical", "shapes").click();
  const s = await scrub(page, '[data-testid="vertical"]', 10, () => thumb(page, "vertical"));
  await release(page);
  expect(s.some((t) => t.y > 4 && t.y < target.y - 4)).toBe(true);
  expect(new Set(s.map((t) => t.x)).size).toBe(1);
  await landsOn(page, "vertical", item(page, "vertical", "shapes"));
});

test("rapid presses: the background turns toward the latest item from where it is, never jumping", async ({ page }) => {
  const far = await box(item(page, "align", "justify"));
  await stretch(page);
  await item(page, "align", "justify").click();
  await seek(page, 0.3, '[data-testid="align"]');
  const mid = await thumb(page, "align");
  expect(mid.x).toBeGreaterThan(2);
  expect(mid.x).toBeLessThan(far.x - 2);
  // A second press while the first glide is still under way (held there): the new glide starts from that spot.
  await item(page, "align", "center").click();
  await seek(page, 0, '[data-testid="align"]');
  const turn = await thumb(page, "align");
  await release(page);
  expect(Math.abs(turn.x - mid.x)).toBeLessThan(2);
  await landsOn(page, "align", item(page, "align", "center"));
});

test("multiple: each pressed item has its own background; no gliding one", async ({ page }) => {
  const g = page.getByTestId("format");
  await expect(g).not.toHaveAttribute("data-thumb");
  await item(page, "format", "underline").click();
  await page.mouse.move(0, 0);
  await settled(page);
  const soft = await tokenColour(page, "--color-accent-soft");
  for (const v of ["bold", "underline"]) expect(await item(page, "format", v).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(soft);
  expect(await item(page, "format", "italic").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  await expect(page.getByTestId("group-state")).toContainText("글자 bold+underline");
});

test("keyboard: one tab stop per group on the pressed item; arrows move focus, not the value; Space presses", async ({ page }) => {
  await page.locator('button[aria-label="밑줄 (작게)"]').focus();
  await page.keyboard.press("Tab");
  await expect(item(page, "align", "left")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "align", "center")).toBeFocused();
  await expect(page.getByTestId("group-state")).toContainText("정렬 왼쪽");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("group-state")).toContainText("정렬 가운데");
  await page.keyboard.press("Tab");
  await expect(item(page, "view", "grid")).toBeFocused();
  await page.keyboard.press("End");
  await expect(item(page, "view", "board")).toBeFocused(); // the disabled 달력 is skipped
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "view", "list")).toBeFocused(); // wraps
  await page.keyboard.press("Shift+Tab");
  await expect(item(page, "align", "center")).toBeFocused(); // the item focused last keeps the stop
  // The vertical group: ↓/↑.
  await item(page, "vertical", "pen").focus();
  await page.keyboard.press("ArrowDown");
  await expect(item(page, "vertical", "eraser")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "vertical", "eraser")).toBeFocused();
});

test("RTL: → moves toward the start (left), ← toward the end; the background sits under the pressed item and glides left", async ({ page }) => {
  await go(page, "?dir=rtl");
  expect(await page.evaluate(() => document.documentElement.dir)).toBe("rtl");
  const left = item(page, "align", "left"), center = item(page, "align", "center");
  // In RTL the first item is the rightmost.
  expect((await center.boundingBox())!.x).toBeLessThan((await left.boundingBox())!.x);
  await landsOn(page, "align", left);
  await left.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(center).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(left).toBeFocused();
  const start = await thumb(page, "align");
  await stretch(page);
  await item(page, "align", "justify").click();
  const s = await scrub(page, '[data-testid="align"]', 8, () => thumb(page, "align"));
  await release(page);
  expect(s.some((t) => t.x < start.x - 4 && t.x > s.at(-1)!.x + 4)).toBe(true);
  await landsOn(page, "align", item(page, "align", "justify"));
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the background is placed at once`, async ({ page }) => {
    if (how === "media") {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
    } else await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
    const right = item(page, "align", "right");
    const target = await box(right);
    await stretch(page);
    await right.click();
    await seek(page, 0, '[data-testid="align"]');
    const t = await thumb(page, "align");
    await release(page);
    expect([t.x, t.w]).toEqual([target.x, target.w]);
  });
}

test("form: the pressed values are submitted under the name, and reset brings the default back", async ({ page }) => {
  const form = page.getByTestId("channels-form");
  await form.locator('[data-value="push"]').click();
  await form.locator('button[type="submit"]').click();
  await expect(page.getByTestId("submitted")).toHaveText("보낸 값: mail, push");
  await form.locator('button[type="reset"]').click();
  await expect(form.locator('[data-value="push"]')).toHaveAttribute("aria-pressed", "false");
  await form.locator('button[type="submit"]').click();
  await expect(page.getByTestId("submitted")).toHaveText("보낸 값: mail");
});

test("no axe violations on the page @chromium", async ({ page }) => {
  await item(page, "align", "center").click();
  await item(page, "format", "italic").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
