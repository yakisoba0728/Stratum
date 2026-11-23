import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { readdirSync } from "node:fs";

// Dark theme regressions: every playground page and the common overlays pass axe (colour contrast included) under
// <html data-theme="dark">, and the core surfaces really take the dark token values.
test.describe.configure({ timeout: 60_000 });

const pages = readdirSync(new URL("../../playground/pages", import.meta.url)).filter((f) => f.endsWith(".tsx")).map((f) => f.slice(0, -4));

/** Opens a page and picks 다크 in the playground's theme select (App drops a data-theme set before it mounts). */
async function dark(page: Page, id: string) {
  await page.goto(`/#${id}`);
  await expect(page.locator("main")).toHaveAttribute("data-page", id);
  await page.locator(".pg-nav select").selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => document.fonts.ready);
}
/** Waits out entry and spread transitions: a half-faded layer is not what the reader ends up seeing. */
const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const axe = async (page: Page, include?: string) => {
  await settled(page);
  const builder = new AxeBuilder({ page });
  const r = await (include ? builder.include(include) : builder).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const style = (page: Page, sel: string, prop: string, pseudo?: string) =>
  page.locator(sel).first().evaluate((el, [prop, pseudo]) => getComputedStyle(el, pseudo).getPropertyValue(prop!), [prop, pseudo]);
/** A token as this engine computes it, for mixed tokens whose serialisation differs per engine. */
const token = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = `var(${name})`;
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);

// Plain-hex dark token values (scripts/tokens.mjs).
const DARK = {
  text: "rgb(232, 233, 235)",
  surface: "rgb(22, 23, 26)",
  raised: "rgb(29, 31, 35)",
  accent: "rgb(141, 180, 220)",
  accentText: "rgb(16, 18, 20)",
  tooltipText: "rgb(236, 238, 240)",
};

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const id of pages) {
  test(`${id}: no axe violations in dark @chromium`, async ({ page }) => {
    await dark(page, id);
    await axe(page);
  });
}

test("core surfaces take the dark tokens, and native controls and scrollers render dark", async ({ page }) => {
  await dark(page, "dialog");
  const bgDark = await token(page, "--color-bg");
  await expect.poll(() => style(page, "body", "background-color")).toBe(bgDark);
  await expect.poll(() => style(page, "main h1", "color")).toBe(DARK.text);
  await expect.poll(() => style(page, "html", "color-scheme")).toBe("dark");

  await page.locator('[data-testid="open-form"]').click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog).toBeVisible();
  await expect.poll(() => style(page, "dialog[open]", "background-color")).toBe(DARK.raised);
  await expect.poll(() => style(page, "dialog[open]", "color-scheme")).toBe("dark");
  await expect.poll(() => style(page, "dialog[open] select", "color-scheme")).toBe("dark");
  await expect.poll(() => style(page, 'dialog[open] button[type="submit"]', "background-color")).toBe(DARK.accent);
  await expect.poll(() => style(page, 'dialog[open] button[type="submit"]', "color")).toBe(DARK.accentText);
  await axe(page, "dialog[open]");

  // The light theme still has its own values (the dark ones are not leaking into light).
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.locator(".pg-nav select").selectOption("light");
  await expect.poll(() => style(page, "body", "background-color")).not.toBe(bgDark);
  await expect.poll(() => style(page, "body", "background-color")).toBe(await token(page, "--color-bg"));
  await expect.poll(() => style(page, "main h1", "color")).toBe("rgb(27, 30, 35)");
});

test("a scrolling list and its panel render dark", async ({ page }) => {
  await dark(page, "splitview");
  const list = page.locator("main .overflow-y-auto").first();
  expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  expect(await list.evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
  await expect.poll(() => style(page, "main section", "background-color")).toBe(DARK.surface);
});

test("tooltip: the shortcut chip stays readable in dark", async ({ page }) => {
  await dark(page, "tooltip");
  const b = (await page.locator('[data-testid="bold"]').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect.poll(() => page.evaluate(() => !!document.getElementById("st-tooltip")?.matches(":popover-open"))).toBe(true);
  await expect.poll(() => style(page, "#st-tooltip kbd", "color")).toBe(DARK.tooltipText);
  await axe(page);
  // Light keeps the hint colour.
  await page.locator(".pg-nav select").selectOption("light");
  await expect.poll(() => style(page, "#st-tooltip kbd", "color")).toBe("rgb(169, 174, 182)");
});

const overlays: { name: string; id: string; open: (page: Page) => Promise<unknown>; within: string }[] = [
  { name: "menu", id: "menu", open: (p) => p.locator('[data-testid="sort"]').click(), within: ".menu:popover-open" },
  { name: "popover", id: "popover", open: (p) => p.locator('[data-testid="view"]').click(), within: ":popover-open" },
  { name: "combobox list", id: "combobox", open: async (p) => { await p.locator('[data-testid="city"] input, input[data-testid="city"]').first().click(); await p.keyboard.press("ArrowDown"); }, within: "[role=listbox]" },
  { name: "command palette", id: "commandpalette", open: async (p) => { await p.locator("main .btn-secondary").first().click(); await p.keyboard.press("ArrowDown"); }, within: "dialog[open]" },
  { name: "drawer", id: "drawer", open: (p) => p.locator('[data-testid="open-end"]').click(), within: "dialog[open]" },
  { name: "date picker", id: "datepicker", open: (p) => p.locator('[data-testid="form"] button[aria-label="달력 열기"]').first().click(), within: ":popover-open" },
];
for (const o of overlays) {
  test(`${o.name}: open in dark, raised and with no axe violations @chromium`, async ({ page }) => {
    await dark(page, o.id);
    await o.open(page);
    const panel = page.locator(o.within).first();
    await expect(panel).toBeVisible();
    expect(await panel.evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
    await axe(page);
  });
}

test("toasts: every tone passes axe in dark @chromium", async ({ page }) => {
  await dark(page, "toast");
  for (const id of ["saved", "error", "undo", "info"]) await page.locator(`[data-testid="${id}"]`).click();
  const b = (await page.locator(".toast").last().boundingBox())!;
  await page.mouse.move(b.x + 40, b.y + b.height / 2); // hover spreads the stack and holds the timers
  await expect(page.locator(".toast")).toHaveCount(4);
  await axe(page);
});
