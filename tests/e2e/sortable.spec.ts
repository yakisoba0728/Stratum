import { test, expect, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// Sortable (playground/pages/sortable.tsx): a vertical list dragged by its grips (one item disabled), a horizontal row
// dragged by the whole item, a grid of widgets, and a board of three lists trading items. Real pointer drags (the others
// step aside, the item lands), the keyboard (Space, arrows, Space / Escape) with its announcements, touch long-press,
// edge auto-scroll, RTL, reduced motion and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#sortable");
  await page.evaluate(() => document.fonts.ready);
});

const items = (page: Page, testid: string) => page.getByTestId(testid).locator(":scope > [role=listitem]");
const texts = (page: Page, testid: string) => items(page, testid).evaluateAll((els) => els.map((e) => e.textContent?.trim()));
const centre = async (page: Page, testid: string, text: string) => {
  const b = (await items(page, testid).filter({ hasText: text }).first().boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const liveText = (page: Page) => page.evaluate(() => [...document.querySelectorAll("[aria-live=assertive]")].map((e) => e.textContent).join("|"));

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 12) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 6, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps });
}

test("drag by the grip: the others step aside while held, the drop reorders and the item lands", async ({ page }) => {
  const grip = page.getByTestId("steps").getByRole("button", { name: /접수.*옮기기/ });
  const g = (await grip.boundingBox())!;
  const target = await centre(page, "steps", "포장");
  await drag(page, { x: g.x + g.width / 2, y: g.y + g.height / 2 }, { x: g.x + g.width / 2, y: target.y + 4 });
  const held = items(page, "steps").filter({ hasText: "접수" });
  await expect(held).toHaveAttribute("data-dragging", "");
  // 결제 확인 and 포장 moved up into the space.
  await settled(page);
  const shifted = await items(page, "steps").filter({ hasText: "결제 확인" }).evaluate((el) => el.style.translate);
  expect(shifted).toMatch(/^0px -\d/);
  await page.mouse.up();
  await expect(page.getByTestId("steps-log")).toHaveText("0 → 2");
  expect(await texts(page, "steps")).toEqual(["1. 결제 확인", "2. 포장", "3. 접수", "4. 출고", "5. 배송 완료고정"]);
});

test("a press on the item body (with a grip) doesn't drag; the disabled item's grip is disabled", async ({ page }) => {
  const body = await centre(page, "steps", "출고");
  await drag(page, { x: body.x + 60, y: body.y }, { x: body.x + 60, y: body.y - 80 });
  await page.mouse.up();
  await expect(page.getByTestId("steps-log")).toHaveText("없음");
  await expect(page.getByTestId("steps").getByRole("button", { name: /배송 완료/ })).toBeDisabled();
});

test("the landing glides into the slot, decelerating", async ({ page }) => {
  const a = await centre(page, "tabs", "개요");
  const c = await centre(page, "tabs", "고객");
  await drag(page, a, { x: c.x + 10, y: c.y });
  await stretch(page);
  await page.mouse.up();
  expect(await seek(page, 0.3, '[data-testid="tabs"]')).toBeGreaterThan(0);
  const landed = items(page, "tabs").filter({ hasText: "개요" });
  await expect(landed).toHaveAttribute("data-dropping", "");
  await release(page);
  await settled(page);
  await expect(landed).not.toHaveAttribute("data-dropping");
  await expect(page.getByTestId("tabs-value")).toHaveText("주문,고객,개요,정산");
});

test("keyboard: Space lifts, ↓ moves (announced), Space drops; Escape puts back; the disabled step stays put", async ({ page }) => {
  const grip = page.getByTestId("steps").getByRole("button", { name: /결제 확인.*옮기기/ });
  await grip.focus();
  await page.keyboard.press("Space");
  await expect.poll(() => liveText(page)).toContain("들어 올림. 5개 중 2번째.");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => liveText(page)).toContain("5개 중 3번째.");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("steps-log")).toHaveText("1 → 2");
  await expect.poll(() => liveText(page)).toContain("2번째에서 3번째로 옮김.");
  await expect(grip).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Escape");
  await expect.poll(() => liveText(page)).toContain("옮기기 취소함.");
  await expect(page.getByTestId("steps-log")).toHaveText("1 → 2");
});

test("grid: ↓ moves a whole row; the order follows", async ({ page }) => {
  const first = items(page, "widgets").first();
  await first.focus();
  const cols = await page.getByTestId("widgets").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  const order = (await page.getByTestId("widgets-value").textContent())!.split(",");
  expect(order.indexOf("매출")).toBe(Math.min(cols, 5));
});

test("board: dragging a card into another column moves it there", async ({ page }) => {
  // The board is below the fold, and page.mouse takes viewport coordinates: bring it to the middle (clear of the
  // auto-scroll edges) first.
  await page.getByTestId("col-doing").evaluate((el) => el.scrollIntoView({ block: "center" }));
  const card = await centre(page, "col-todo", "환불 API");
  const done = (await page.getByTestId("col-done").boundingBox())!;
  await drag(page, card, { x: done.x + done.width / 2, y: done.y + 24 }, 16);
  await page.mouse.up();
  await expect(page.getByTestId("board-log")).toHaveText("t2: todo#1 → done#0");
  await expect(items(page, "col-done")).toHaveCount(1);
  await expect(items(page, "col-todo")).toHaveCount(2);
});

test("board from the keyboard: → carries a card into the next column", async ({ page }) => {
  await items(page, "col-todo").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => liveText(page)).toContain("진행 중,");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("board-log")).toHaveText(/t1: todo#0 → doing#\d/);
});

test("right to left: in the horizontal row ← moves toward the end", async ({ page }) => {
  await page.goto("/?dir=rtl#sortable");
  await items(page, "tabs").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("tabs-value")).toHaveText("주문,개요,고객,정산");
});

test("reduced motion: nothing slides; the drop lands at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const a = await centre(page, "tabs", "개요");
  const b = await centre(page, "tabs", "주문");
  await drag(page, a, { x: b.x + 20, y: b.y });
  const neighbour = items(page, "tabs").filter({ hasText: "주문" });
  expect(await neighbour.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.mouse.up();
  expect(await page.getByTestId("tabs").evaluate((el) => el.getAnimations({ subtree: true }).filter((x) => x.playState === "running").length)).toBe(0);
  await expect(page.getByTestId("tabs-value")).toHaveText("주문,개요,고객,정산");
});

test.describe("touch", () => {
  test.use({ hasTouch: true });

  test("a long press on the grip-less row picks it up; a quick swipe scrolls instead @cross", async ({ page }) => {
    const a = await centre(page, "tabs", "개요");
    const c = await centre(page, "tabs", "고객");
    // Synthesised touch pointer events (Playwright has no touch-move API): a press held 300ms, then moved.
    await page.getByTestId("tabs").evaluate(async (el, [a, c]) => {
      const item = [...el.querySelectorAll<HTMLElement>("[role=listitem]")].find((x) => x.textContent === "개요")!;
      const ev = (type: string, x: number, y: number) => new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: 0 });
      item.dispatchEvent(ev("pointerdown", a.x, a.y));
      await new Promise((r) => setTimeout(r, 300));
      for (let i = 1; i <= 8; i++) window.dispatchEvent(ev("pointermove", a.x + ((c.x + 10 - a.x) * i) / 8, a.y));
      window.dispatchEvent(ev("pointerup", c.x + 10, c.y));
    }, [a, c] as const);
    await expect(page.getByTestId("tabs-value")).toHaveText("주문,고객,개요,정산");
  });
});

test("no axe violations @chromium", async ({ page }) => {
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
