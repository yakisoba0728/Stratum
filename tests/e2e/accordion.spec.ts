import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  await page.goto("/#accordion");
  await page.evaluate(() => document.fonts.ready);
});

// Motion tokens 10× slower so every frame of a fold can be sampled on a busy machine.
const slowMotion = (page: Page) => page.evaluate(() => {
  const s = document.documentElement.style;
  for (const [k, v] of [["--dur-fast", 120], ["--dur", 180], ["--dur-slow", 320]] as const) s.setProperty(k, `${v * 10}ms`);
});

/** Heights of the panel under the trigger named `name`, sampled every frame for `ms`. */
const sampleHeights = (page: Page, name: string, ms: number) =>
  page.evaluate(([name, ms]) => new Promise<number[]>((done) => {
    const trigger = [...document.querySelectorAll<HTMLElement>(".accordion-trigger")].find((t) => t.textContent!.trim() === name)!;
    const panel = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    const out: number[] = [];
    const t0 = performance.now();
    const tick = () => {
      out.push(Math.round(panel.getBoundingClientRect().height * 10) / 10);
      if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
  }), [name, ms] as const);

const panelOf = (page: Page, name: string) => page.getByRole("region", { name, includeHidden: true });
const full = (page: Page, name: string) => panelOf(page, name).evaluate((p) => (p.firstElementChild as HTMLElement).scrollHeight);

test("opening eases the height up from 0 and closing folds it back, both through intermediate frames", async ({ page }) => {
  const multi = page.getByTestId("multi");
  const target = await full(page, "첨부 파일 3개");
  expect(target).toBeGreaterThan(20);
  await slowMotion(page);
  const opening = sampleHeights(page, "첨부 파일 3개", 3600);
  await multi.getByRole("button", { name: "첨부 파일 3개" }).click();
  const up = await opening;
  for (let i = 1; i < up.length; i++) expect(up[i]).toBeGreaterThanOrEqual(up[i - 1] - 0.5);
  expect(up.filter((h) => h > 2 && h < target - 2).length).toBeGreaterThan(3);
  await expect.poll(async () => (await panelOf(page, "첨부 파일 3개").boundingBox())?.height, { timeout: 8000 }).toBeCloseTo(target, 0);
  await expect(page.getByTestId("multi-value")).toHaveText("열림: schedule, files");

  const closing = sampleHeights(page, "첨부 파일 3개", 2200);
  await multi.getByRole("button", { name: "첨부 파일 3개" }).click();
  const down = await closing;
  for (let i = 1; i < down.length; i++) expect(down[i]).toBeLessThanOrEqual(down[i - 1] + 0.5);
  expect(down.filter((h) => h > 2 && h < target - 2).length).toBeGreaterThan(3);
  await expect(panelOf(page, "첨부 파일 3개")).toBeHidden({ timeout: 8000 });
});

test("a toggle mid-flight turns around from the current height, with no jump", async ({ page }) => {
  const multi = page.getByTestId("multi");
  const target = await full(page, "첨부 파일 3개");
  await slowMotion(page);
  const trigger = multi.getByRole("button", { name: "첨부 파일 3개" });
  const sampler = sampleHeights(page, "첨부 파일 3개", 4200);
  await trigger.click();
  await page.waitForTimeout(900);
  await trigger.click(); // close while still opening
  await page.waitForTimeout(400);
  await trigger.click(); // and open again while closing
  const h = await sampler;
  // Every frame is near the one before it: the fold never restarts from 0 or from full height.
  const steps = h.slice(1).map((v, i) => v - h[i]);
  expect(Math.max(...steps.map(Math.abs))).toBeLessThan(target * 0.2);
  // It turned around twice, partway: up, down, up again (direction changes between clear moves).
  const dirs = steps.filter((d) => Math.abs(d) > 0.3).map(Math.sign);
  const turns = dirs.filter((d, i) => i && d !== dirs[i - 1]).length;
  expect(turns).toBe(2);
  const top = h.slice(0, h.findIndex((v, i) => i && v < h[i - 1] - 0.3));
  expect(Math.max(...top)).toBeLessThan(target - 2);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect.poll(async () => (await panelOf(page, "첨부 파일 3개").boundingBox())?.height, { timeout: 10_000 }).toBeCloseTo(target, 0);
});

test("single mode: opening one folds the other at the same time", async ({ page }) => {
  const single = page.getByTestId("single");
  await expect(single.getByRole("button", { name: "팀원을 초대하려면 어떻게 하나요?" })).toHaveAttribute("aria-expanded", "true");
  await slowMotion(page);
  const old = sampleHeights(page, "팀원을 초대하려면 어떻게 하나요?", 500);
  await single.getByRole("button", { name: "알림을 끄고 싶어요" }).click();
  const h = await old;
  expect(h.at(-1)!).toBeLessThan(h[0] - 2); // the old one is folding
  expect(h.at(-1)!).toBeGreaterThan(2); // and not gone at once
  await expect(single.getByRole("button", { name: "팀원을 초대하려면 어떻게 하나요?" })).toHaveAttribute("aria-expanded", "false");
  await expect(single.getByRole("button", { name: "알림을 끄고 싶어요" })).toHaveAttribute("aria-expanded", "true");
});

test("keyboard: arrows, Home and End move between headers; closed content is out of the tab order", async ({ page, browserName }) => {
  const TAB = browserName === "webkit" ? "Alt+Tab" : "Tab"; // WebKit tabs to buttons only with Option
  const multi = page.getByTestId("multi");
  await multi.getByRole("button", { name: "이번 주 일정" }).click(); // closes it, focus is on it
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  await multi.getByRole("button", { name: "이번 주 일정" }).focus(); // WebKit does not focus a clicked button
  await page.keyboard.press("ArrowDown");
  expect(await focused()).toBe("첨부 파일 3개");
  await page.keyboard.press("End");
  expect(await focused()).toBe("참여자");
  await page.keyboard.press("ArrowDown");
  expect(await focused()).toBe("이번 주 일정");
  await page.keyboard.press("ArrowUp");
  expect(await focused()).toBe("참여자");
  await page.keyboard.press("Home");
  expect(await focused()).toBe("이번 주 일정");

  // The link inside the closed panel is skipped; once open, Tab reaches it.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press(TAB);
  expect(await focused()).toBe("참여자");
  await page.keyboard.press(`Shift+${TAB}`);
  await page.keyboard.press("Enter");
  await page.keyboard.press(TAB);
  expect(await focused()).toBe("모두 받기");

  // Disabled headers are skipped by the arrows.
  const single = page.getByTestId("single");
  await single.getByRole("button", { name: "알림을 끄고 싶어요" }).focus();
  await page.keyboard.press("ArrowDown");
  expect(await focused()).toBe("결제 수단은 어떻게 바꾸나요?");
});

test("Disclosure toggles on its own", async ({ page }) => {
  const d = page.getByTestId("disclosure");
  await d.getByRole("button", { name: "고급 옵션" }).click();
  await expect(d.getByRole("checkbox")).toBeVisible();
  await d.getByRole("button", { name: "고급 옵션" }).click();
  await expect(d.getByRole("checkbox")).toBeHidden();
});

test("CSS-only <details name>: one open at a time; the height eases where the engine can animate to auto", async ({ page }) => {
  const group = page.getByTestId("details");
  const items = group.locator("details");
  await items.nth(0).locator("summary").click();
  await expect(items.nth(0)).toHaveAttribute("open", "");
  await items.nth(1).locator("summary").click();
  await expect(items.nth(1)).toHaveAttribute("open", "");
  await expect(items.nth(0)).not.toHaveAttribute("open");

  const animates = await page.evaluate(() => CSS.supports("interpolate-size", "allow-keywords"));
  if (!animates) return;
  await slowMotion(page);
  const sample = page.evaluate(() => new Promise<number[]>((done) => {
    const d = document.querySelectorAll<HTMLElement>('[data-testid="details"] details')[2];
    const out: number[] = [];
    const t0 = performance.now();
    const tick = () => { out.push(d.getBoundingClientRect().height); if (performance.now() - t0 < 1500) requestAnimationFrame(tick); else done(out); };
    requestAnimationFrame(tick);
  }));
  await items.nth(2).locator("summary").click();
  const h = await sample;
  expect(new Set(h.map(Math.round)).size).toBeGreaterThan(4);
});

test("reduced motion: opens and closes at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await slowMotion(page); // even with long tokens nothing travels
  const target = await full(page, "참여자");
  const sampler = sampleHeights(page, "참여자", 300);
  await page.getByTestId("multi").getByRole("button", { name: "참여자" }).click();
  const h = await sampler;
  expect(h.filter((v) => v > 1 && v < target - 1).length).toBeLessThanOrEqual(1);
  expect(h.at(-1)).toBeCloseTo(target, 0);
});

test("no axe violations, closed and open", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByTestId("multi").getByRole("button", { name: "첨부 파일 3개" }).click();
  await page.getByTestId("disclosure").getByRole("button", { name: "고급 옵션" }).click();
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
