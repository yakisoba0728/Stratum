import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Transfer (playground/pages/transfer.tsx): two listboxes with search (Hangul initials), select-all (checked, mixed,
// clear), named move buttons, a disabled option, form submit and reset, the sortable right side (a real drag and the
// keyboard), the narrow stacked layout, RTL and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#transfer");
  await page.evaluate(() => document.fonts.ready);
});

const members = (page: Page) => page.getByTestId("members");
// The lists by CSS, not getByRole({ name }): they are named by aria-labelledby, and in Firefox Playwright's name lookup
// (it reads ariaLabelledByElements) crashed the content process once the lists had changed ("Page crashed" on :17, :27,
// :41; the Gecko bug in CONVENTIONS.md and splitview.spec.ts). Their names are checked after axe, in Chromium.
const list = (page: Page, side: "source" | "target") => members(page).locator(`.transfer-list[data-side="${side}"] [role=listbox]`);
const option = (page: Page, side: "source" | "target", text: string) => list(page, side).getByRole("option").filter({ hasText: text });
const names = (page: Page, side: "source" | "target") => list(page, side).getByRole("option").evaluateAll((els) => els.map((e) => e.querySelector(".listbox-option-text > span")?.textContent));

test("check with the pointer, move right with the named button; the right side keeps the order things arrive in", async ({ page }) => {
  await option(page, "source", "서지민").click();
  await option(page, "source", "이도윤").click();
  await expect(members(page).getByText("6개 중 2개 선택")).toBeVisible();
  await members(page).getByRole("button", { name: "선택한 항목 추가" }).click();
  expect(await names(page, "target")).toEqual(["김하늘", "최유나", "이도윤", "서지민"]);
  await expect(members(page).getByRole("status")).toHaveText("2개를 프로젝트 멤버(으)로 옮김");
  await expect(members(page).getByRole("button", { name: "선택한 항목 추가" })).toBeFocused();
});

test("keyboard: Space and Shift+↓ check, Ctrl/⌘+A checks all, Tab to the button, Enter moves", async ({ page }) => {
  await list(page, "source").getByRole("option").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(members(page).getByText("6개 중 2개 선택")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+a");
  // 박서연 (on leave) is disabled: never checked.
  await expect(members(page).getByText("6개 중 5개 선택")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(members(page).getByRole("button", { name: "선택한 항목 추가" })).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await names(page, "source")).toEqual(["박서연"]);
});

test("select-all: mixed while some are checked; search with initials narrows it", async ({ page }) => {
  const all = members(page).getByRole("checkbox", { name: "팀원 모두 선택" });
  await option(page, "source", "이도윤").click();
  expect(await all.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(true);
  await all.click();
  await expect(all).toBeChecked();
  await all.click();
  await expect(members(page).getByText("6개", { exact: true })).toBeVisible();
  await members(page).getByRole("searchbox", { name: "팀원 검색" }).fill("ㅈㅁ");
  expect(await names(page, "source")).toEqual(["서지민", "정민호"]);
  await all.click();
  await expect(members(page).getByText("6개 중 2개 선택")).toBeVisible();
  await members(page).getByRole("searchbox", { name: "팀원 검색" }).fill("없는");
  await expect(list(page, "source")).toContainText("찾는 항목이 없습니다");
});

test("form: one entry per member in order; reset brings the first members back", async ({ page }) => {
  await option(page, "target", "김하늘").click();
  await members(page).getByRole("button", { name: "선택한 항목 빼기" }).click();
  await page.getByTestId("members-submit").click();
  await expect(page.getByTestId("members-sent")).toHaveText("choi");
  await page.getByTestId("members-reset").click();
  await page.getByTestId("members-submit").click();
  await expect(page.getByTestId("members-sent")).toHaveText("kim,choi");
});

test("sortable right side: drag a column by its grip to reorder; the keyboard too", async ({ page }) => {
  // Below the fold, and page.mouse takes viewport coordinates: bring it to the middle (clear of the auto-scroll edges).
  await page.getByTestId("columns").evaluate((el) => el.scrollIntoView({ block: "center" }));
  const right = page.getByTestId("columns").locator('.transfer-list[data-side="target"] [role=list]');
  const grip = right.getByRole("button", { name: "주문 번호 옮기기" });
  const g = (await grip.boundingBox())!;
  const target = (await right.getByRole("listitem").filter({ hasText: "금액" }).boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2, g.y + 10, { steps: 2 });
  await page.mouse.move(g.x + g.width / 2, target.y + target.height / 2 + 6, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByTestId("columns-value")).toHaveText("고객,금액,주문 번호,상태");
  await right.getByRole("button", { name: "상태 옮기기" }).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Home");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("columns-value")).toHaveText("상태,고객,금액,주문 번호");
});

test("narrow: the lists stack and the buttons point down and up", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  const [a, b] = await Promise.all([list(page, "source").boundingBox(), list(page, "target").boundingBox()]);
  expect(b!.y).toBeGreaterThan(a!.y + a!.height);
  const rot = await members(page).getByRole("button", { name: "선택한 항목 추가" }).locator("svg").evaluate((el) => getComputedStyle(el).rotate);
  expect(rot).toBe("90deg");
});

test("right to left: the source list is on the right and → points left", async ({ page }) => {
  await page.goto("/?dir=rtl#transfer");
  const [a, b] = await Promise.all([list(page, "source").boundingBox(), list(page, "target").boundingBox()]);
  expect(a!.x).toBeGreaterThan(b!.x);
  const scale = await members(page).getByRole("button", { name: "선택한 항목 추가" }).locator("svg").evaluate((el) => getComputedStyle(el).scale);
  expect(scale).toBe("-1 1");
});

test("no axe violations @chromium", async ({ page }) => {
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  // Each list is named by its title (the rest of this file finds them by CSS).
  await expect(list(page, "source")).toHaveAccessibleName("팀원");
  await expect(list(page, "target")).toHaveAccessibleName("프로젝트 멤버");
  await expect(page.getByTestId("columns").locator('.transfer-list[data-side="target"] [role=list]')).toHaveAccessibleName("보이는 열");
});
