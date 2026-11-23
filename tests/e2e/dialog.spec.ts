import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

const dlg = (page: Page) => page.locator("dialog.dialog[open]");

test.beforeEach(async ({ page }) => {
  await page.goto("/#dialog");
  await page.evaluate(() => document.fonts.ready);
});

// Ten times slower (CSS and the JS that reads the tokens), so mid-flight states can be sampled in every engine.
const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "1200ms");
    s.setProperty("--dur", "1800ms");
    s.setProperty("--dur-slow", "3200ms");
  });

// Records a few computed values of the newest .dialog every frame, until read back.
const sample = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __s: Record<string, string | number>[]; __stop: boolean };
    w.__s = [];
    w.__stop = false;
    const tick = () => {
      const el = [...document.querySelectorAll<HTMLDialogElement>("dialog.dialog")].find((d) => getComputedStyle(d).display !== "none");
      if (el) {
        const cs = getComputedStyle(el);
        w.__s.push({ t: performance.now(), open: el.open ? 1 : 0, opacity: +cs.opacity, scale: cs.scale, translate: cs.translate, width: el.offsetWidth, height: el.offsetHeight, dir: cs.flexDirection, display: cs.display });
      }
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
const samples = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __s: { t: number; open: number; opacity: number; scale: string; translate: string; width: number; height: number; dir: string; display: string }[]; __stop: boolean };
    w.__stop = true;
    return w.__s;
  });

const settle = (page: Page) => page.waitForTimeout(700);

test("opens with cancel focused, Escape closes and focus returns to the opener @cross", async ({ page }) => {
  const opener = page.getByTestId("open-confirm");
  await opener.click();
  const d = page.getByRole("alertdialog", { name: "일정 변경을 참석자에게 알릴까요?" });
  await expect(d).toBeVisible();
  await expect(d.getByRole("button", { name: "취소" })).toBeFocused();
  // It grows toward the opener: the scale origin points at it (above and left of the centred panel).
  const origin = await d.evaluate((el) => getComputedStyle(el).transformOrigin.split(" ").map(parseFloat));
  const box = (await d.boundingBox())!;
  expect(origin[0]).toBeLessThan(box.width / 2);
  expect(origin[1]).toBe(0);
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(dlg(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("confirm runs the action and closes", async ({ page }) => {
  await page.getByTestId("open-confirm").click();
  await dlg(page).getByRole("button", { name: "알림 보내기" }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("log")).toHaveText("참석자 8명에게 일정 변경 알림을 보냈습니다.");
});

test("closing keeps the panel's size and column layout mid-exit @cross", async ({ page }) => {
  await page.getByTestId("open-danger").click();
  await settle(page);
  const before = await dlg(page).evaluate((el: HTMLElement) => ({ width: el.offsetWidth, height: el.offsetHeight, dir: getComputedStyle(el).flexDirection }));
  await slow(page);
  await sample(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700); // past half of the 1200ms exit fade (ease-in, so opacity is still high)
  const s = await samples(page);
  const mid = s.filter((x) => !x.open && x.opacity > 0.05 && x.opacity < 0.99);
  expect(mid.length).toBeGreaterThan(0);
  for (const x of mid) {
    expect(x.display).toBe("flex");
    expect(x.dir).toBe(before.dir);
    expect(x.width).toBe(before.width);
    expect(x.height).toBe(before.height);
  }
});

test("closing fades the panel and then the backdrop through mid values in every engine; the page answers at once @cross", async ({ page }) => {
  const opener = page.getByTestId("open-confirm");
  await opener.click();
  await settle(page);
  await slow(page);
  const frames = page.evaluate(() => new Promise<{ open: boolean; panel: number; backdrop: number }[]>((done) => {
    const el = document.querySelector<HTMLDialogElement>("dialog.dialog[open]")!, out: { open: boolean; panel: number; backdrop: number }[] = [], t0 = performance.now();
    const tick = () => {
      const shown = getComputedStyle(el).display !== "none";
      out.push({ open: el.open, panel: shown ? Number(getComputedStyle(el).opacity) : 0, backdrop: shown ? Number(getComputedStyle(el, "::backdrop").opacity) : 0 });
      if (performance.now() - t0 < 2200) requestAnimationFrame(tick); else done(out);
    };
    tick();
  }));
  await page.keyboard.press("Escape");
  // Closed for real at once (not held modal): focus is back while it still fades. "Reopening mid-close" clicks through.
  await expect(opener).toBeFocused();
  const f = (await frames).filter((x) => !x.open);
  expect(f.filter((x) => x.panel > 0.05 && x.panel < 0.95).length).toBeGreaterThan(3);
  expect(f.filter((x) => x.backdrop > 0.05 && x.backdrop < 0.95).length, JSON.stringify(f.map((x) => x.backdrop.toFixed(2)))).toBeGreaterThan(3);
});

test("reopening mid-close turns around without a blink @cross", async ({ page }) => {
  const opener = page.getByTestId("open-confirm");
  await opener.click();
  await settle(page);
  await slow(page);
  await sample(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await opener.click();
  await page.waitForTimeout(800);
  const s = await samples(page);
  const turn = s.findIndex((x, i) => x.open && i > 0 && !s[i - 1].open);
  expect(turn).toBeGreaterThan(0);
  const leaving = s[turn - 1], reopened = s.slice(turn);
  expect(leaving.opacity).toBeGreaterThan(0.1); // it really was mid-exit
  // Opacity picks up from where the exit left it and only rises: no flash back to 0.
  expect(reopened[0].opacity).toBeGreaterThanOrEqual(leaving.opacity - 0.05);
  for (let i = 1; i < reopened.length; i++) expect(reopened[i].opacity).toBeGreaterThanOrEqual(reopened[i - 1].opacity - 0.02);
  for (const x of s) expect(x.width).toBe(s[0].width);
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await expect.poll(() => dlg(page).evaluate((el) => +getComputedStyle(el).opacity)).toBe(1);
});

test("backdrop click closes; a drag that starts inside does not @cross", async ({ page }) => {
  await page.getByTestId("open-danger").click();
  await settle(page);
  const text = (await page.getByText("내보낸 팀원은").boundingBox())!;
  await page.mouse.move(text.x + 10, text.y + 5);
  await page.mouse.down();
  await page.mouse.move(8, 8, { steps: 6 });
  await page.mouse.up();
  await settled(page);
  await expect(dlg(page)).toHaveCount(1);
  await page.mouse.click(8, 8);
  await expect(dlg(page)).toHaveCount(0);
});

test("while busy, Escape and the backdrop are refused with a nudge, then the content swaps to success @cross", async ({ page }) => {
  await page.getByTestId("open-busy").click();
  await settle(page);
  await dlg(page).getByRole("button", { name: "내보내기" }).click();
  const d = page.getByRole("alertdialog");
  await expect(d).toHaveAttribute("aria-busy", "true");
  await expect(dlg(page).getByRole("button", { name: "내보내는 중…" })).toBeDisabled();
  await slow(page);
  await sample(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  await page.keyboard.press("Escape");
  await page.mouse.click(8, 8);
  await page.waitForTimeout(300);
  const s = await samples(page);
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
  expect(Math.max(...s.map((x) => parseFloat(x.scale) || 1))).toBeGreaterThan(1.001);
  await expect(dlg(page)).toHaveCount(1);
  await expect(page.getByRole("alertdialog", { name: "내보내기를 마쳤습니다" })).toBeVisible();
  await expect(d).not.toHaveAttribute("aria-busy");
  await expect(dlg(page).getByRole("button", { name: "완료" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("open-busy")).toBeFocused();
});

test("typed phrase: wrong Enter shakes and shows an error, growing the panel smoothly @chromium", async ({ page }) => {
  await page.getByTestId("open-typed").click();
  const field = dlg(page).getByRole("textbox", { name: /launch-site/ });
  await expect(field).toBeFocused();
  const ok = dlg(page).getByRole("button", { name: "프로젝트 삭제" });
  await expect(ok).toBeDisabled();
  await settle(page);
  await page.keyboard.type("launch");
  const before = await dlg(page).evaluate((el: HTMLElement) => el.offsetHeight);
  await slow(page);
  await sample(page);
  await page.keyboard.press("Enter");
  await expect(field).toHaveClass(/shake/);
  await page.waitForTimeout(1600); // first half of the 3200ms height morph (ease-emph front-loads it)
  const heights = (await samples(page)).map((x) => x.height);
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("입력한 문구가 일치하지 않습니다.")).toBeVisible();
  await expect.poll(() => dlg(page).evaluate((el) => el.getAnimations().length), { timeout: 5000 }).toBe(0);
  const after = await dlg(page).evaluate((el: HTMLElement) => el.offsetHeight);
  expect(after).toBeGreaterThan(before + 10);
  // Mid-flight frames sit strictly between the old and new height (no jump), and never overshoot.
  expect(heights.filter((h) => h > before + 1 && h < after - 1).length).toBeGreaterThan(2);
  expect(Math.max(...heights)).toBeLessThanOrEqual(after);
  await page.keyboard.type("-site");
  await expect(field).not.toHaveAttribute("aria-invalid");
  await expect(ok).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("log")).toHaveText("launch-site 프로젝트를 삭제했습니다.");
});

test("long content scrolls inside the body with pinned actions and fade edges", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 560 });
  await page.getByTestId("open-long").click();
  await settle(page);
  const d = dlg(page);
  const body = d.locator(".dialog-body");
  await expect(d).toHaveAttribute("data-scrolls", "");
  await expect(body).toHaveAttribute("data-fade-bottom", "");
  await expect(body).not.toHaveAttribute("data-fade-top", "");
  await expect(body).toHaveAttribute("tabindex", "0");
  const box = (await d.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(560);
  await expect(d.getByRole("button", { name: "결제 수단 변경" })).toBeInViewport();
  const b = (await body.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.wheel(0, 2000);
  await expect(body).toHaveAttribute("data-fade-top", "");
  await expect(body).not.toHaveAttribute("data-fade-bottom", "");
});

test("form in a dialog: first field focused, inline validation, submit closes", async ({ page }) => {
  await page.getByTestId("open-form").click();
  const email = page.getByRole("textbox", { name: "이메일" });
  await expect(email).toBeFocused();
  await page.keyboard.type("someone");
  await page.keyboard.press("Enter");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.type("@example.com");
  await page.getByRole("button", { name: "초대 보내기" }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("log")).toHaveText("someone@example.com님에게 편집자 권한으로 초대를 보냈습니다.");
});

test("on a phone it is a bottom sheet that slides up without growing @chromium", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await slow(page);
  await sample(page);
  await page.getByTestId("open-danger").click();
  await page.waitForTimeout(1200);
  const s = await samples(page);
  const moving = s.filter((x) => x.open && parseFloat(x.translate.split(" ")[1] ?? "0") > 1);
  expect(moving.length).toBeGreaterThan(0);
  for (const x of s) expect(x.scale).toMatch(/^(none|1)$/);
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
  await page.waitForTimeout(3500);
  const d = dlg(page);
  const box = (await d.boundingBox())!;
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  expect(box.x).toBe(0);
  expect(Math.round(box.width)).toBe(vw);
  expect(Math.round(box.y + box.height)).toBe(800);
  await expect(d.locator(".dialog-actions")).toHaveCSS("flex-direction", "column-reverse");
  const ok = (await d.getByRole("button", { name: "내보내기" }).boundingBox())!;
  const cancel = (await d.getByRole("button", { name: "취소" }).boundingBox())!;
  expect(ok.y).toBeLessThan(cancel.y);
  expect(ok.width).toBe(cancel.width);
  expect(ok.width).toBeGreaterThan(300);
});

test("reduced motion: fades only, no travel or growth @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sample(page);
  await page.getByTestId("open-busy").click();
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const s = await samples(page);
  expect(s.length).toBeGreaterThan(0);
  for (const x of s) {
    expect(x.scale).toMatch(/^(none|1)$/);
    expect(x.translate).toMatch(/^(none|0px|0px 0px)$/);
  }
});

for (const id of ["confirm", "typed", "busy", "long", "form"]) {
  test(`no axe violations with the ${id} dialog open @chromium`, async ({ page }) => {
    await page.getByTestId(`open-${id}`).click();
    await page.waitForTimeout(1200);
    const r = await new AxeBuilder({ page }).include("dialog[open]").analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
}

test("no axe violations on the page @chromium", async ({ page }) => {
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("defaultOpen (mounted under StrictMode) opens once, named by its title's own id, and closes itself", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.getByTestId("mount-open").click();
  const d = page.getByRole("dialog", { name: "새 기능을 소개합니다" });
  await expect(d).toBeVisible();
  await expect(d).toHaveAttribute("aria-labelledby", "welcome-title");
  await expect(page.getByTestId("default-open-ok")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.dialog[open]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a modal locks the page's scroll and nothing shifts sideways; closing restores both", async ({ page, browserName }) => {
  // A classic (space-taking) scrollbar where the engine allows styling one, and a page tall enough to scroll.
  await page.addStyleTag({ content: "html::-webkit-scrollbar { width: 14px } html::-webkit-scrollbar-thumb { background: gray }" });
  await page.evaluate(() => document.body.append(Object.assign(document.createElement("div"), { style: "height: 3000px" })));
  await page.evaluate(() => scrollTo(0, 120));
  const read = () => page.evaluate(() => ({ y: scrollY, w: document.querySelector("main")!.getBoundingClientRect().width, bar: innerWidth - document.documentElement.clientWidth }));
  const before = await read();
  // Only WebKit gives the test a space-taking scrollbar (headless Chromium hides them, Firefox overlays them), so the
  // width check is only meaningful there; elsewhere it checks that no gutter is added to a page without one.
  if (browserName === "webkit") expect(before.bar).toBeGreaterThan(0);
  await page.getByTestId("open-confirm").click();
  await expect(page.locator("dialog.dialog[open]")).toBeVisible();
  const during = await read();
  expect(during.w).toBe(before.w);
  if (!before.bar) expect(await page.evaluate(() => document.documentElement.style.cssText)).not.toMatch(/scrollbar-gutter|padding/);
  // Over the page body, not the playground nav: the nav is a scroller of its own once the page list outgrows it.
  const m = (await page.locator("main").boundingBox())!;
  await page.mouse.move(m.x + m.width / 2, 300);
  await page.mouse.wheel(0, 400);
  await settled(page);
  expect((await read()).y).toBe(before.y);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.dialog[open]")).toHaveCount(0);
  await settled(page);
  const after = await read();
  expect(after.w).toBe(before.w);
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  await page.mouse.wheel(0, 200);
  await expect.poll(async () => (await read()).y).toBeGreaterThan(before.y);
});

test('data-motion="reduce" reaches the backdrop: its fade turns instant', async ({ page }) => {
  await page.getByTestId("open-confirm").click();
  await expect(dlg(page)).toHaveCount(1);
  const fade = () => dlg(page).evaluate((el) => parseFloat(getComputedStyle(el, "::backdrop").transitionDuration));
  expect(await fade()).toBeCloseTo(0.32); // --dur-slow while open: the read really is the backdrop's
  await reduceMotion(page, "attr");
  expect(await fade()).toBeLessThan(0.001);
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the busy button's spinner keeps turning inside the dialog, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await page.getByTestId("open-busy").click();
    await expect(dlg(page)).toHaveCount(1);
    await expectSlowSpin(page, "dialog.dialog[open] .btn-spinner", () => dlg(page).getByRole("button", { name: "내보내기" }).click());
  });
}
