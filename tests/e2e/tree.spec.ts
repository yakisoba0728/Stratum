import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// Tree (playground/pages/tree.tsx): APG tree view keys, roving focus, the branch height easing from where it is (as
// Accordion's), single / multiple / checkbox choosing, lazy children with a spinner, form submit and reset, RTL and
// reduced motion.

test.beforeEach(async ({ page }) => {
  await page.goto("/#tree");
  await page.evaluate(() => document.fonts.ready);
});

const node = (page: Page, tree: string, id: string) => page.locator(`[data-testid="${tree}"] [role=treeitem][data-id="${id}"]`);
const focusedId = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.id ?? null);
/** The height of a branch's rows (its group), 0 while closed. */
const groupHeight = (page: Page, tree: string, id: string) =>
  node(page, tree, id).evaluate((el) => {
    const g = el.querySelector<HTMLElement>(":scope > .tree-group");
    return g ? Math.round(g.getBoundingClientRect().height * 10) / 10 : 0;
  });
/** The node's own arrow, not those of the rows in its open branch. */
const toggle = (page: Page, tree: string, id: string) => node(page, tree, id).locator(":scope > .tree-row > .tree-toggle");
const fullHeight = (page: Page, tree: string, id: string) =>
  node(page, tree, id).evaluate((el) => el.querySelector<HTMLElement>(":scope > .tree-group > .tree-group-inner")!.scrollHeight);

test("one Tab stop on the chosen node; ↓/↑ move, → opens then enters, ← closes then climbs, Home/End, past locked rows", async ({ page }) => {
  await page.locator("h1").click();
  await page.keyboard.press("Tab");
  expect(await focusedId(page)).toBe("budget"); // the chosen one, inside the open 재무
  await page.keyboard.press("ArrowDown");
  expect(await focusedId(page)).toBe("invoices");
  await page.keyboard.press("ArrowDown"); // 감사 기록 is locked
  expect(await focusedId(page)).toBe("meeting");
  await page.keyboard.press("Home");
  expect(await focusedId(page)).toBe("design");
  await page.keyboard.press("ArrowRight");
  await expect(node(page, "files", "design")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("files-open")).toHaveText("finance, design");
  await page.keyboard.press("ArrowRight");
  expect(await focusedId(page)).toBe("logo");
  await page.keyboard.press("ArrowLeft");
  expect(await focusedId(page)).toBe("design");
  await page.keyboard.press("ArrowLeft");
  await expect(node(page, "files", "design")).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("End");
  expect(await focusedId(page)).toBe("notes");
  // Moving chose nothing; Enter does.
  await expect(page.getByTestId("files-value")).toHaveText("budget");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("files-value")).toHaveText("notes");
  // Keyboard focus wears the accent ring on the row, not around the open branch.
  const ring = await node(page, "files", "notes").locator(":scope > .tree-row").evaluate((el) => getComputedStyle(el).boxShadow);
  expect(ring).toContain("inset");
  // Tab leaves the tree in one step.
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("files").locator(":focus")).toHaveCount(0);
});

test("typeahead (a Hangul initial too) and * opening every sibling", async ({ page }) => {
  await node(page, "files", "meeting").click();
  await page.keyboard.press("Home");
  await page.keyboard.press("*");
  await expect(node(page, "files", "design")).toHaveAttribute("aria-expanded", "true");
  await expect(node(page, "files", "finance")).toHaveAttribute("aria-expanded", "true");
  // No engine's keyboard has a "ㅎ" key to press: send the keydown a Hangul layout reports.
  await page.locator(":focus").dispatchEvent("keydown", { key: "ㅎ", bubbles: true, cancelable: true });
  expect(await focusedId(page)).toBe("screens"); // 화면
  await page.locator(":focus").dispatchEvent("keydown", { key: "ㅎ", bubbles: true, cancelable: true });
  expect(await focusedId(page)).toBe("meeting"); // 회의록 (홈.png is in the closed 화면)
});

test("a branch's height eases open from nothing and folds back, through intermediate frames; the arrow turns", async ({ page }) => {
  const read = () => groupHeight(page, "files", "design");
  // The arrow's turn too: frozen with the height and finished by release(), it would otherwise run on at the stretched
  // ×20 length, past what settled() waits for, and be read half turned.
  const moving = '[data-testid="files"] [data-id="design"] > .tree-group, [data-testid="files"] [data-id="design"] > .tree-row > .tree-toggle > svg';
  await stretch(page);
  await toggle(page, "files", "design").click();
  const up = await scrub(page, moving, 12, read);
  await release(page);
  await settled(page);
  const full = await fullHeight(page, "files", "design");
  expect(full).toBeGreaterThan(60);
  for (let i = 1; i < up.length; i++) expect(up[i]!).toBeGreaterThanOrEqual(up[i - 1]! - 0.5);
  expect(up.filter((h) => h > 2 && h < full - 2).length).toBeGreaterThan(2);
  expect(await read()).toBeCloseTo(full, 0);
  const turned = await toggle(page, "files", "design").locator("svg").evaluate((el) => getComputedStyle(el).rotate);
  expect(turned).toBe("90deg");

  await stretch(page);
  await toggle(page, "files", "design").click();
  const down = await scrub(page, moving, 12, read);
  await release(page);
  for (let i = 1; i < down.length; i++) expect(down[i]!).toBeLessThanOrEqual(down[i - 1]! + 0.5);
  expect(down.filter((h) => h > 2 && h < full - 2).length).toBeGreaterThan(2);
  await settled(page);
  expect(await read()).toBe(0);
  // Closed, its rows are out of the tab order and the accessibility tree.
  await expect(node(page, "files", "logo")).toBeHidden();
});

test("a toggle mid-flight turns around from the height it has, with no jump", async ({ page }) => {
  const read = () => groupHeight(page, "files", "finance");
  const group = '[data-testid="files"] [data-id="finance"] > .tree-group';
  const full = await fullHeight(page, "files", "finance");
  await stretch(page);
  await toggle(page, "files", "finance").click(); // close
  expect(await seek(page, 0.4, group)).toBeGreaterThan(0);
  const mid = await read();
  expect(mid).toBeGreaterThan(2);
  expect(mid).toBeLessThan(full - 2);
  // Reopen from that frozen moment: the new transition starts from the height on screen.
  await page.evaluate(() => void ((window as unknown as { __frozen: Animation[] }).__frozen = []));
  await toggle(page, "files", "finance").click();
  const back = await scrub(page, group, 10, read);
  await release(page);
  expect(Math.abs(back[0]! - mid)).toBeLessThan(3);
  for (let i = 1; i < back.length; i++) expect(back[i]!).toBeGreaterThanOrEqual(back[i - 1]! - 0.5);
  await settled(page);
  expect(await read()).toBeCloseTo(full, 0);
});

test("the parent's expanded closes a branch with focus inside: focus goes to the nearest row on screen", async ({ page }) => {
  await page.getByTestId("files-expand").click();
  await node(page, "files", "home").click();
  expect(await focusedId(page)).toBe("home");
  // Clicked by script, so focus stays where it is.
  await page.getByTestId("files-collapse").evaluate((b) => (b as HTMLButtonElement).click());
  await expect.poll(() => focusedId(page)).toBe("design");
});

test("multiple: click one, Ctrl/⌘+click adds, Shift+click takes the range; Shift+↓ extends", async ({ page }) => {
  await node(page, "regions", "gangnam").locator(":scope > .tree-row").click();
  await expect(page.getByTestId("regions-value")).toHaveText("1개 선택: gangnam");
  await node(page, "regions", "jongno").click({ modifiers: ["ControlOrMeta"] });
  await expect(page.getByTestId("regions-value")).toHaveText("2개 선택: gangnam, jongno");
  await node(page, "regions", "busan").locator(":scope > .tree-row").click({ modifiers: ["Shift"] });
  await expect(page.getByTestId("regions-value")).toHaveText("2개 선택: jongno, busan");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(page.getByTestId("regions-value")).toHaveText("3개 선택: jongno, busan, jeju");
  await node(page, "regions", "mapo").locator(":scope > .tree-row").click();
  await expect(page.getByTestId("regions-value")).toHaveText("1개 선택: mapo");
  await expect(node(page, "regions", "mapo")).toHaveAttribute("aria-selected", "true");
  // Shift+click doesn't select the page's text.
  expect(await page.evaluate(() => getSelection()?.toString() ?? "")).toBe("");
});

test("checkboxes: a branch checks all under it, follows its children (mixed), and the box draws its tick", async ({ page }) => {
  await expect(node(page, "areas", "seoul")).toHaveAttribute("aria-checked", "mixed");
  await expect(node(page, "areas", "gangnam")).toHaveAttribute("aria-checked", "true");
  await stretch(page);
  await node(page, "areas", "mapo").locator(":scope > .tree-row").click();
  const tick = '[data-testid="areas"] [data-id="mapo"] > .tree-row .tree-check-tick';
  // --ease-out (0.22, 1, 0.36, 1) has drawn 96% of the tick half way through; at 15% it is about half drawn (0.45).
  expect(await seek(page, 0.15, tick)).toBeGreaterThan(0);
  const offset = await page.locator(tick).evaluate((el) => parseFloat(getComputedStyle(el).strokeDashoffset));
  await release(page);
  expect(offset).toBeGreaterThan(0.05);
  expect(offset).toBeLessThan(0.95);
  await expect(page.getByTestId("areas-value")).toHaveText("gangnam, yeoksam, samseong, mapo, hapjeong, mangwon");
  await node(page, "areas", "jongno").click();
  await expect(node(page, "areas", "seoul")).toHaveAttribute("aria-checked", "true");
  await node(page, "areas", "seoul").locator(":scope > .tree-row").click();
  await expect(page.getByTestId("areas-value")).toHaveText("(없음)");
  // 수영구 is locked: 부산 checks 해운대구 only, and counts as checked (a disabled child doesn't hold it back).
  await node(page, "areas", "busan").locator(":scope > .tree-row").click();
  await expect(node(page, "areas", "busan")).toHaveAttribute("aria-checked", "true");
  // 부산 is closed (its rows aren't drawn until it first opens): open it to see its children.
  await toggle(page, "areas", "busan").click();
  await expect(node(page, "areas", "haeundae")).toHaveAttribute("aria-checked", "true");
  await expect(node(page, "areas", "suyeong")).toHaveAttribute("aria-checked", "false");
});

test("lazy children: a spinner while loading (busy), then the rows ease in; a failure closes it, the next open retries", async ({ page }) => {
  const product = node(page, "org", "product");
  await product.locator(":scope > .tree-row").click();
  await expect(product).toHaveAttribute("aria-busy", "true");
  await expect(product.locator(".tree-toggle .spinner")).toBeVisible();
  await expect(product).not.toHaveAttribute("aria-busy", { timeout: 4000 });
  await expect(node(page, "org", "kim")).toBeVisible();
  await expect(node(page, "org", "design-team")).toHaveAttribute("aria-expanded", "false");

  const ops = node(page, "org", "ops");
  await ops.locator(":scope > .tree-row").click();
  await expect(ops).toHaveAttribute("aria-busy", "true");
  await expect(ops).toHaveAttribute("aria-expanded", "false", { timeout: 4000 });
  await expect(ops).not.toHaveAttribute("aria-busy");
  await ops.locator(":scope > .tree-row").click();
  await expect(ops).toHaveAttribute("aria-busy", "true");
  await expect(ops).not.toHaveAttribute("aria-busy", { timeout: 4000 });
  await expect(ops).toHaveAttribute("aria-expanded", "true");
});

test("form: the checked ids are submitted, and a reset brings back the first ones", async ({ page }) => {
  await node(page, "perms", "billing").locator(":scope > .tree-row").click();
  await page.getByTestId("perm-submit").click();
  await expect(page.getByTestId("perm-sent")).toHaveText("projects.read, billing, billing.read, billing.manage");
  await page.getByTestId("perm-reset").click();
  await expect(node(page, "perms", "billing")).toHaveAttribute("aria-checked", "false");
  await page.getByTestId("perm-submit").click();
  await expect(page.getByTestId("perm-sent")).toHaveText("projects.read");
  // Inside a Field, its label names the tree.
  await expect(page.getByTestId("perms")).toHaveAccessibleName("역할 권한");
});

test("right to left: the rows indent from the right, ← opens and enters, → climbs; the arrow points left", async ({ page }) => {
  await page.goto("/?dir=rtl#tree");
  const inset = (id: string) => node(page, "docs", id).locator(":scope > .tree-row").evaluate((el) => el.getBoundingClientRect().right - el.querySelector(".tree-label")!.getBoundingClientRect().right);
  expect(await inset("invite")).toBeGreaterThan((await inset("guides")) + 12);
  expect(await toggle(page, "docs", "guides").locator("svg").evaluate((el) => getComputedStyle(el).rotate)).toBe("-90deg");
  await node(page, "docs", "faq").click();
  await page.keyboard.press("Home");
  expect(await focusedId(page)).toBe("start");
  await page.keyboard.press("ArrowLeft");
  await expect(node(page, "docs", "start")).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowLeft");
  expect(await focusedId(page)).toBe("install");
  await page.keyboard.press("ArrowRight");
  expect(await focusedId(page)).toBe("start");
});

test("reduced motion: branches open and close at once", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await toggle(page, "files", "design").click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // The branch's height and the arrow's turn; the row's hover tint still fades under data-motion="reduce" (base.css).
  const moving = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="files"] [data-id="design"] > .tree-group, [data-testid="files"] [data-id="design"] > .tree-row > .tree-toggle > svg')]
        .flatMap((el) => el.getAnimations())
        .filter((a) => a.playState === "running").length,
    );
  expect(await moving()).toBe(0);
  expect(await groupHeight(page, "files", "design")).toBeCloseTo(await fullHeight(page, "files", "design"), 0);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="files-expand"]').click();
  await page.locator('[data-testid="org"] [data-id="product"] > .tree-row').click();
  await page.locator('[data-testid="org"] [data-id="kim"]').waitFor({ timeout: 4000 });
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
