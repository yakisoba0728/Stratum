import { test, expect, type Page, settled, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

const shown = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.matches(":popover-open"));

test.beforeEach(async ({ page }) => {
  await page.goto("/#hovercard");
  await page.evaluate(() => document.fonts.ready);
});

const CARD = "[data-testid=card-haneul]";
// The card now: opacity, place, width, whether it is open; null while hidden.
const now = (page: Page) =>
  page.getByTestId("card-haneul").evaluate((el) => {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return cs.display === "none" ? null : { o: +cs.opacity, y: r.y, x: r.x, w: (el as HTMLElement).offsetWidth, open: el.matches(":popover-open") ? 1 : 0 };
  });

test("shows after the pointer rests on the link, beside it, rising into place @chromium", async ({ page }) => {
  const link = page.getByTestId("link-haneul");
  const box = (await link.boundingBox())!;
  // Timed in the page: the round trips of a loaded test run would blur a check made from outside.
  await page.evaluate(() => {
    const w = window as unknown as { __t: number[] };
    w.__t = [];
    document.querySelector('[data-testid="link-haneul"]')!.addEventListener("pointerenter", () => w.__t.push(performance.now()), { once: true });
    document.querySelector('[data-testid="card-haneul"]')!.addEventListener("toggle", () => w.__t.push(performance.now()), { once: true });
  });
  await stretch(page); // the delays are fixed times, not motion tokens: only the entrance is stretched
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  const [entered, opened] = await page.evaluate(() => (window as unknown as { __t: number[] }).__t);
  expect(opened - entered).toBeGreaterThan(450);
  const s = (await scrub(page, CARD, 12, () => now(page))).filter((x) => x !== null);
  await release(page);
  await settled(page);
  const c = (await page.getByTestId("card-haneul").boundingBox())!;
  expect(Math.round(c.x)).toBe(Math.round(box.x)); // aligned with the link's start
  expect(c.y).toBeGreaterThan(box.y + box.height);
  // Mid-entrance: partly faded and a little higher than where it lands (it rises in), never blinking.
  const mid = s.filter((x) => x.o > 0.02 && x.o < 0.98);
  expect(mid.length, JSON.stringify(s)).toBeGreaterThan(2);
  expect(mid[0].y, JSON.stringify(s)).toBeLessThan(s.at(-1)!.y + 0.5);
  for (let i = 1; i < s.length; i++) expect(s[i].o, JSON.stringify(s)).toBeGreaterThanOrEqual(s[i - 1].o - 0.02);
  for (const x of s) expect(x.w).toBe(s[0].w);
});

test("stays while the pointer crosses into the card and works there; leaves a beat after @chromium", async ({ page }) => {
  const link = (await page.getByTestId("link-haneul").boundingBox())!;
  await page.mouse.move(link.x + 10, link.y + link.height / 2);
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  const card = (await page.getByTestId("card-haneul").boundingBox())!;
  // Down across the gap into the card.
  await page.mouse.move(card.x + 40, card.y + 30, { steps: 8 });
  await page.waitForTimeout(500);
  expect(await shown(page, "card-haneul")).toBe(true);
  const btn = page.getByTestId("message-haneul");
  await btn.hover();
  await page.waitForTimeout(400);
  expect(await shown(page, "card-haneul")).toBe(true);
  // Out to empty space: it waits a beat, then fades out in place.
  await page.getByTestId("card-haneul").evaluate((el) => {
    const w = window as unknown as { __t: number[] };
    w.__t = [];
    el.addEventListener("pointerleave", () => w.__t.push(performance.now()), { once: true });
    el.addEventListener("toggle", () => w.__t.push(performance.now()), { once: true });
  });
  const w = (await now(page))!.w;
  await stretch(page);
  await page.mouse.move(card.x + card.width + 200, card.y + card.height + 150, { steps: 4 });
  await expect.poll(() => shown(page, "card-haneul")).toBe(false);
  // Chromium (this test's only engine) holds the closing card by its own exit transitions (display, overlay), which the
  // scrub freezes with the fade: no clock involved.
  const s = (await scrub(page, CARD, 10, () => now(page))).filter((x) => x !== null);
  await release(page);
  const [left, closed] = await page.evaluate(() => (window as unknown as { __t: number[] }).__t);
  expect(closed - left).toBeGreaterThan(250);
  const leaving = s.filter((x) => !x.open);
  expect(leaving.filter((x) => x.o > 0.02 && x.o < 0.98).length, JSON.stringify(s)).toBeGreaterThan(0);
  for (let i = 1; i < leaving.length; i++) expect(leaving[i].o, JSON.stringify(s)).toBeLessThanOrEqual(leaving[i - 1].o + 0.02);
  for (const x of leaving) expect(x.w).toBe(w);
});

test("a pointer that passes over without resting never opens it", async ({ page }) => {
  const link = (await page.getByTestId("link-doyun").boundingBox())!;
  await page.mouse.move(link.x + 5, link.y + 5);
  await page.waitForTimeout(100);
  await page.mouse.move(link.x + 5, link.y + 200);
  await page.waitForTimeout(800);
  expect(await shown(page, "card-doyun")).toBe(false);
});

// Chromium and Firefox focus a clicked link (WebKit doesn't): that focus isn't the keyboard's, so it doesn't hold the card.
test("a click on the link doesn't keep the card once the pointer leaves @cross", async ({ page }) => {
  const link = (await page.getByTestId("link-haneul").boundingBox())!;
  await page.mouse.move(link.x + 10, link.y + link.height / 2);
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
  const card = (await page.getByTestId("card-haneul").boundingBox())!;
  await page.mouse.move(card.x + card.width + 200, card.y + card.height + 150, { steps: 4 });
  await expect.poll(() => shown(page, "card-haneul")).toBe(false);
});

// Safari's Tab skips links unless Option is held.
const keys = (browserName: string) => (browserName === "webkit" ? { tab: "Alt+Tab", back: "Alt+Shift+Tab" } : { tab: "Tab", back: "Shift+Tab" });

test("keyboard focus opens it; focus moving on closes it; Escape hides it @cross", async ({ page, browserName }) => {
  const { tab, back } = keys(browserName);
  // Shift+Tab from the button after it: a keyboard visit (programmatic focus is not one).
  await page.getByTestId("after").focus();
  await page.keyboard.press(back);
  await expect(page.getByTestId("link-event")).toBeFocused();
  await expect.poll(() => shown(page, "card-event")).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => shown(page, "card-event")).toBe(false);
  await expect(page.getByTestId("link-event")).toBeFocused();

  await page.keyboard.press(back);
  await expect(page.getByTestId("link-doyun")).toBeFocused();
  await expect.poll(() => shown(page, "card-doyun")).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => shown(page, "card-doyun")).toBe(false);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("link-event")).toBeFocused();
  await expect.poll(() => shown(page, "card-event")).toBe(true);
  // The event card has nothing to focus: Tab goes straight on, and the card goes at once.
  await page.keyboard.press(tab);
  await expect(page.getByTestId("after")).toBeFocused();
  await expect.poll(() => shown(page, "card-event")).toBe(false);
});

test("Tab goes into an open card's controls and on to what follows the trigger; Shift+Tab comes back", async ({ page, browserName }) => {
  const { tab, back } = keys(browserName);
  await page.getByTestId("link-doyun").focus();
  await page.keyboard.press(back);
  await expect(page.getByTestId("link-haneul")).toBeFocused();
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("message-haneul")).toBeFocused();
  await page.keyboard.press(back);
  await expect(page.getByTestId("link-haneul")).toBeFocused();
  expect(await shown(page, "card-haneul")).toBe(true);
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("profile-haneul")).toBeFocused();
  await page.waitForTimeout(400); // well past the close delay: focus in the card keeps it
  expect(await shown(page, "card-haneul")).toBe(true);
  // Past the last control: the link after the trigger, as if the card were inline; the card goes.
  await page.keyboard.press(tab);
  await expect(page.getByTestId("link-doyun")).toBeFocused();
  await expect.poll(() => shown(page, "card-haneul")).toBe(false);

  // Escape from inside the card brings focus back to the trigger.
  await page.keyboard.press(back);
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("message-haneul")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => shown(page, "card-haneul")).toBe(false);
  await expect(page.getByTestId("link-haneul")).toBeFocused();
  expect(await page.getByTestId("link-haneul").getAttribute("aria-details")).toBe(await page.getByTestId("card-haneul").getAttribute("id"));
});

test("align end lines the card up with the link's end", async ({ page }) => {
  const link = (await page.getByTestId("link-doyun").boundingBox())!;
  await page.mouse.move(link.x + 5, link.y + 5);
  await expect.poll(() => shown(page, "card-doyun")).toBe(true);
  const card = (await page.getByTestId("card-doyun").boundingBox())!;
  expect(Math.abs(card.x + card.width - (link.x + link.width))).toBeLessThanOrEqual(1);
});

test("reduced motion: a fade with no travel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const link = (await page.getByTestId("link-haneul").boundingBox())!;
  await page.mouse.move(link.x + 10, link.y + 5);
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  const cs = await page.getByTestId("card-haneul").evaluate((el) => ({ scale: getComputedStyle(el).scale, translate: getComputedStyle(el).translate }));
  expect(["none", "1"]).toContain(cs.scale);
  expect(["none", "0px", "0px 0px"]).toContain(cs.translate);
});

test("no axe violations with a card open, and with focus inside it @chromium", async ({ page, browserName }) => {
  const link = (await page.getByTestId("link-haneul").boundingBox())!;
  await page.mouse.move(link.x + 10, link.y + 5);
  await expect.poll(() => shown(page, "card-haneul")).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const { tab, back } = keys(browserName);
  await page.getByTestId("link-doyun").focus();
  await page.keyboard.press(back);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("message-haneul")).toBeFocused();
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test.describe("touch @cross", () => {
  test.use({ hasTouch: true });
  test("a tap never opens it @cross", async ({ page }) => {
    const link = (await page.getByTestId("link-haneul").boundingBox())!;
    await page.touchscreen.tap(link.x + 10, link.y + 5);
    await page.waitForTimeout(900);
    expect(await shown(page, "card-haneul")).toBe(false);
  });
});
