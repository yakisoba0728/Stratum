import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// VirtualList (playground/pages/virtuallist.tsx): only the items near the view are in the page; the wheel, keyboard
// and scrollToIndex move the range; measured sizes correct the estimates without moving what is in view; a chat that
// starts at the end keeps its place when older items load above and follows new ones at the bottom; loading more at the
// end, with the page as the scroller; a focused item survives being scrolled away; horizontal and right to left.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#virtuallist`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const sel = (id: string) => `[data-testid="${id}"]`;
const items = (page: Page, id: string) => page.locator(`${sel(id)} .virtual-list-item`);
const indices = (page: Page, id: string) =>
  items(page, id).evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.index)));
const scrollTop = (page: Page, id: string) => page.locator(sel(id)).evaluate((el) => el.scrollTop);
/** The scroll position held still for a while: a wheel's animation is over (WebKit keeps going after the wheel), and
 *  with it the correction the list held until the scroll stopped (written at scrollend, or a moment after it). */
const resting = (page: Page, id: string) =>
  page.locator(sel(id)).evaluate((el) => new Promise<boolean>((r) => {
    const a = el.scrollTop;
    setTimeout(() => r(el.scrollTop === a), 300);
  }));
/** The item whose box is at the top edge of the scroller, and how far its top is from that edge. Index -1 while none
 *  is drawn there: a scroll set from script is rendered once its scroll event comes (WebKit: at the next frame). */
const topItem = (page: Page, id: string) =>
  page.locator(sel(id)).evaluate((sc) => {
    const top = sc.getBoundingClientRect().top;
    const el = [...sc.querySelectorAll<HTMLElement>(".virtual-list-item:not([data-kept])")].find((e) => e.getBoundingClientRect().bottom > top + 1);
    if (!el) return { index: -1, text: null, offset: 0 };
    return { index: Number(el.dataset.index), text: el.textContent, offset: Math.round(el.getBoundingClientRect().top - top) };
  });

test("100,000 contacts: a few dozen items in the page, each saying where it is in the whole @cross", async ({ page }) => {
  const n = await items(page, "contacts").count();
  expect(n).toBeGreaterThan(5);
  expect(n).toBeLessThan(30);
  const first = items(page, "contacts").first();
  await expect(first).toHaveAttribute("aria-setsize", "100000");
  await expect(first).toHaveAttribute("aria-posinset", "1");
  // The full length is kept by the spacer: the scroller is 100,000 × 52px tall.
  expect(await page.locator(sel("contacts")).evaluate((el) => el.scrollHeight)).toBeGreaterThan(5_000_000);
});

test("the wheel moves the range; the item at the top is the one the offset says @cross", async ({ page }) => {
  await page.locator(sel("contacts")).hover();
  await page.mouse.wheel(0, 52 * 200);
  await expect.poll(() => scrollTop(page, "contacts")).toBeGreaterThan(52 * 150);
  const st = await scrollTop(page, "contacts");
  await expect.poll(async () => (await topItem(page, "contacts")).index).toBe(Math.floor(st / 52));
  expect(Math.min(...(await indices(page, "contacts")))).toBeGreaterThan(100);
});

test("scrollToIndex: start, center and end put the item there", async ({ page }) => {
  const box = (await page.locator(sel("contacts")).boundingBox())!;
  const row = (i: number) => page.locator(`${sel("contacts")} .virtual-list-item[data-index="${i}"]`);
  await page.getByTestId("jump-index").fill("50000");
  for (const align of ["start", "center", "end"] as const) {
    await page.getByTestId("jump-align").click();
    await page.getByRole("option", { name: align, exact: true }).click();
    await page.getByTestId("jump").click();
    await expect(row(49999)).toBeVisible();
    await expect
      .poll(async () => {
        const r = (await row(49999).boundingBox())!;
        return Math.round(align === "start" ? r.y - box.y : align === "end" ? box.y + box.height - (r.y + r.height) : r.y + r.height / 2 - (box.y + box.height / 2));
      })
      .toBeLessThanOrEqual(1);
  }
});

test("keyboard: Tab into the list, then PageDown and End scroll it @cross", async ({ page, browserName }) => {
  const list = page.locator(sel("comments"));
  // The last Tab stop before the comments list is the last rendered contact's button. Focused without scrolling to it:
  // a scroll would render more contacts after it, and Tab would go to the next one.
  await page.locator(`${sel("contacts")} .virtual-list-item`).last().locator("button").evaluate((b: HTMLElement) => b.focus({ preventScroll: true }));
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(list).toBeFocused();
  // The whole list on screen: Firefox's focus scroll stops once its top edge shows, which leaves the end below the fold.
  await list.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.keyboard.press("PageDown");
  await expect.poll(() => scrollTop(page, "comments")).toBeGreaterThan(100);
  await page.keyboard.press("End");
  // The estimates were wrong all along: at the end, the last comment is really there and in view.
  await expect(page.locator(`${sel("comments")} .virtual-list-item[aria-posinset="2000"]`)).toBeInViewport({ timeout: 5000 });
});

test("variable heights: measured items correct the estimate without moving what is in view", async ({ page }) => {
  await page.locator(sel("comments")).evaluate((el) => (el.scrollTop = 20_000));
  // The items in view were measured: let the corrections settle, then read what is at the top.
  await expect.poll(async () => (await topItem(page, "comments")).index).toBeGreaterThan(100);
  await page.waitForTimeout(200);
  const before = await topItem(page, "comments");
  // An item above the view (still rendered in the overscan) grows: what is in view stays where it was.
  await page.locator(`${sel("comments")} .virtual-list-item[data-index="${before.index - 2}"] p`).evaluate((p) => (p.textContent += " 덧붙인 문장이 길어서 줄이 늘어납니다. ".repeat(6)));
  await page.waitForTimeout(100);
  const after = await topItem(page, "comments");
  expect(after.index).toBe(before.index);
  expect(Math.abs(after.offset - before.offset)).toBeLessThanOrEqual(1);
});

/** Two frames: the ResizeObserver reports of the layout before them are in. */
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

test("put away (display: none above the list, a tab panel) and back: the same item at the same place @cross", async ({ page }) => {
  const comments = page.locator(sel("comments"));
  await comments.evaluate((el) => (el.scrollTop = 20_000));
  await expect.poll(async () => (await topItem(page, "comments")).index).toBeGreaterThan(100);
  await expect.poll(() => resting(page, "comments")).toBe(true);
  const before = await topItem(page, "comments"), st = await scrollTop(page, "comments");
  // Every item measures 0 while there is no box, and the scroll position reads 0.
  await comments.evaluate((el) => (el.parentElement!.style.display = "none"));
  await frames(page);
  await comments.evaluate((el) => (el.parentElement!.style.display = ""));
  await frames(page);
  expect(await topItem(page, "comments")).toEqual(before);
  expect(await scrollTop(page, "comments")).toBe(st);
});

test("a chat put away while a message comes: back at the end, the new message in view @cross", async ({ page }) => {
  const chat = page.locator(sel("chat"));
  await chat.evaluate((el) => (el.style.display = "none"));
  await frames(page);
  await page.getByTestId("chat-send").click();
  await expect(page.getByTestId("chat-count")).toHaveText("41개");
  await chat.evaluate((el) => (el.style.display = ""));
  await expect.poll(() => chat.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(2);
  await expect(chat.locator(".virtual-list-item").last()).toHaveAttribute("aria-posinset", "41");
});

test("a chat: opens at the end, keeps its place when older messages load above, follows new ones @cross", async ({ page }) => {
  const chat = page.locator(sel("chat"));
  // At the end: the last message is in view.
  const [st, max] = await chat.evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight]);
  expect(Math.abs(st - max)).toBeLessThanOrEqual(2);
  // Scroll up to the top in long wheel turns: the older page loads (a busy row, then 30 more above), the message read
  // stays put. Messages come into the range above the view unmeasured (56px estimated, 48–110px really), and the
  // list holds those corrections until the scroll stops: WebKit animates a wheel turn, and a scrollTop write ends the
  // animation (written at once, one long turn stopped about 80px up).
  await chat.hover();
  const from = await scrollTop(page, "chat");
  await page.mouse.wheel(0, -1500);
  await expect.poll(() => resting(page, "chat")).toBe(true);
  // The turn went its way (1,500px, less the corrections written when it stopped: the messages above were taller).
  expect(from - (await scrollTop(page, "chat"))).toBeGreaterThan(900);
  // On to the top. Near it the corrections are written at once (the list can't start above its top), which may stop a
  // turn there: another one. Until the older page is asked for (the list goes busy), so the wheel can't go on to ask
  // for the one after it.
  for (let i = 0; i < 4 && !(await chat.getAttribute("aria-busy")) && (await page.getByTestId("chat-count").textContent()) === "40개"; i++) {
    await page.mouse.wheel(0, -1500);
    await expect.poll(() => resting(page, "chat")).toBe(true);
  }
  await expect(page.getByTestId("chat-count")).toHaveText("70개", { timeout: 4000 });
  // Read once the scroll is over (the page came in during a turn: anchored at once, what it held written when it stopped).
  await expect.poll(() => resting(page, "chat")).toBe(true);
  const read = await topItem(page, "chat");
  await page.waitForTimeout(100);
  expect((await topItem(page, "chat")).text).toBe(read.text);
  expect(await scrollTop(page, "chat")).toBeGreaterThan(30 * 40);
  // Away from the bottom a new message doesn't move the view.
  const was = await scrollTop(page, "chat");
  await page.getByTestId("chat-send").click();
  expect(Math.abs((await scrollTop(page, "chat")) - was)).toBeLessThanOrEqual(1);
  // At the bottom it is followed.
  await chat.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await page.getByTestId("chat-send").click();
  await expect.poll(() => chat.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(2);
});

test("the page as the scroller: more load at the end, with a busy row meanwhile", async ({ page }) => {
  const feed = page.locator(sel("feed"));
  // 30 loaded (only those near the view are in the page: the feed is far down it).
  await expect(items(page, "feed").first()).toHaveAttribute("aria-setsize", "30");
  await feed.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(feed.getByRole("status")).toBeVisible();
  await expect.poll(() => items(page, "feed").first().getAttribute("aria-setsize"), { timeout: 4000 }).toBe("60");
  await expect(feed).not.toHaveAttribute("aria-busy");
});

test("a focused item stays in the page when scrolled far away, and focus stays on it @cross", async ({ page, browserName }) => {
  const button = page.locator(`${sel("contacts")} .virtual-list-item[data-index="2"] button`);
  await button.focus();
  await page.locator(sel("contacts")).evaluate((el) => (el.scrollTop = 52 * 5000));
  await expect.poll(async () => Math.min(...(await indices(page, "contacts").then((a) => a.filter((i) => i !== 2))))).toBeGreaterThan(4000);
  await expect(button).toBeFocused();
  await expect(page.locator(`${sel("contacts")} .virtual-list-item[data-index="2"]`)).toHaveAttribute("data-kept", "");
  // Tab goes on from it, to what follows it in the page: the first contact rendered where the list is now.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect
    .poll(() => page.evaluate(() => Number(document.activeElement?.closest<HTMLElement>(".virtual-list-item")?.dataset.index ?? -1)))
    .toBeGreaterThan(4000);
  // No longer focused, the far-away item leaves the page.
  await expect(page.locator(`${sel("contacts")} .virtual-list-item[data-index="2"]`)).toHaveCount(0);
});

test("horizontal, and right to left: the strip scrolls sideways from the inline start @cross", async ({ page }) => {
  const strip = page.locator(sel("strip"));
  await expect(strip).toHaveAttribute("data-orientation", "horizontal");
  const n = await items(page, "strip").count();
  expect(n).toBeLessThan(20);
  await strip.evaluate((el) => (el.scrollLeft = 136 * 100));
  await expect.poll(async () => Math.min(...(await indices(page, "strip")))).toBeGreaterThan(90);
  await go(page, "?dir=rtl");
  const rtl = page.locator(sel("strip"));
  const [first, box] = await Promise.all([items(page, "strip").first().boundingBox(), rtl.boundingBox()]);
  // The first photo is at the right edge.
  expect(Math.abs(first!.x + first!.width - (box!.x + box!.width))).toBeLessThanOrEqual(12);
  await rtl.evaluate((el) => (el.scrollLeft = -136 * 100));
  await expect.poll(async () => Math.min(...(await indices(page, "strip")))).toBeGreaterThan(90);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
