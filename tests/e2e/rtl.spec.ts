import { test, expect, type Page, type Locator, settled, stretch, seek, release } from "./fixtures";

// Right to left: the playground puts dir="rtl" on <html> from `?dir=rtl`. Layout, motion and keys mirror; each
// component's own spec covers LTR. Nothing here differs between engines (logical properties and :dir() are everywhere),
// so it runs in Chromium only.
const go = async (page: Page, id: string) => {
  await page.goto(`/?dir=rtl#${id}`);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.dir)).toBe("rtl");
};
const rect = (l: Locator) => l.evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, w: r.width }; });
const px = (l: Locator, ...props: string[]) => l.evaluate((el, props) => props.map((p) => parseFloat(getComputedStyle(el).getPropertyValue(p))), props);

test.use({ viewport: { width: 1280, height: 800 } });

test("Drawer: start opens from the right edge and slides in from the right; end from the left", async ({ page }) => {
  await go(page, "drawer");
  const vw = 1280, d = page.getByTestId("drawer-notices");

  await stretch(page);
  await page.getByTestId("open-start").click();
  await expect(d).toHaveAttribute("open", "");
  expect(await seek(page, 0.3, '[data-testid="drawer-notices"]')).toBeGreaterThan(0);
  const mid = await rect(d);
  await release(page);
  await settled(page);
  const end = await rect(d);
  expect(Math.abs(end.r - vw)).toBeLessThan(1.5); // attached to the right edge
  expect(mid.l).toBeGreaterThan(end.l + 4); // on its way in from the right
  // The rounded corners face the page (the left), the attached side is square.
  const [tl, tr] = await px(d, "border-top-left-radius", "border-top-right-radius");
  expect(tl).toBeGreaterThan(0);
  expect(tr).toBe(0);
  // Its header's wider padding is on the start side (the right).
  const [pl, pr] = await px(d.locator(".drawer-header"), "padding-left", "padding-right");
  expect([pl, pr]).toEqual([12, 24]);
  await page.keyboard.press("Escape");
  await expect(d).not.toHaveAttribute("open", "");
  await settled(page);

  await page.getByTestId("open-end").click();
  await expect(d).toHaveAttribute("open", "");
  await settled(page);
  expect(Math.abs((await rect(d)).l)).toBeLessThan(1.5); // the end edge is the left
});

test("Popover and Menu: align start lines up with the trigger's right edge", async ({ page }) => {
  await go(page, "popover");
  const trigger = page.getByTestId("help"), panel = page.getByTestId("help-popover");
  await trigger.click();
  await expect.poll(() => panel.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  const t = await rect(trigger), p = await rect(panel);
  expect(Math.abs(p.r - t.r)).toBeLessThan(2);
  expect(await panel.evaluate((el) => el.style.transformOrigin)).toMatch(/^right /);
  // The title row's wider padding is on the start side (the right).
  const [pl, pr] = await px(panel.locator(".popover-head"), "padding-left", "padding-right");
  expect([pl, pr]).toEqual([8, 16]);

  await go(page, "menu");
  const sort = page.getByTestId("sort"), menu = page.getByTestId("sort-menu");
  await sort.click();
  await expect.poll(() => menu.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  const st = await rect(sort), m = await rect(menu);
  expect(Math.abs(m.r - st.r)).toBeLessThan(2);
  // A button's leading icon side is the right: its smaller padding moves there.
  const [bl, br] = await px(sort, "padding-left", "padding-right");
  expect([bl, br]).toEqual([12, 8]);
});

test("Tabs: → moves back toward the start, and the underline sits under the selected tab", async ({ page }) => {
  await go(page, "tabs");
  const row = page.getByTestId("page-tabs");
  const tab = (name: string) => row.locator('[role="tab"]', { hasText: name });
  // The first tab is on the right.
  expect((await rect(tab("개요"))).l).toBeGreaterThan((await rect(tab("활동"))).l);
  await tab("활동").click();
  await expect(tab("활동")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tab("개요")).toHaveAttribute("aria-selected", "true");
  await expect(tab("개요")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(tab("활동")).toHaveAttribute("aria-selected", "true");
  await settled(page);
  const line = await row.evaluate((el) => {
    const cs = getComputedStyle(el, "::after"), r = el.getBoundingClientRect(), l = r.left + (parseFloat(cs.translate) || 0);
    return { l, r: l + parseFloat(cs.width) };
  });
  const t = await rect(tab("활동"));
  expect(Math.abs(line.l - t.l)).toBeLessThan(1.5);
  expect(Math.abs(line.r - t.r)).toBeLessThan(1.5);
});

test("Calendar: → is the day before, the arrows point outward and a range band reaches the other way", async ({ page }) => {
  await go(page, "datepicker");
  const cal = page.locator('.calendar[aria-label="회의 날짜"]');
  const day = cal.locator('.calendar-day[tabindex="0"]');
  await day.focus();
  expect(await day.getAttribute("data-day")).toBe("2026-11-23");
  const before = await rect(day);
  await page.keyboard.press("ArrowRight");
  const now = cal.locator(".calendar-day:focus");
  await expect(now).toHaveAttribute("data-day", "2026-11-22");
  // 11-22 is the Sunday that starts the row: the row's right end, so → moved right on screen too.
  expect((await rect(now)).l).toBeGreaterThan(before.l);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(cal.locator(".calendar-day:focus")).toHaveAttribute("data-day", "2026-11-24");
  // Previous month is on the right; its chevron is mirrored.
  const [prev, next] = [cal.locator(".calendar-head > .icon-btn").first(), cal.locator(".calendar-head > .icon-btn").last()];
  expect((await rect(prev)).l).toBeGreaterThan((await rect(next)).l);
  expect(await prev.locator("svg").evaluate((el) => getComputedStyle(el).scale)).toBe("-1 1");

  const trip = page.locator('.calendar[aria-label="여행 기간"]');
  const band = (end: string) => trip.locator(`td[data-range="${end}"]`).evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(await band("start")).toContain("to left");
  expect(await band("end")).toContain("to right");
});

test("Slider: min is on the right, and → lowers the value while the thumb moves right", async ({ page }) => {
  await go(page, "slider");
  const slider = page.getByTestId("volume"), input = slider.locator("input"), thumb = slider.locator(".slider-thumb");
  const centre = async () => { const b = await rect(thumb); return b.l + b.w / 2; };
  await input.focus();
  // 40% from the right end.
  let track = await rect(slider);
  expect(Math.abs((await centre()) - (track.r - track.w * 0.4))).toBeLessThan(2);
  const x0 = await centre();
  await page.keyboard.press("ArrowRight");
  await expect(input).toHaveValue("39");
  await settled(page);
  expect(await centre()).toBeGreaterThan(x0);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(input).toHaveValue("41");
  // A press near the right end sets a low value.
  track = await rect(slider);
  await page.mouse.click(track.r - track.w * 0.1, track.t + 10);
  await expect(input).toHaveValue("10");
});

test("Pagination: previous is on the right and both chevrons are mirrored", async ({ page }) => {
  await go(page, "pagination");
  const nav = page.getByTestId("short");
  const prev = nav.locator(".pagination-prev"), next = nav.locator(".pagination-next");
  expect((await rect(prev)).l).toBeGreaterThan((await rect(next)).l);
  for (const b of [prev, next]) expect(await b.locator("svg").evaluate((el) => getComputedStyle(el).scale)).toBe("-1 1");
});
