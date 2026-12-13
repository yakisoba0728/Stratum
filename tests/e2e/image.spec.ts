import { test, expect, type Page, stretch, seek, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Image and Lightbox (playground/pages/image.tsx): a frame that keeps its ratio while loading, a fallback when it fails;
// pressing a previewable image opens a full-screen Lightbox (a modal Dialog) that grows out of the thumbnail, steps
// through a group with ←/→, zooms (buttons, keys, wheel) and pans, and returns focus to the thumbnail on Escape.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#image`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const BASIC = '[aria-labelledby="h-basic"] .image';
const LB = "dialog.lightbox";
const thumb = (page: Page, n: number) => page.locator('[data-testid="gallery"] .image-trigger').nth(n - 1);
const scaleOf = (page: Page) => page.locator(`${LB} .lightbox-image`).evaluate((el) => parseFloat(getComputedStyle(el).scale) || 1);

test("frames keep their ratio; a failed image shows its fallback, named by alt; a fallback URL is tried next", async ({ page }) => {
  const cover = page.locator(BASIC).nth(0);
  await expect(cover).toHaveAttribute("data-state", "loaded");
  const box = (await cover.boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
  // The placeholder fades out once it has loaded.
  await settled(page);
  expect(await cover.locator(".image-placeholder").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");

  const broken = page.locator(BASIC).nth(1);
  await expect(broken).toHaveAttribute("data-state", "error");
  await expect(broken.locator(".image-fallback")).toHaveAttribute("role", "img");
  await expect(broken.locator(".image-fallback")).toHaveAttribute("aria-label", "팀 단체 사진");
  await expect(broken.locator(".image-fallback-text")).toHaveText("이미지를 불러오지 못했습니다");
  const b = (await broken.boundingBox())!;
  expect(b.width / b.height).toBeCloseTo(4 / 3, 1);

  const backup = page.locator(BASIC).nth(2);
  await expect(backup).toHaveAttribute("data-state", "loaded");
  await expect(backup.locator("img")).toHaveAttribute("src", /^data:image\/svg/);
  // Lazy by default.
  await expect(page.getByTestId("cover")).toHaveAttribute("loading", "lazy");
});

test("contain shows the whole picture inside the frame", async ({ page }) => {
  await expect(page.getByTestId("contain")).toHaveCSS("object-fit", "contain");
  await expect(page.getByTestId("cover")).toHaveCSS("object-fit", "cover");
});

test("a preview opens a modal Lightbox that grows out of the thumbnail; Escape closes it and focus returns @cross", async ({ page }) => {
  const trigger = page.locator('[aria-labelledby="h-preview"] .image-trigger');
  await expect(trigger).toHaveAttribute("aria-label", "강릉 바다 크게 보기");
  const from = (await trigger.boundingBox())!;
  await stretch(page);
  await trigger.click();
  const lb = page.locator(LB);
  await expect(lb).toBeVisible();
  expect(await lb.evaluate((el) => el.matches(":modal"))).toBe(true);
  await expect(lb).toHaveAttribute("aria-label", "이미지 보기");
  // Early in the opening, the picture sits about where the thumbnail was and is about its size.
  expect(await seek(page, 0.02, LB)).toBeGreaterThan(0);
  const early = (await lb.locator(".lightbox-figure").boundingBox())!;
  expect(Math.abs(early.x + early.width / 2 - (from.x + from.width / 2))).toBeLessThan(from.width / 2);
  expect(early.width).toBeLessThan(from.width * 1.6);
  await release(page);
  await settled(page);
  const full = (await lb.locator(".lightbox-figure").boundingBox())!;
  expect(full.width).toBeGreaterThan(from.width * 1.5);
  // The close button has focus; the caption shows; a single image has no position or arrows.
  await expect(lb.locator(".lightbox-tools button").last()).toBeFocused();
  await expect(lb.locator(".lightbox-caption")).toHaveText("강릉 · 11월");
  await expect(lb.locator(".lightbox-nav")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(lb).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("a group steps through its photos in page order with ←/→ and the buttons; the position is announced", async ({ page }) => {
  // The placeholder over a thumbnail (positioned, so on top) lets the pointer through to its button.
  await thumb(page, 2).scrollIntoViewIfNeeded();
  const t = (await thumb(page, 2).boundingBox())!;
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".image-trigger")?.getAttribute("aria-label"), { x: t.x + t.width / 2, y: t.y + t.height / 2 })).toBe("주방: 나무 식탁 크게 보기");
  await thumb(page, 2).click();
  const lb = page.locator(LB);
  await expect(lb).toBeVisible();
  await expect(lb).toHaveAttribute("aria-label", "매물 사진");
  await expect(lb.locator(".lightbox-position")).toHaveText("2 / 4");
  await expect(lb.locator(".lightbox-position")).toHaveAttribute("aria-live", "polite");
  await expect(lb.locator(".lightbox-image")).toHaveAttribute("alt", "주방: 나무 식탁");
  await page.keyboard.press("ArrowRight");
  await expect(lb.locator(".lightbox-position")).toHaveText("3 / 4");
  await expect(lb.locator(".lightbox-caption")).toHaveText("침실 · 붙박이장");
  await lb.locator('.lightbox-nav[data-dir="next"]').click();
  await expect(lb.locator(".lightbox-position")).toHaveText("4 / 4");
  // Off at the end, but it keeps the focus the click gave it (aria-disabled), so the keys still reach the viewer.
  await expect(lb.locator('.lightbox-nav[data-dir="next"]')).toHaveAttribute("aria-disabled", "true");
  await expect(lb.locator('.lightbox-nav[data-dir="next"]')).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(lb.locator(".lightbox-position")).toHaveText("1 / 4");
  await expect(lb.locator('.lightbox-nav[data-dir="prev"]')).toHaveAttribute("aria-disabled", "true");
  // Closing returns focus to the thumbnail that opened it.
  await page.keyboard.press("Escape");
  await expect(thumb(page, 2)).toBeFocused();
});

test("zoom: buttons, + / − / 0 and the wheel; zoomed, the arrows and a drag pan instead of stepping", async ({ page }) => {
  await thumb(page, 1).click();
  const lb = page.locator(LB);
  await expect(lb).toBeVisible();
  await settled(page);
  const zoom = lb.locator(".lightbox-zoom");
  await expect(zoom).toHaveText("100%");
  await lb.getByRole("button", { name: "확대", exact: true }).click();
  await expect(zoom).toHaveText("150%");
  await page.keyboard.press("+");
  await expect(zoom).toHaveText("225%");
  await settled(page);
  expect(await scaleOf(page)).toBeCloseTo(2.25, 1);
  await expect(lb.locator(".lightbox-stage")).toHaveAttribute("data-zoomed");

  // Zoomed: → pans (the picture moves left), it doesn't step.
  const x0 = (await lb.locator(".lightbox-image").boundingBox())!.x;
  await page.keyboard.press("ArrowRight");
  await settled(page);
  await expect(lb.locator(".lightbox-position")).toHaveText("1 / 4");
  expect((await lb.locator(".lightbox-image").boundingBox())!.x).toBeLessThan(x0);
  // A drag pans too.
  const stage = (await lb.locator(".lightbox-stage").boundingBox())!;
  const before = (await lb.locator(".lightbox-image").boundingBox())!;
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width / 2 + 60, stage.y + stage.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  const after = (await lb.locator(".lightbox-image").boundingBox())!;
  expect(after.x - before.x).toBeGreaterThan(30);

  await page.keyboard.press("0");
  await expect(zoom).toHaveText("100%");
  await expect(lb.locator(".lightbox-stage")).not.toHaveAttribute("data-zoomed");
  // The wheel zooms in (up) and out (down).
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await page.mouse.wheel(0, -300);
  await expect.poll(async () => parseInt(await zoom.innerText())).toBeGreaterThan(100);
  await page.mouse.wheel(0, 3000);
  await expect(zoom).toHaveText("100%");
  await page.keyboard.press("-");
  await expect(zoom).toHaveText("100%"); // never below fit
});

test("the page behind is inert and does not scroll while open @cross", async ({ page }) => {
  await thumb(page, 1).click();
  await expect(page.locator(LB)).toBeVisible();
  const y = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.keyboard.press("Tab");
  expect(await page.evaluate((sel) => document.querySelector(sel)!.contains(document.activeElement), LB)).toBe(true);
});

test("reduced motion: it fades in place instead of growing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await thumb(page, 3).click();
  const lb = page.locator(LB);
  await expect(lb).toBeVisible();
  const kinds = await lb.evaluate((el) => el.getAnimations({ subtree: true }).flatMap((a) =>
    ((a.effect as KeyframeEffect).getKeyframes?.() ?? []).flatMap((k) => Object.keys(k).filter((p) => !["offset", "easing", "composite", "computedOffset"].includes(p)))));
  expect(kinds.filter((p) => p === "scale" || p === "translate" || p === "clipPath" || p === "transform")).toEqual([]);
  await release(page);
  await settled(page);
});

test("dark whatever the theme; right to left mirrors the arrows", async ({ page }) => {
  await go(page, "?dir=rtl");
  await thumb(page, 2).click();
  const lb = page.locator(LB);
  await expect(lb).toBeVisible();
  expect(await lb.evaluate((el) => getComputedStyle(el).colorScheme)).toContain("dark");
  const [prev, next] = await Promise.all([lb.locator('.lightbox-nav[data-dir="prev"]').boundingBox(), lb.locator('.lightbox-nav[data-dir="next"]').boundingBox()]);
  expect(prev!.x).toBeGreaterThan(next!.x);
  await page.keyboard.press("ArrowLeft"); // forward in RTL
  await expect(lb.locator(".lightbox-position")).toHaveText("3 / 4");
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="gallery"] .image-trigger').first().click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include(LB).analyze()).violations.map((v) => v.id)).toEqual([]);
});
