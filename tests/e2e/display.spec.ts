import { test, expect, settled, type Locator, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Alert, Card, Separator, Kbd and the .link class (playground/pages/display.tsx): static display pieces, so the tests
// check layout (alignment, padding, hairlines), the interactive card's stretched link and focus ring, and a11y.

const go = async (page: Page) => {
  await page.goto("/#display");
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const box = async (loc: Locator) => (await loc.boundingBox())!;
const css = (loc: Locator, prop: string) => loc.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), prop);
const centreY = (b: { y: number; height: number }) => b.y + b.height / 2;
/** Centre of an element's first line of text. */
const firstLine = async (loc: Locator) => (await box(loc)).y + parseFloat(await css(loc, "line-height")) / 2;

test("alert: the icon and close button sit on the title's first line; the actions go under the text", async ({ page }) => {
  const a = page.getByTestId("alert-warning");
  const title = a.locator(".alert-title");
  const line = await firstLine(title);
  expect(Math.abs(centreY(await box(a.locator(".alert-icon svg"))) - line)).toBeLessThan(1);
  expect(Math.abs(centreY(await box(a.locator(".alert-close"))) - line)).toBeLessThan(1);
  // The close button is in the top-right corner; the text column fills the space between icon and button.
  const ab = await box(a), close = await box(a.locator(".alert-close")), content = await box(a.locator(".alert-content"));
  expect(ab.x + ab.width - (close.x + close.width)).toBeCloseTo(8, 0);
  expect(close.x - (content.x + content.width)).toBeCloseTo(10, 0);
  const actions = await box(a.locator(".alert-actions"));
  expect(actions.x).toBeCloseTo(content.x, 0);
  expect(actions.y).toBeGreaterThan((await box(title)).y + (await box(title)).height);
  // Without a title, the icon centres on the first line of the body text.
  const s = page.getByTestId("alert-success");
  expect(Math.abs(centreY(await box(s.locator(".alert-icon svg"))) - (await firstLine(s.locator(".alert-content"))))).toBeLessThan(1);
  // The text keeps the body colour; the icon takes the tone.
  const body = await css(page.locator("main"), "color");
  expect(await css(s.locator(".alert-content"), "color")).toBe(body);
  expect(await css(s.locator(".alert-icon"), "color")).not.toBe(body);
  // icon={null}: the text starts at the padding.
  const plain = page.getByTestId("alert-plain");
  await expect(plain.locator(".alert-icon")).toHaveCount(0);
  expect((await box(plain.locator(".alert-content"))).x - (await box(plain)).x).toBeCloseTo(16, 0);
});

test("alert: no live role unless asked; a live one appears as role=alert; the keyboard can dismiss it", async ({ page }) => {
  await expect(page.locator('[data-testid="alerts"] [role="alert"], [data-testid="alerts"] [role="status"]')).toHaveCount(0);
  await page.getByTestId("upload").click();
  await expect(page.getByTestId("alert-danger")).toHaveAttribute("role", "alert");
  // Keyboard: Enter on the close button removes the warning, and the demo hands focus to its replacement.
  await page.locator('[data-testid="alert-warning"] .alert-close').focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("alert-warning")).toHaveCount(0);
  await expect(page.getByTestId("restore")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("alert-warning")).toBeVisible();
});

test("card: a plain card pads itself; with parts, the parts pad and the footer's hairline runs edge to edge", async ({ page }) => {
  const plain = page.getByTestId("card-plain");
  expect((await box(plain.locator("p").first())).x - (await box(plain)).x).toBeCloseTo(17, 0); // 1px border + 16
  const team = page.getByTestId("card-team"), tb = await box(team);
  expect(await css(team, "padding-top")).toBe("0px");
  const header = await box(team.locator(".card-header")), body = await box(team.locator(".card-body"));
  const footer = await box(team.locator(".card-footer"));
  expect(header.x).toBeCloseTo(tb.x + 1, 0);
  expect(header.width).toBeCloseTo(tb.width - 2, 0);
  expect(footer.width).toBeCloseTo(tb.width - 2, 0);
  expect(await css(team.locator(".card-footer"), "border-top-width")).toBe("1px");
  // The body tucks under the header (one padding between them, not two).
  expect(body.y).toBeCloseTo(header.y + header.height, 0);
  expect((await box(team.locator(".card-title"))).y - header.y).toBeCloseTo(16, 0);
  // Anything else in the header sits to the right of the title, on its line.
  const menu = await box(team.locator(".card-header .icon-btn"));
  expect(menu.x + menu.width).toBeCloseTo(header.x + header.width - 16, 0);
  expect(menu.y).toBeCloseTo((await box(team.locator(".card-title"))).y, 0);
  // padding="lg" is 24px.
  const billing = page.getByTestId("card-billing");
  expect((await box(billing.locator(".card-title"))).x - (await box(billing)).x).toBeCloseTo(25, 0);
});

test("card: the title link covers the whole card, other buttons stay clickable, and focus rings the card", async ({ page }) => {
  const card = page.getByTestId("project-pay");
  await card.scrollIntoViewIfNeeded(); // page.mouse takes viewport coordinates
  const cb = await box(card);
  // A click in the empty space under the description opens the project.
  await page.mouse.click(cb.x + cb.width - 12, (await box(card.locator(".card-description"))).y + 4);
  await expect(page.getByTestId("opened")).toHaveText("결제 흐름 정리");
  // The menu button is above the stretched link: it gets its own click.
  await page.getByTestId("menu-pay").click();
  await expect(page.getByTestId("opened")).toHaveText("결제 흐름 정리 메뉴");
  // Hover lifts it.
  await page.mouse.move(cb.x + 20, cb.y + cb.height / 2);
  await settled(page);
  expect(await css(card, "box-shadow")).not.toBe("none");
  // Keyboard focus on the link draws the ring around the card, not around the title text.
  await page.getByTestId("menu-web").focus();
  await page.keyboard.press("Tab");
  await expect(card.locator(".card-link")).toBeFocused();
  expect(await css(card, "outline-style")).toBe("solid");
  expect(await css(card.locator(".card-link"), "outline-style")).toBe("none");
  expect(await css(page.getByTestId("project-web"), "outline-style")).toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("opened")).toHaveText("결제 흐름 정리");
  // A card that is itself a link.
  await page.getByTestId("card-file").click();
  await expect(page.getByTestId("opened")).toHaveText("2026 회계 보고서.pdf");
});

test("separator: horizontal spans its container, vertical the height of its row; roles by decorative", async ({ page }) => {
  const h = page.getByTestId("sep-horizontal");
  const hb = await box(h), card = await box(page.getByTestId("card-schedule"));
  expect(hb.height).toBe(1);
  expect(hb.width).toBeCloseTo(card.width - 2 - 24, 0);
  await expect(h).toHaveAttribute("role", "none");
  const v = page.getByTestId("sep-v");
  const vb = await box(v), button = await box(page.getByTestId("toolbar").locator("button").first());
  expect(vb.width).toBe(1);
  expect(vb.height).toBeCloseTo(button.height, 0);
  await expect(v).toHaveAttribute("role", "separator");
  await expect(v).toHaveAttribute("aria-orientation", "vertical");
});

test("separator inside a paragraph: still in the <p>, vertical stands in the line, horizontal breaks it", async ({ page }) => {
  const p = page.getByTestId("sep-paragraph");
  // A <div> would have closed the paragraph in the parser; a <span> stays inside it.
  expect(await p.evaluate((el) => [...el.querySelectorAll(".separator")].every((s) => s.tagName === "SPAN" && s.parentElement === el))).toBe(true);
  const pb = await box(p), v = await box(page.getByTestId("sep-inline-v")), h = await box(page.getByTestId("sep-inline-h"));
  expect(v.width).toBe(1);
  expect(v.height).toBeGreaterThanOrEqual(12);
  expect(v.y).toBeLessThan(h.y); // on the first line
  expect(h.height).toBe(1);
  expect(h.width).toBeCloseTo(pb.width, 0);
});

test("kbd: Mod reads Ctrl off Apple platforms; one cap per key, styled like CommandPalette's", async ({ page }) => {
  const k = page.getByTestId("kbd-mod-k");
  await expect(k.locator("kbd")).toHaveText(["Ctrl", "K"]);
  const cap = k.locator("kbd").first();
  const mono = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.fontFamily = "var(--font-mono)";
    const f = getComputedStyle(probe).fontFamily;
    probe.remove();
    return f;
  });
  expect(await css(cap, "font-family")).toBe(mono);
  expect(await css(cap, "background-color")).not.toBe("rgba(0, 0, 0, 0)");
  // Caps sit on the text's line: the group's baseline matches the sentence's.
  const p = await box(page.getByTestId("kbd-inline")), kb = await box(k);
  expect(kb.y).toBeGreaterThanOrEqual(p.y - 1);
  expect(kb.y + kb.height).toBeLessThanOrEqual(p.y + p.height + 1);
  await expect(page.getByTestId("shortcuts").locator(".kbd-group").nth(1).locator("kbd")).toHaveText(["Ctrl", "Shift", "N"]);
});

test("kbd: on a Mac, Mod reads ⌘ and the modifiers their symbols", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "platform", { get: () => "MacIntel" }));
  await page.reload(); // a goto to the same URL only changes the hash, so the init script would not run
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("kbd-mod-k").locator("kbd")).toHaveText(["⌘", "K"]);
  await expect(page.getByTestId("shortcuts").locator(".kbd-group").nth(1).locator("kbd")).toHaveText(["⌘", "⇧", "N"]);
});

test("link: underlined apart from colour, firmer under the pointer, focus ring from the keyboard", async ({ page }) => {
  const link = page.getByTestId("link");
  expect(await css(link, "text-decoration-line")).toBe("underline");
  expect(await css(link, "color")).not.toBe(await css(page.getByTestId("link-text"), "color"));
  const before = await css(link, "text-decoration-color");
  await link.hover();
  await settled(page);
  expect(await css(link, "text-decoration-color")).not.toBe(before);
  // The button form looks the same as the anchor.
  const button = page.getByTestId("link-button");
  for (const prop of ["font-size", "text-decoration-line", "text-underline-offset", "padding-left", "background-color"]) expect(await css(button, prop)).toBe(await css(link, prop));
  await page.mouse.move(0, 0);
  await link.focus();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  expect(await css(button, "outline-style")).toBe("solid");
});

test("no axe violations @chromium", async ({ page }) => {
  await page.locator('[data-testid="upload"]').click();
  await expect(page.locator('[data-testid="alert-danger"]')).toBeVisible();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
