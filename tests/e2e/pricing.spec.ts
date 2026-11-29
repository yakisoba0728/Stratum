import { test, expect, seek, release, stretch, type Locator, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// PricingTable (playground/pages/pricing.tsx): plans side by side with their calls to action lined up, the highlighted
// plan, excluded features, and the billing switch that changes the prices (the new price rises into place).

const go = async (page: Page, width = 1280) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/#pricing");
  await page.evaluate(() => document.fonts.ready);
};
const box = async (loc: Locator) => (await loc.boundingBox())!;
const css = (loc: Locator, prop: string) => loc.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), prop);
const plan = (page: Page, id: string) => page.getByTestId(`plan-${id}`);
const amount = (page: Page, id: string) => plan(page, id).locator(".plan-amount");
const period = (page: Page, id: string) => plan(page, id).locator(".plan-period");
const toggle = (page: Page, label: string) => page.getByTestId("pricing").locator(".segmented-item", { hasText: label });

test("the plans are a list of three side by side, one height, with their calls to action and feature lists lined up", async ({ page }) => {
  await go(page);
  const list = page.getByTestId("pricing").locator("ul.pricing-plans");
  expect(await list.evaluate((el) => el.getAttribute("role"))).toBe("list");
  await expect(list.locator(":scope > li.plan")).toHaveCount(3);
  const boxes = await Promise.all(["free", "team", "business"].map((id) => box(plan(page, id))));
  for (const b of boxes) {
    expect(Math.abs(b.y - boxes[0]!.y)).toBeLessThan(1);
    expect(Math.abs(b.height - boxes[0]!.height)).toBeLessThan(1);
  }
  const ctas = await Promise.all(["free", "team", "business"].map((id) => box(plan(page, id).locator(".plan-cta .btn"))));
  for (const c of ctas) expect(Math.abs(c.y - ctas[0]!.y)).toBeLessThan(1);
  // The call to action takes the card's width (inside its padding).
  const team = boxes[1]!;
  expect(ctas[1]!.width).toBeCloseTo(team.width - 2 * 24 - 2, 0);
  // Phone: one column.
  await go(page, 400);
  const [a, b] = [await box(plan(page, "free")), await box(plan(page, "team"))];
  expect(b.y).toBeGreaterThan(a.y + a.height);
});

test("the highlighted plan has the accent edge and the 추천 badge; the others don't", async ({ page }) => {
  await go(page);
  const team = plan(page, "team");
  await expect(team).toHaveAttribute("data-highlighted", "");
  await expect(team.locator(".plan-badge")).toHaveText("추천");
  await expect(plan(page, "free").locator(".plan-badge")).toHaveCount(0);
  const accent = await page.evaluate(() => { const i = document.body.appendChild(document.createElement("i")); i.style.color = "var(--color-accent)"; const c = getComputedStyle(i).color; i.remove(); return c; });
  expect(await css(team, "border-top-color")).toBe(accent);
  expect(await css(plan(page, "free"), "border-top-color")).not.toBe(accent);
  expect(await css(team, "box-shadow")).not.toBe("none");
});

test("an excluded feature is dimmed with a dash and read as excluded", async ({ page }) => {
  await go(page);
  const features = plan(page, "free").locator(".plan-feature");
  await expect(features).toHaveCount(4);
  const [has, lacks] = [features.nth(0), features.nth(2)];
  await expect(lacks).toHaveAttribute("data-included", "false");
  expect(await lacks.evaluate((el) => el.textContent)).toBe("제외: 팀원 초대");
  expect(await css(lacks, "color")).not.toBe(await css(has, "color"));
  expect(await css(lacks.locator(".sr-only"), "position")).toBe("absolute");
});

test("the billing switch changes the prices and periods; a fixed price stays @cross", async ({ page }) => {
  await go(page);
  await expect(amount(page, "team")).toHaveText("₩12,000");
  await expect(period(page, "team")).toHaveText("/월");
  await expect(toggle(page, "월간")).toHaveAttribute("aria-pressed", "true");
  await toggle(page, "연간").click();
  await expect(toggle(page, "연간")).toHaveAttribute("aria-pressed", "true");
  await expect(amount(page, "team")).toHaveText("₩120,000");
  await expect(period(page, "team")).toHaveText("/년");
  await expect(amount(page, "business")).toHaveText("₩290,000");
  await expect(amount(page, "free")).toHaveText("₩0");
  await expect(period(page, "free")).toHaveCount(0);
  await expect(page.getByTestId("billing")).toHaveText("지금 보는 결제 주기: 연간");
  // Keyboard: the switch is a group of toggle buttons.
  await toggle(page, "월간").focus();
  await page.keyboard.press("Enter");
  await expect(amount(page, "team")).toHaveText("₩12,000");
});

test("a changed price rises and fades into place; a fixed one doesn't move", async ({ page }) => {
  await go(page);
  await stretch(page);
  await toggle(page, "연간").click();
  expect(await seek(page, 0.3, '[data-testid="plan-team"] .plan-amount')).toBeGreaterThan(0);
  const s = await amount(page, "team").evaluate((el) => { const c = getComputedStyle(el); return { opacity: Number(c.opacity), y: parseFloat(c.translate.split(" ")[1] ?? "0") || 0 }; });
  expect(s.opacity).toBeGreaterThan(0);
  expect(s.opacity).toBeLessThan(1);
  expect(s.y).toBeGreaterThan(0);
  expect(await amount(page, "free").evaluate((el) => el.getAnimations().length)).toBe(0);
  await release(page);
});

test("reduced motion: the price changes at once, without moving", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page);
  await toggle(page, "연간").click();
  await expect(amount(page, "team")).toHaveText("₩120,000");
  const anims = await amount(page, "team").evaluate((el) => el.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration)));
  expect(anims.every((d) => d === 0)).toBe(true);
});

test("no axe violations @chromium", async ({ page }) => {
  await go(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});
