import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// StageBar (playground/pages/stagebar.tsx): five deploy pipeline runs (minutes) with p95s, page loads by region (ms),
// a ratio line and an RTL copy. Real keys and pointer, the overrun flags, the table view, axe.

test.beforeEach(async ({ page }) => {
  await page.goto("/#stagebar");
  await page.evaluate(() => document.fonts.ready);
});

const pipeline = (page: Page) => page.getByTestId("pipeline");
const seg = (page: Page, name: RegExp, id = "pipeline") => page.getByTestId(id).getByRole("button", { name }).or(page.getByTestId(id).getByRole("img", { name }));
const tip = (page: Page, id = "pipeline") => page.getByTestId(id).locator(".stagebar-tooltip");
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("stages sit at their start and length on one axis in minutes; p95 marks cross the bars @cross", async ({ page }) => {
  const ticks = await pipeline(page).locator(".stagebar-tick").allTextContents();
  expect(ticks[0]).toBe("0분");
  expect(ticks.every((t) => t.endsWith("분"))).toBe(true);
  const run = pipeline(page).getByRole("group", { name: /^#1203/ });
  await expect(run).toHaveAccessibleName("#1203, 합계 7분 10초");
  // Queue then build, touching, with a 2px surface gap between them.
  const [q, b] = await Promise.all([run.locator('[data-stage="queue"]').boundingBox(), run.locator('[data-stage="build"]').boundingBox()]);
  expect(Math.abs(b!.x - (q!.x + q!.width))).toBeLessThan(1);
  // The build's p95 mark sits at its start + 3 min (past the end of this 2 min 31 s build), taller than the bar.
  const mark = (await run.locator(".stagebar-p95").nth(1).boundingBox())!;
  expect((mark.x + 1 - b!.x) / b!.width).toBeCloseTo(180 / 151, 1);
  expect(mark.height).toBeGreaterThan(b!.height);
});

test("an overrun is flagged three ways: hatch in the danger colour, an icon, and words @cross", async ({ page }) => {
  const build = seg(page, /^빌드: 3분 56초/);
  await expect(build).toHaveAttribute("data-over", "");
  await expect(build).toHaveAccessibleName("빌드: 3분 56초, 시작 +41초, p95 초과 +56초");
  const over = build.locator(".stagebar-overrun");
  expect(await over.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("repeating-linear-gradient");
  // The hatch starts at the p95: 180 of 236 seconds in.
  const [o, s] = await Promise.all([over.boundingBox(), build.boundingBox()]);
  expect((o!.x - s!.x) / s!.width).toBeCloseTo(180 / 236, 1);
  await expect(build.locator(".stagebar-alert")).toBeVisible();
  // Within p95: none of it.
  await expect(seg(page, /^빌드: 2분 31초/)).not.toHaveAttribute("data-over");
});

test("one tab stop; arrows walk stages, up/down to the same stage in other runs; the tooltip says % of p95 @cross", async ({ page }) => {
  await page.getByRole("link", { name: "StageBar", exact: true }).focus();
  const first = seg(page, /^대기: 12초/);
  await first.focus();
  expect(await pipeline(page).locator('.stagebar-seg[tabindex="0"]').count()).toBe(1);
  await page.keyboard.press("ArrowRight");
  await expect(seg(page, /^빌드: 2분 31초/)).toBeFocused();
  await expect(tip(page)).toContainText("p95의 84%");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  await expect(seg(page, /^빌드: 3분 56초/)).toBeFocused();
  await expect(tip(page)).toContainText("p95의 131%");
  await expect(tip(page)).toContainText("p95 초과 +56초");
  await page.keyboard.press("End");
  await expect(seg(page, /^배포: 1분 6초/)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("picked")).toHaveText("#1207 배포");
  await page.keyboard.press("ArrowUp"); // #1206 never deployed: the nearest stage there
  await expect(page.locator(":focus")).toHaveAttribute("data-stage", "test");
  await page.keyboard.press("Escape");
  await expect(tip(page)).toBeHidden();
});

test("hovering a stage shows its tooltip; clicking reports it @cross", async ({ page }) => {
  await seg(page, /^시험: 4분 22초/).hover();
  await expect(tip(page)).toBeVisible();
  await expect(tip(page)).toContainText("#1207");
  await expect(tip(page)).toContainText("시작 +4분 37초");
  await seg(page, /^대기: 31초/).click();
  await expect(page.getByTestId("picked")).toHaveText("#1204 대기");
});

test("a new run rescales the axis and keeps stages in their colours @cross", async ({ page }) => {
  const colour = () => pipeline(page).locator('[data-stage="build"]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await colour();
  await page.getByTestId("add-run").click();
  await expect(pipeline(page).getByRole("group", { name: /^#1208/ })).toBeVisible();
  expect(await colour()).toBe(before);
  const colours = await pipeline(page).locator(".stagebar-key .chart-swatch").evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
  expect(new Set(colours).size).toBe(4);
});

test("milliseconds for short runs; an overlapping stage starts where it says @cross", async ({ page }) => {
  const ticks = await page.getByTestId("load").locator(".stagebar-tick").allTextContents();
  expect(ticks.every((t) => t.endsWith("ms") || t.endsWith("초"))).toBe(true);
  const jeju = page.getByTestId("load").getByRole("group", { name: /^제주/ });
  await expect(jeju.locator('[data-stage="ttfb"]')).toHaveAttribute("data-over", "");
  const [html, js] = await Promise.all([jeju.locator('[data-stage="html"]').boundingBox(), jeju.locator('[data-stage="js"]').boundingBox()]);
  expect(js!.x).toBeLessThan(html!.x + html!.width); // scripts began before the HTML finished
});

test("ratio: one full-width line of shares, no axis @cross", async ({ page }) => {
  const ratio = page.getByTestId("ratio");
  await expect(ratio.locator(".stagebar-axis")).toHaveCount(0);
  const track = (await ratio.locator(".stagebar-track").boundingBox())!;
  const segs = await ratio.locator(".stagebar-seg").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(segs.reduce((a, b) => a + b)).toBeCloseTo(track.width, 0);
  await expect(ratio.getByRole("img", { name: /^시험: 4분 22초, 43%/ })).toBeVisible();
});

test("the table view lists runs × stages with the overruns in words @cross", async ({ page }) => {
  await pipeline(page).getByRole("button", { name: "표로 보기" }).click();
  const table = pipeline(page).getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText(["실행", "대기", "빌드", "시험", "배포", "합계"]);
  await expect(table.getByRole("row", { name: /#1207/ })).toContainText("p95 초과 +56초");
  await expect(table.getByRole("row", { name: /#1206/ }).getByRole("cell").nth(3)).toHaveText("–");
});

test("right to left: the axis runs from the right; ArrowLeft moves to the next stage @cross", async ({ page }) => {
  const rtl = page.getByTestId("rtl");
  const run = rtl.getByRole("group", { name: /^서울/ });
  const [dns, tls] = await Promise.all([run.locator('[data-stage="dns"]').boundingBox(), run.locator('[data-stage="tls"]').boundingBox()]);
  expect(dns!.x).toBeGreaterThan(tls!.x);
  await run.locator('[data-stage="dns"]').focus();
  await page.keyboard.press("ArrowLeft");
  await expect(run.locator('[data-stage="tls"]')).toBeFocused();
});

test("forced colours keep the hatch and the p95 marks @cross", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const over = pipeline(page).locator(".stagebar-overrun").first();
  expect(await over.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("repeating-linear-gradient");
  expect(await box(page, '[data-testid="pipeline"] .stagebar-p95').then((b) => b.width)).toBeGreaterThan(1);
});

test("no axe violations, with a stage focused and the table open @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await seg(page, /^빌드: 3분 56초/).focus();
  await pipeline(page).getByRole("button", { name: "표로 보기" }).click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
