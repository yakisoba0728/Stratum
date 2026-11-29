import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

test.describe.configure({ timeout: 60_000 });

const css = readFileSync("src/css/utilities.css", "utf8").split("\n");
const base = css.filter((l) => /^\.\S.* \{ .*; \}$/.test(l)).length;
const variants = css.filter((l) => /^\s+\.\S.* \{ .*; \}$/.test(l)).length;

const go = async (page: Page) => {
  await page.goto("/#utilities");
  await page.evaluate(() => document.fonts.ready);
};
const names = (page: Page) => page.locator('[data-testid="row"] [data-testid="name"]').allTextContents();

test("every rule in utilities.css is listed once", async ({ page }) => {
  await go(page);
  expect(base).toBeGreaterThan(300);
  await expect(page.getByTestId("count")).toHaveText(`클래스 ${base}개 · 반응형 변형 ${variants}개`);
  await expect(page.getByTestId("row")).toHaveCount(base);
  const listed = await names(page);
  expect(new Set(listed).size).toBe(base);
  // Escapes are undone, and the children rule keeps its selector.
  expect(listed).toContain(".p-2.5");
  expect(listed).toContain(".divide-y > * + *");
  expect(listed.some((n) => n.includes("\\"))).toBe(false);
  // Responsive variants sit on their base class, not as rows of their own.
  expect(listed.some((n) => n.includes(":"))).toBe(false);
  const flex = page.getByTestId("row").filter({ has: page.locator('[data-testid="name"]', { hasText: /^\.flex$/ }) });
  await expect(flex.locator("td").nth(1)).toHaveText("display: flex");
  // File order, which is cascade order: max-* widest first so the narrower max-sm: wins below 640px.
  await expect(flex.locator("td").nth(2)).toHaveText("sm md lg xl max-md max-sm");
});

test("the prefix table comes from the file's media queries @cross", async ({ page }) => {
  await go(page);
  const rows = page.getByTestId("media").locator("tbody tr");
  expect(await rows.locator("td:first-child").allTextContents()).toEqual(["sm:", "md:", "lg:", "xl:", "max-md:", "max-sm:"]);
  await expect(rows.first().locator("td").nth(1)).toHaveText("@media (min-width: 640px)");
});

test("search filters by class name or declaration, and Escape clears it @cross", async ({ page }) => {
  await go(page);
  await page.getByTestId("search").click();
  await page.keyboard.type("gap-x");
  const gapX = css.filter((l) => l.startsWith(".gap-x-")).length;
  await expect(page.getByTestId("row")).toHaveCount(gapX);
  await expect(page.getByTestId("count")).toHaveText(`${gapX}개 찾음`);
  for (const n of await names(page)) expect(n).toMatch(/^\.gap-x-/);
  await expect(page.getByTestId("group")).toHaveCount(1);

  // By declaration: every border-radius utility, and nothing else.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("border-radius");
  await expect.poll(() => names(page)).toEqual(css.filter((l) => /^\.\S+ \{ border-radius/.test(l)).map((l) => l.split(" ")[0]!));

  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("없는클래스");
  await expect(page.getByTestId("row")).toHaveCount(0);
  await expect(page.getByTestId("empty")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("search")).toHaveValue("");
  await expect(page.getByTestId("row")).toHaveCount(base);
});

test("the responsive demo really changes columns at sm and lg", async ({ page }) => {
  const cols = () => page.getByTestId("responsive-demo").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  await page.setViewportSize({ width: 1280, height: 800 });
  await go(page);
  expect(await cols()).toBe(4);
  await expect(page.getByTestId("wide-only")).toBeVisible();
  await page.setViewportSize({ width: 800, height: 800 });
  await expect.poll(cols).toBe(2);
  await page.setViewportSize({ width: 500, height: 800 });
  await expect.poll(cols).toBe(1);
  await expect(page.getByTestId("wide-only")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const theme of ["light", "dark"]) {
  test(`no axe violations (${theme}) @chromium`, async ({ page }) => {
    await go(page);
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
