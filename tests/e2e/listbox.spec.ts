import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#listbox");
  await page.evaluate(() => document.fonts.ready);
});

const option = (page: Page, list: string, value: string) => page.locator(`[data-testid=${list}] [role=option][data-value="${value}"]`);
const chosen = (page: Page, list: string) =>
  page.locator(`[data-testid=${list}] [role=option][aria-selected=true]`).evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.value));

test("single: one Tab stop on the choice; the arrows move it and the choice follows, past the disabled option", async ({ page }) => {
  await page.locator("h1").click();
  await page.keyboard.press("Tab");
  await expect(option(page, "assignee", "jun")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(option(page, "assignee", "min")).toBeFocused(); // 박서연 is on leave
  await expect(page.getByTestId("assignee-log")).toHaveText("min");
  // No engine's keyboard has a "ㅈ" key to press: send the keydown a Hangul layout reports.
  await page.locator(":focus").dispatchEvent("keydown", { key: "ㅈ", bubbles: true, cancelable: true });
  await expect(option(page, "assignee", "daeun")).toBeFocused();
  await expect(page.getByTestId("assignee-log")).toHaveText("daeun");
  await page.keyboard.press("Home");
  await expect(page.getByTestId("assignee-log")).toHaveText("haneul");
  // The focused option wears the accent ring; the chosen one its tick.
  const ring = await option(page, "assignee", "haneul").evaluate((el) => getComputedStyle(el).boxShadow);
  expect(ring).toContain("inset");
  await settled(page);
  expect(await option(page, "assignee", "haneul").locator(":scope > svg").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  expect(await option(page, "assignee", "jun").locator(":scope > svg").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  // Tab leaves the list in one step.
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("assignee").locator(":focus")).toHaveCount(0);
});

test("a click chooses; a press on a disabled option neither chooses nor focuses it", async ({ page }) => {
  await option(page, "assignee", "daeun").click();
  await expect(page.getByTestId("assignee-log")).toHaveText("daeun");
  await expect(option(page, "assignee", "daeun")).toBeFocused();
  await option(page, "assignee", "seoyeon").click({ force: true });
  await expect(page.getByTestId("assignee-log")).toHaveText("daeun");
  await expect(option(page, "assignee", "daeun")).toBeFocused();
});

test("multiple: Space toggles, Shift+↓ adds, Ctrl+A all and none; a group heading stays pinned while the list scrolls", async ({ page }) => {
  await option(page, "channels", "mail-digest").click();
  expect(await chosen(page, "channels")).toEqual(["mail-mention", "mail-digest", "push-mention", "push-deadline"]);
  await page.keyboard.press("Space");
  expect(await chosen(page, "channels")).toEqual(["mail-mention", "push-mention", "push-deadline"]);
  await page.keyboard.press("Shift+ArrowDown");
  await expect(option(page, "channels", "mail-billing")).toBeFocused();
  expect(await chosen(page, "channels")).toEqual(["mail-mention", "mail-billing", "push-mention", "push-deadline"]);
  await page.keyboard.press("ControlOrMeta+a");
  await expect(page.getByTestId("channels-log")).toHaveText("8개 선택"); // the locked SMS option stays out
  await page.keyboard.press("ControlOrMeta+a");
  await expect(page.getByTestId("channels-log")).toHaveText("0개 선택");
  // End scrolls the last option into view; the heading of its group sits at the top edge over the options.
  await page.keyboard.press("End");
  await expect(option(page, "channels", "chat-release")).toBeFocused();
  await expect(option(page, "channels", "chat-release")).toBeInViewport();
  const list = page.getByTestId("channels");
  // By the box, not offsetTop: the list isn't positioned, so a group's offsetParent is further out.
  await list.evaluate((el) => {
    const g = [...el.querySelectorAll<HTMLElement>(".listbox-group")][1];
    el.scrollTop += g.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop + 30;
  });
  const pinned = await list.evaluate((el) => {
    const h = [...el.querySelectorAll<HTMLElement>(".listbox-group-label")][1];
    const r = h.getBoundingClientRect(), top = el.getBoundingClientRect().top + el.clientTop;
    const at = (y: number) => { const u = document.elementFromPoint(r.left + 20, y); return !!u && (u === h || h.contains(u)); };
    return { gap: Math.round(r.top - top), text: h.textContent, edge: at(top + 1), middle: at(r.top + r.height / 2) };
  });
  expect(pinned).toEqual({ gap: 0, text: "푸시 알림", edge: true, middle: true });
});

test("transfer: two multiple lists and the buttons between them move the chosen rows across", async ({ page }) => {
  await option(page, "hidden-cols", "담당자").click();
  await option(page, "hidden-cols", "태그").click();
  await page.getByTestId("show-cols").click();
  await expect(page.getByTestId("shown-cols").getByRole("option")).toHaveText(["이름", "담당자", "상태", "마감일", "태그"]);
  await expect(page.getByTestId("hidden-cols").getByRole("option")).toHaveCount(4);
  await expect(page.getByTestId("show-cols")).toBeDisabled();
  await option(page, "shown-cols", "상태").click();
  await page.getByTestId("hide-cols").click();
  await expect(page.getByTestId("shown-cols").getByRole("option")).toHaveText(["이름", "담당자", "마감일", "태그"]);
});

test("horizontal: ←/→ move along the row and choose; ↑/↓ do nothing", async ({ page }) => {
  await option(page, "sizes", "m").click();
  await page.keyboard.press("ArrowDown");
  await expect(option(page, "sizes", "m")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(option(page, "sizes", "l")).toBeFocused();
  expect(await chosen(page, "sizes")).toEqual(["l"]);
  const [a, b] = [await option(page, "sizes", "m").boundingBox(), await option(page, "sizes", "l").boundingBox()];
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(1);
  expect(b!.x).toBeGreaterThan(a!.x + a!.width - 1);
});

test("no axe violations, with a choice focused @chromium", async ({ page }) => {
  await option(page, "channels", "push-file").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
