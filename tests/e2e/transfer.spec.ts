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
const list = (page: Page, name: string) => members(page).getByRole("listbox", { name });
const names = (page: Page, name: string) => list(page, name).getByRole("option").evaluateAll((els) => els.map((e) => e.querySelector(".listbox-option-text > span")?.textContent));

test("check with the pointer, move right with the named button; the right side keeps the order things arrive in", async ({ page }) => {
  await list(page, "팀원").getByRole("option", { name: /서지민/ }).click();
  await list(page, "팀원").getByRole("option", { name: /이도윤/ }).click();
  await expect(members(page).getByText("6개 중 2개 선택")).toBeVisible();
  await members(page).getByRole("button", { name: "선택한 항목 추가" }).click();
  expect(await names(page, "프로젝트 멤버")).toEqual(["김하늘", "최유나", "이도윤", "서지민"]);
  await expect(members(page).getByRole("status")).toHaveText("2개를 프로젝트 멤버(으)로 옮김");
  await expect(members(page).getByRole("button", { name: "선택한 항목 추가" })).toBeFocused();
});

test("keyboard: Space and Shift+↓ check, Ctrl/⌘+A checks all, Tab to the button, Enter moves", async ({ page }) => {
  await list(page, "팀원").getByRole("option").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(members(page).getByText("6개 중 2개 선택")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+a");
  // 박서연 (on leave) is disabled: never checked.
  await expect(members(page).getByText("6개 중 5개 선택")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(members(page).getByRole("button", { name: "선택한 항목 추가" })).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await names(page, "팀원")).toEqual(["박서연"]);
});

test("select-all: mixed while some are checked; search with initials narrows it", async ({ page }) => {
  const all = members(page).getByRole("checkbox", { name: "팀원 모두 선택" });
  await list(page, "팀원").getByRole("option", { name: /이도윤/ }).click();
  expect(await all.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(true);
  await all.click();
  await expect(all).toBeChecked();
  await all.click();
  await expect(members(page).getByText("6개", { exact: true })).toBeVisible();
  await members(page).getByRole("searchbox", { name: "팀원 검색" }).fill("ㅈㅁ");
  expect(await names(page, "팀원")).toEqual(["서지민", "정민호"]);
  await all.click();
  await expect(members(page).getByText("6개 중 2개 선택")).toBeVisible();
  await members(page).getByRole("searchbox", { name: "팀원 검색" }).fill("없는");
  await expect(list(page, "팀원")).toContainText("찾는 항목이 없습니다");
});

test("form: one entry per member in order; reset brings the first members back", async ({ page }) => {
  await list(page, "프로젝트 멤버").getByRole("option", { name: /김하늘/ }).click();
  await members(page).getByRole("button", { name: "선택한 항목 빼기" }).click();
  await page.getByTestId("members-submit").click();
  await expect(page.getByTestId("members-sent")).toHaveText("choi");
  await page.getByTestId("members-reset").click();
  await page.getByTestId("members-submit").click();
  await expect(page.getByTestId("members-sent")).toHaveText("kim,choi");
});

test("sortable right side: drag a column by its grip to reorder; the keyboard too", async ({ page }) => {
  const right = page.getByTestId("columns").getByRole("list", { name: "보이는 열" });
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
  const [a, b] = await Promise.all([list(page, "팀원").boundingBox(), list(page, "프로젝트 멤버").boundingBox()]);
  expect(b!.y).toBeGreaterThan(a!.y + a!.height);
  const rot = await members(page).getByRole("button", { name: "선택한 항목 추가" }).locator("svg").evaluate((el) => getComputedStyle(el).rotate);
  expect(rot).toBe("90deg");
});

test("right to left: the source list is on the right and → points left", async ({ page }) => {
  await page.goto("/?dir=rtl#transfer");
  const [a, b] = await Promise.all([list(page, "팀원").boundingBox(), list(page, "프로젝트 멤버").boundingBox()]);
  expect(a!.x).toBeGreaterThan(b!.x);
  const scale = await members(page).getByRole("button", { name: "선택한 항목 추가" }).locator("svg").evaluate((el) => getComputedStyle(el).scale);
  expect(scale).toBe("-1 1");
});

test("no axe violations @chromium", async ({ page }) => {
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
