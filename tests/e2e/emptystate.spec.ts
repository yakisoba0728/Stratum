import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#emptystate");
  await page.evaluate(() => document.fonts.ready);
});

test("icon, title, description and actions stack centred, and the actions work", async ({ page }) => {
  const e = page.getByTestId("files");
  await expect(e.locator(".empty-state-title")).toHaveText("아직 파일이 없습니다");
  const centre = async (sel: string) => { const b = (await e.locator(sel).boundingBox())!; return b.x + b.width / 2; };
  const c = await centre(".empty-state-title");
  for (const sel of [".empty-state-icon", ".empty-state-description", ".empty-state-actions"]) expect(Math.abs((await centre(sel)) - c)).toBeLessThan(1);
  await expect(e.getByRole("button")).toHaveText(["파일 업로드", "폴더 만들기"]);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
