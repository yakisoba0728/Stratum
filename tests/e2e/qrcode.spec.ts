import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// QRCode (playground/pages/qrcode.tsx): payment codes (plain, with a logo, small) and an expiring sign-in code.

test.beforeEach(async ({ page }) => {
  await page.goto("/#qrcode");
  await page.evaluate(() => document.fonts.ready);
});

/** Relative luminance of a computed colour (rgb() or a colour space the engine resolved to). */
const luminance = (page: Page, selector: string, prop: "fill") =>
  page.locator(selector).first().evaluate((el, p) => {
    const c = document.createElement("canvas").getContext("2d")!;
    c.fillStyle = getComputedStyle(el)[p];
    c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
  }, prop);

for (const scheme of ["light", "dark"] as const) {
  test(`dark modules on a light ground in the ${scheme} theme, with strong contrast @cross`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const fg = await luminance(page, '[data-testid="pay"] .qrcode-modules', "fill");
    const bg = await luminance(page, '[data-testid="pay"] .qrcode-bg', "fill");
    expect(fg).toBeLessThan(bg);
    expect((bg + 0.05) / (fg + 0.05)).toBeGreaterThan(7);
  });
}

test("an image named by its value, square, with crisp module edges @cross", async ({ page }) => {
  const img = page.getByRole("img", { name: "주문 20261214-0042 결제 QR" });
  const b = (await img.boundingBox())!;
  expect(b.width).toBeCloseTo(160, 0);
  expect(b.height).toBeCloseTo(160, 0);
  expect(await img.evaluate((el) => getComputedStyle(el).shapeRendering)).toBe("crispedges");
  const small = (await page.getByTestId("small").boundingBox())!;
  expect(small.width).toBeCloseTo(96, 0);
});

test("the logo sits centred over a hole in the modules @cross", async ({ page }) => {
  const [logo, code] = await Promise.all([page.getByTestId("logo").locator(".qrcode-logo").boundingBox(), page.getByTestId("logo").boundingBox()]);
  expect(logo!.x + logo!.width / 2).toBeCloseTo(code!.x + code!.width / 2, 0);
  expect(logo!.width / code!.width).toBeGreaterThan(0.15);
  expect(logo!.width / code!.width).toBeLessThan(0.3);
  const [plain, holed] = await Promise.all(["pay", "logo"].map((id) => page.getByTestId(id).locator(".qrcode-modules").getAttribute("d")));
  expect(holed!.length).toBeLessThan(plain!.length * 1.6); // level H has more modules, the hole takes some away
});

test("expired: faded with a note; refresh shows a spinner, then a new code @cross", async ({ page }) => {
  const login = page.getByTestId("login");
  const before = await login.locator(".qrcode-modules").getAttribute("d");
  await page.getByTestId("expire").click();
  await expect(login.getByText("만료된 코드입니다")).toBeVisible();
  expect(Number(await login.locator(".qrcode-svg").evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.5);
  await login.getByRole("button", { name: "새로 고침" }).click();
  await expect(login).toHaveAttribute("aria-busy", "true");
  await expect(login.getByRole("progressbar", { name: "불러오는 중" })).toBeVisible();
  await expect(page.getByTestId("login-seq")).toHaveText("세션 2");
  await expect(login).not.toHaveAttribute("aria-busy", "true");
  expect(await login.locator(".qrcode-modules").getAttribute("d")).not.toBe(before);
});

test("forced colours: still black on white @cross", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  expect(await luminance(page, '[data-testid="pay"] .qrcode-modules', "fill")).toBeLessThan(0.01);
  expect(await luminance(page, '[data-testid="pay"] .qrcode-bg', "fill")).toBeGreaterThan(0.95);
});

test("no axe violations, expired cover included @chromium", async ({ page }) => {
  await page.getByTestId("expire").click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
