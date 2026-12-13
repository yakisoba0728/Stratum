import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Highlight (playground/pages/highlight.tsx): <mark>s around each word typed, case ignored, Hangul initials, special
// characters taken literally; the text stays one run.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#highlight`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const marks = (page: Page, sel: string) => page.locator(`${sel} mark`).allInnerTexts();

test("each word typed is marked wherever it occurs; case is ignored; the text reads as one run", async ({ page }) => {
  const R = '[data-testid="results"]';
  expect(await marks(page, R)).toEqual(["일정", "일정"]);
  await page.getByTestId("q").fill("invoice 지점");
  // In page order: 서울역 지점, then the invoice line, then 부산 지점.
  expect(await marks(page, R)).toEqual(["지점", "Invoice", "지점"]);
  // Only the marks are elements: the line's text is unchanged.
  await expect(page.locator(`${R} li`).nth(2)).toHaveText("Invoice #1042 (VAT 포함) was paid");
  await page.getByTestId("q").fill("");
  await expect(page.locator(`${R} mark`)).toHaveCount(0);
});

test("Hangul initials and a syllable still being typed match", async ({ page }) => {
  const R = '[data-testid="results"]';
  await page.getByTestId("q").fill("ㅅㅇ");
  expect(await marks(page, R)).toContain("서울");
  // A syllable mid-composition: "지저" (on the way to 지점) marks 지점.
  await page.getByTestId("q").fill("지저");
  expect(await marks(page, R)).toContain("지점");
  expect(await marks(page, '[data-testid="accent"]')).toEqual(["보고서"]);
});

test("special characters are literal, not a pattern", async ({ page }) => {
  expect(await marks(page, '[data-testid="special"]')).toEqual(["(VAT"]);
  await page.getByTestId("q").fill(".*");
  await expect(page.locator('[data-testid="results"] mark')).toHaveCount(0);
  await page.getByTestId("q").fill("#1042 (");
  expect(await marks(page, '[data-testid="results"]')).toEqual(["#1042", "("]);
});

test("tones: a highlighter yellow by default, accent on request; forced colours use Mark", async ({ page }) => {
  const bg = (sel: string) => page.locator(`${sel} mark`).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  const warning = await bg('[data-testid="results"]');
  const accent = await bg('[data-testid="accent"]');
  expect(warning).not.toBe(accent);
  expect(warning).not.toBe("rgba(0, 0, 0, 0)");
  await page.emulateMedia({ forcedColors: "active" });
  const forced = await page.locator('[data-testid="results"] mark').first().evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = "Mark";
    document.body.append(probe);
    const want = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [getComputedStyle(el).backgroundColor, want];
  });
  expect(forced[0]).toBe(forced[1]);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
