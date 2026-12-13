import { test, expect, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// Cascader (playground/pages/cascader.tsx): columns side by side, the keys between them (mirrored right to left), a
// search over whole paths (Hangul initials), form submit and reset, changeOnSelect, hover expansion, the phone sheet
// stepping in one level at a time with a back row, the column entrance motion, and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#cascader");
  await page.evaluate(() => document.fonts.ready);
});

const region = (page: Page) => page.getByTestId("ship-region");
const panelOf = (page: Page, testid: string) =>
  page.getByTestId(testid).evaluate((b) => b.getAttribute("aria-controls")!).then((id) => page.locator(`[id="${id}"]`));
const option = (page: Page, name: string) => page.locator('.cascader-panel:popover-open [role="option"]', { hasText: name }).first();
const focusedText = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

test("opens on the chosen path's last column; columns sit side by side; ↑/↓/→/← walk them; Enter chooses and closes", async ({ page }) => {
  await region(page).click();
  const panel = await panelOf(page, "ship-region");
  await expect(panel).toBeVisible();
  // Searchable: focus starts in the search box; ↓ goes into the column of the chosen path's last step.
  await expect(panel.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  expect(await focusedText(page)).toBe("합정동");
  const lists = panel.locator(".cascader-column");
  await expect(lists).toHaveCount(3);
  // At rest: the columns after the first slide in from the one before them as the panel opens (over it, for a moment).
  await settled(page);
  const [a, b] = await Promise.all([lists.nth(0).boundingBox(), lists.nth(1).boundingBox()]);
  expect(b!.x).toBeGreaterThanOrEqual(a!.x + a!.width - 1);
  expect(Math.abs(b!.y - a!.y)).toBeLessThan(1);
  await page.keyboard.press("ArrowLeft");
  expect(await focusedText(page)).toBe("마포구");
  await page.keyboard.press("ArrowUp");
  expect(await focusedText(page)).toBe("강남구");
  await expect(lists.nth(2)).toContainText("역삼동");
  await page.keyboard.press("ArrowRight");
  expect(await focusedText(page)).toBe("역삼동");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await expect(region(page)).toBeFocused();
  await expect(region(page)).toHaveText(/서울 \/ 강남구 \/ 삼성동/);
});

test("the keyboard ring shows on keys only; Esc closes and returns focus", async ({ page }) => {
  await page.getByTestId("category").focus();
  await page.keyboard.press("ArrowDown");
  const panel = await panelOf(page, "category");
  const focused = panel.locator('[role="option"]:focus');
  await expect(focused).toHaveText("노트북");
  expect(await focused.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page.getByTestId("category")).toBeFocused();
});

test("search: Hangul initials find whole paths; a path through a disabled step is listed but not offered", async ({ page }) => {
  await region(page).click();
  const panel = await panelOf(page, "ship-region");
  await page.keyboard.type("ㅎㅈ");
  const results = panel.getByRole("listbox", { name: "검색" });
  await expect(results.getByRole("option")).toHaveText(["서울 / 마포구 / 합정동"]);
  await expect(panel.getByRole("status")).toHaveText("1개 찾음");
  await page.keyboard.press("Control+A");
  await page.keyboard.type("사직");
  await expect(results.getByRole("option")).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Control+A");
  await page.keyboard.type("ㄱㅇ");
  await expect(results.getByRole("option")).toHaveText(["부산 / 수영구 / 광안동"]);
  await page.keyboard.press("Enter");
  await expect(region(page)).toHaveText(/부산 \/ 수영구 \/ 광안동/);
});

test("submits one entry per level, and a reset brings the first path back", async ({ page }) => {
  await region(page).click();
  // Keys only once the panel has taken focus (its search box): sooner, they went to the trigger (flaky on Chromium).
  await expect((await panelOf(page, "ship-region")).getByRole("combobox")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByTestId("ship-submit").click();
  await expect(page.getByTestId("ship-sent")).toHaveText("sejong · cj");
  await page.getByTestId("ship-reset").click();
  await expect(region(page)).toHaveText(/서울 \/ 마포구 \/ 합정동/);
  await page.getByTestId("ship-submit").click();
  await expect(page.getByTestId("ship-sent")).toHaveText("seoul > mapo > hapjeong · cj");
});

test("changeOnSelect: a click on a step is a value and the panel stays on its column", async ({ page }) => {
  await page.getByTestId("category").click();
  await option(page, "도서").click();
  await expect(page.getByTestId("category-value")).toHaveText("books");
  await expect(option(page, "소설")).toBeVisible();
  await option(page, "에세이").click();
  await expect(page.getByTestId("category-value")).toHaveText("books,essay");
  await expect(page.getByTestId("category")).toHaveText(/도서 › 에세이/);
});

test("expandTrigger hover: resting on a step opens its column; a disabled one doesn't @cross", async ({ page }) => {
  await page.getByTestId("owner").click();
  await option(page, "디자인실").hover();
  await expect(option(page, "프로덕트")).toBeVisible();
  await option(page, "영업본부").hover();
  await expect(option(page, "B2B")).toHaveCount(0);
  await option(page, "프로덕트").hover();
  await option(page, "최유나").click();
  await expect(page.getByTestId("owner")).toHaveText("최유나");
  await expect(page.getByTestId("owner-value")).toHaveText("design,product,choi");
});

test("a new column slides in from the one before it, decelerating", async ({ page }) => {
  await page.getByTestId("owner").click();
  await stretch(page);
  await option(page, "개발본부").click();
  const col = page.locator(".cascader-panel:popover-open .cascader-column").nth(1);
  expect(await seek(page, 0.3, ".cascader-panel:popover-open")).toBeGreaterThan(0);
  const [opacity, x] = await col.evaluate((el) => [Number(getComputedStyle(el).opacity), parseFloat(getComputedStyle(el).translate) || 0]);
  // Ease-out: well past a third of the way at 30% of the time, not there yet; coming from the start side.
  expect(opacity).toBeGreaterThan(0.3);
  expect(opacity).toBeLessThan(1);
  expect(x).toBeLessThan(0);
  await release(page);
  await settled(page);
  expect(await col.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
});

test("right to left: → comes back, ← goes in, and columns run right to left", async ({ page }) => {
  await page.goto("/?dir=rtl#cascader");
  await page.getByTestId("category").focus();
  await page.keyboard.press("ArrowDown");
  // Focus moves in once the panel is open, a moment after the key.
  await expect.poll(() => focusedText(page)).toBe("노트북");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => focusedText(page)).toBe("울트라북");
  const panel = await panelOf(page, "category");
  const cols = panel.locator(".cascader-column");
  // At rest: a column that appears slides in from the one before it (over it, for a moment).
  await settled(page);
  const [a, b] = await Promise.all([cols.nth(0).boundingBox(), cols.nth(1).boundingBox()]);
  expect(b!.x + b!.width).toBeLessThanOrEqual(a!.x + 1);
  await page.keyboard.press("ArrowRight");
  expect(await focusedText(page)).toBe("노트북");
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

  test("a bottom sheet shows one level at a time, with a back row naming the level above", async ({ page }) => {
    await page.getByTestId("owner").tap();
    const panel = await panelOf(page, "owner");
    await settled(page);
    const box = await panel.boundingBox();
    expect(Math.round(box!.width)).toBe(390);
    expect(Math.round(box!.y + box!.height)).toBe(780);
    await expect(panel.locator(".cascader-column:visible")).toHaveCount(1);
    await option(page, "개발본부").tap();
    await expect(panel.locator(".cascader-column:visible")).toHaveCount(1);
    await expect(panel.getByRole("button", { name: "뒤로: 개발본부" })).toBeVisible();
    await option(page, "웹").tap();
    await panel.getByRole("button", { name: "뒤로: 웹" }).tap();
    await expect(option(page, "인프라")).toBeVisible();
    await option(page, "인프라").tap();
    await option(page, "박서연").tap();
    await expect(panel).toBeHidden();
    await expect(page.getByTestId("owner-value")).toHaveText("eng,infra,park");
  });
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await region(page).click();
  await page.keyboard.press("ArrowDown");
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
