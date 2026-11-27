import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

const go = async (page: Page) => {
  await page.goto("/#start");
  await page.evaluate(() => document.fonts.ready);
};

test("it is the first page, so the playground opens on it", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-page", "start");
  await expect(page.locator(".pg-nav-link").first()).toHaveAttribute("href", "#start");
});

test("the copy buttons put the exact code on the clipboard", async ({ page, context, browserName }) => {
  // Records what reaches the real clipboard API; Chromium also reads the clipboard back (the others cannot here).
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    const real = navigator.clipboard.writeText.bind(navigator.clipboard);
    (window as unknown as { copied: string[] }).copied = [];
    navigator.clipboard.writeText = (text: string) => {
      (window as unknown as { copied: string[] }).copied.push(text);
      return real(text);
    };
  });
  await go(page);
  for (const id of ["install", "css", "react"]) {
    const block = page.getByTestId(`code-${id}`);
    const code = await block.locator("pre").textContent();
    await block.getByTestId(`copy-${id}`).click();
    await expect(block.getByRole("status")).toHaveText("복사했습니다");
    expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied.at(-1))).toBe(code);
    if (browserName === "chromium") expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  }
  expect(await page.getByTestId("code-install").locator("pre").textContent()).toBe("npm install @yakisoba0728/stratum-ui react react-dom");
});

test("a refused clipboard says so instead of claiming success", async ({ page }) => {
  await page.addInitScript(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("denied")); });
  await go(page);
  await page.getByTestId("copy-install").click();
  await expect(page.getByTestId("code-install").getByRole("status")).toHaveText(/복사하지 못했습니다/);
});

test("the live example follows the switch", async ({ page }) => {
  await go(page);
  const badge = page.getByTestId("example-badge");
  await expect(badge).toHaveText("켜짐");
  await page.getByTestId("example").getByText("알림 받기").click();
  await expect(page.getByTestId("example-switch")).not.toBeChecked();
  await expect(badge).toHaveText("꺼짐");
  await page.getByTestId("example-switch").focus();
  await page.keyboard.press("Space");
  await expect(badge).toHaveText("켜짐");
});

test("code blocks scroll sideways instead of widening the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await go(page);
  const pre = page.getByTestId("code-font").locator("pre");
  expect(await pre.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const theme of ["light", "dark"]) {
  test(`no axe violations (${theme}) @chromium`, async ({ page }) => {
    await go(page);
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
