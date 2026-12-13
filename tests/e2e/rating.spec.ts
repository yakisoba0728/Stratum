import { test, expect, type Page, stretch, scrub, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Rating (playground/pages/rating.tsx): native radios in a radiogroup. One Tab stop, ←/→ (Home/End) choose without
// wrapping, pressing the chosen star again clears it, the pointer previews, half steps, read-only as one image, a form
// submits and resets it, Field gives it a label and required.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#rating`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const DELIVERY = '[data-testid="delivery"]';
const radio = (page: Page, root: string, v: number | string) => page.locator(`${root} input[type="radio"][value="${v}"]`);
const checked = (page: Page, root: string) => page.locator(root).evaluate((el) => (el.querySelector("input:checked") as HTMLInputElement | null)?.value ?? "0");
const fills = (page: Page, root: string) =>
  page.locator(`${root} .rating-star`).evaluateAll((stars) => stars.map((s) => parseFloat(getComputedStyle(s).getPropertyValue("--rating-fill")) || 0));

test("a radiogroup named by its Field; one Tab stop; the radios are named by their value", async ({ page }) => {
  const group = page.locator(DELIVERY);
  await expect(group).toHaveAttribute("role", "radiogroup");
  const labelledby = await group.getAttribute("aria-labelledby");
  expect(await page.locator(`[id="${labelledby}"]`).innerText()).toContain("배송 만족도");
  await expect(group).toHaveAttribute("aria-describedby", /.+/);
  await expect(radio(page, DELIVERY, 3)).toHaveAttribute("aria-label", "3점");
  // Tab lands on the group once (the first radio, nothing chosen) and the next Tab leaves it.
  await radio(page, DELIVERY, 1).focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest(".rating")?.getAttribute("data-testid"))).toBe("product");
});

test("keys: → and ← step without wrapping, Home and End; ← from 1 clears", async ({ page }) => {
  await radio(page, DELIVERY, 1).focus();
  await page.keyboard.press("ArrowRight");
  expect(await checked(page, DELIVERY)).toBe("1");
  await page.keyboard.press("End");
  expect(await checked(page, DELIVERY)).toBe("5");
  await page.keyboard.press("ArrowRight"); // no wrap to 1
  expect(await checked(page, DELIVERY)).toBe("5");
  await expect(radio(page, DELIVERY, 5)).toBeFocused();
  await page.keyboard.press("Home");
  expect(await checked(page, DELIVERY)).toBe("1");
  await page.keyboard.press("ArrowLeft");
  expect(await checked(page, DELIVERY)).toBe("0");
  expect(await fills(page, DELIVERY)).toEqual([0, 0, 0, 0, 0]);
});

test("a click chooses, the chosen star pops; clicking it again clears", async ({ page }) => {
  await stretch(page);
  await page.locator(`${DELIVERY} .rating-star`).nth(3).click();
  expect(await checked(page, DELIVERY)).toBe("4");
  // The pop's spring is quick: its peak comes early in the run (halfway through the time it is back near the rest
  // size), so walk it and take the largest. It peaks above the 1.12 a hovered star rests at, and ends there, not at 1.
  const star = `${DELIVERY} .rating-star:nth-child(4)`;
  const scale = () => page.locator(star).evaluate((el) => parseFloat(getComputedStyle(el).scale) || 1);
  const sizes = await scrub(page, star, 20, scale);
  expect(Math.max(...sizes)).toBeGreaterThan(1.15);
  expect(sizes.at(-2)).toBeCloseTo(1.12, 2);
  expect(sizes.at(-1)).toBeCloseTo(1.12, 2);
  await release(page);
  await settled(page);
  expect(await fills(page, DELIVERY)).toEqual([1, 1, 1, 1, 0]);
  await page.locator(`${DELIVERY} .rating-star`).nth(3).click();
  // The radio itself is unchecked, not only the value (a cancelled click would have the browser re-check it).
  await expect.poll(() => checked(page, DELIVERY)).toBe("0");
  await page.mouse.move(0, 0);
  await expect.poll(() => fills(page, DELIVERY)).toEqual([0, 0, 0, 0, 0]);
});

test("the pointer previews (and says so); leaving shows the value again", async ({ page }) => {
  const STAY = '[data-testid="stay"]';
  await expect(page.getByTestId("stay-word")).toHaveText("좋아요");
  await page.locator(`${STAY} .rating-star`).nth(1).hover();
  await expect(page.getByTestId("stay-word")).toHaveText("그저 그래요"); // the page's word for 2
  await expect.poll(() => fills(page, STAY)).toEqual([1, 1, 0, 0, 0]);
  expect(await checked(page, STAY)).toBe("4"); // a preview chooses nothing
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("stay-word")).toHaveText("좋아요");
  await expect.poll(() => fills(page, STAY)).toEqual([1, 1, 1, 1, 0]);
});

test("half steps: the left half of a star is .5; → moves by halves", async ({ page }) => {
  const P = '[data-testid="product"]';
  expect(await checked(page, P)).toBe("3.5");
  expect(await fills(page, P)).toEqual([1, 1, 1, 0.5, 0]);
  const star = (await page.locator(`${P} .rating-star`).nth(1).boundingBox())!;
  await page.mouse.click(star.x + star.width * 0.25, star.y + star.height / 2);
  expect(await checked(page, P)).toBe("1.5");
  await page.keyboard.press("ArrowRight");
  expect(await checked(page, P)).toBe("2");
});

test("a form submits the named values and needs the required one; reset restores them", async ({ page }) => {
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("sent")).toHaveText("");
  expect(await radio(page, DELIVERY, 1).evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  await page.locator(`${DELIVERY} .rating-star`).nth(4).click();
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("sent")).toHaveText('{"delivery":"5","product":"3.5"}');
  await page.getByTestId("reset").click();
  await expect.poll(() => checked(page, DELIVERY)).toBe("0");
  expect(await checked(page, '[data-testid="product"]')).toBe("3.5");
});

test("read-only is one image with its value in words; fractions fill exactly", async ({ page }) => {
  const R = page.getByTestId("readonly");
  await expect(R).toHaveAttribute("role", "img");
  await expect(R).toHaveAttribute("aria-label", "5점 만점에 4.3점");
  await expect(R.locator("input")).toHaveCount(0);
  // 4.3: four full stars and three tenths of the fifth.
  const f = await fills(page, '[data-testid="readonly"]');
  expect(f.slice(0, 4)).toEqual([1, 1, 1, 1]);
  expect(f[4]).toBeCloseTo(0.3, 2);
});

test("right to left: the first star is on the right and → lowers", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [a, b] = await page.locator(`${DELIVERY} .rating-star`).evaluateAll((s) => s.slice(0, 2).map((e) => e.getBoundingClientRect().left));
  expect(a!).toBeGreaterThan(b!);
  await radio(page, DELIVERY, 1).focus();
  await page.keyboard.press("ArrowLeft");
  expect(await checked(page, DELIVERY)).toBe("1");
  await page.keyboard.press("ArrowLeft");
  expect(await checked(page, DELIVERY)).toBe("2");
  await page.keyboard.press("ArrowRight");
  expect(await checked(page, DELIVERY)).toBe("1");
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="submit"]').click(); // the required one now invalid
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
