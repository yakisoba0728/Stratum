import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

const dlg = (page: Page) => page.locator("dialog.dialog[open]");

test.beforeEach(async ({ page }) => {
  await page.goto("/#dialog");
  await page.evaluate(() => document.fonts.ready);
});

// A few computed values of the shown .dialog (open or still leaving), read at a frozen moment.
const look = (page: Page) =>
  page.evaluate(() => {
    const el = [...document.querySelectorAll<HTMLDialogElement>("dialog.dialog")].find((d) => getComputedStyle(d).display !== "none")!;
    const cs = getComputedStyle(el);
    return { open: el.open, opacity: +cs.opacity, backdrop: +getComputedStyle(el, "::backdrop").opacity, scale: cs.scale, translate: cs.translate, width: el.offsetWidth, height: el.offsetHeight, dir: cs.flexDirection, display: cs.display };
  });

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
  await settled(page);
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
  await settled(page);
  const before = await dlg(page).evaluate((el: HTMLElement) => ({ width: el.offsetWidth, height: el.offsetHeight, dir: getComputedStyle(el).flexDirection }));
  await stretch(page);
  await page.keyboard.press("Escape");
  // A few points through each part's own exit (the fade is shorter than the rest); a real timer ends the held exit in WebKit and Firefox.
  const s = [];
  for (const at of [0.3, 0.5, 0.7]) {
    await seek(page, at, "dialog.dialog");
    s.push(await look(page));
  }
  await release(page);
  const mid = s.filter((x) => !x.open && x.opacity > 0.05 && x.opacity < 0.99);
  expect(mid.length, JSON.stringify(s)).toBeGreaterThan(0);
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
  await settled(page);
  // In WebKit and Firefox a real timer (the stretched --dur) ends the held exit; ×100 keeps it (18 s) well past the
  // scrub below even on a slow runner, where ×20 (3.6 s) ran out first and the panel was gone before it was read.
  await stretch(page, 100);
  await page.keyboard.press("Escape");
  // Closed for real at once (not held modal): focus is back while it still fades. "Reopening mid-close" clicks through.
  await expect(opener).toBeFocused();
  const f = (await scrub(page, "dialog.dialog", 12, () => look(page))).filter((x) => !x.open);
  await release(page);
  expect(f.filter((x) => x.opacity > 0.05 && x.opacity < 0.95).length, JSON.stringify(f.map((x) => x.opacity.toFixed(2)))).toBeGreaterThan(3);
  expect(f.filter((x) => x.backdrop > 0.05 && x.backdrop < 0.95).length, JSON.stringify(f.map((x) => x.backdrop.toFixed(2)))).toBeGreaterThan(3);
});

test("reopening mid-close turns around without a blink @cross", async ({ page }) => {
  const opener = page.getByTestId("open-confirm");
  await opener.click();
  await settled(page);
  const shown = await look(page);
  await stretch(page);
  await page.keyboard.press("Escape");
  // Reopen from a frozen mid-exit moment, not a race with the host's clock.
  expect(await seek(page, 0.33, "dialog.dialog")).toBeGreaterThan(0);
  const leavingNow = await look(page);
  await opener.click();
  const s = [shown, leavingNow, ...(await scrub(page, "dialog.dialog[open]", 16, () => look(page)))];
  await release(page);
  const turn = s.findIndex((x, i) => x.open && i > 0 && !s[i - 1].open);
  expect(turn).toBeGreaterThan(0);
  const leaving = s[turn - 1], reopened = s.slice(turn);
  expect(leaving.opacity).toBeGreaterThan(0.1); // it really was mid-exit
  // Opacity picks up from where the exit left it and only rises: no flash back to 0.
  expect(reopened[0].opacity).toBeGreaterThanOrEqual(leaving.opacity - 0.05);
  for (let i = 1; i < reopened.length; i++) expect(reopened[i].opacity).toBeGreaterThanOrEqual(reopened[i - 1].opacity - 0.02);
  for (const x of s) expect(x.width).toBe(s[0].width);
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await expect.poll(() => dlg(page).evaluate((el) => +getComputedStyle(el).opacity)).toBe(1);
});

test("backdrop click closes; a drag that starts inside does not @cross", async ({ page }) => {
  await page.getByTestId("open-danger").click();
  await settled(page);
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
  await settled(page);
  await dlg(page).getByRole("button", { name: "내보내기" }).click();
  const d = page.getByRole("alertdialog");
  await expect(d).toHaveAttribute("aria-busy", "true");
  await expect(dlg(page).getByRole("button", { name: "내보내는 중…" })).toBeDisabled();
  await stretch(page);
  // All three before the walk: the busy state ends on a real 1600ms timer.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.mouse.click(8, 8);
  const s = await scrub(page, "dialog.dialog[open]", 12, () => look(page));
  await release(page);
  expect(Math.max(...s.map((x) => parseFloat(x.scale) || 1)), JSON.stringify(s.map((x) => x.scale))).toBeGreaterThan(1.001);
  await expect(dlg(page)).toHaveCount(1);
  await expect(page.getByRole("alertdialog", { name: "내보내기를 마쳤습니다" })).toBeVisible();
  await expect(d).not.toHaveAttribute("aria-busy");
  await expect(dlg(page).getByRole("button", { name: "완료" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("open-busy")).toBeFocused();
});

test("typed phrase: wrong Enter shakes and shows an error, growing the panel smoothly", async ({ page }) => {
  await page.getByTestId("open-typed").click();
  const field = dlg(page).getByRole("textbox", { name: /launch-site/ });
  await expect(field).toBeFocused();
  const ok = dlg(page).getByRole("button", { name: "프로젝트 삭제" });
  await expect(ok).toBeDisabled();
  await settled(page);
  await page.keyboard.type("launch");
  await settled(page); // the icon's ring is done, so only the Enter's motion is walked
  const before = await dlg(page).evaluate((el: HTMLElement) => el.offsetHeight);
  await stretch(page);
  await page.keyboard.press("Enter");
  await expect(field).toHaveClass(/shake/);
  // Fine steps: ease-emph does most of the morph in its first sixth.
  const heights = await scrub(page, "dialog.dialog[open]", 48, () => dlg(page).evaluate((el: HTMLElement) => el.offsetHeight));
  await release(page);
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("입력한 문구가 일치하지 않습니다.")).toBeVisible();
  await expect.poll(() => dlg(page).evaluate((el) => el.getAnimations().length), { timeout: 5000 }).toBe(0);
  const after = await dlg(page).evaluate((el: HTMLElement) => el.offsetHeight);
  expect(after).toBeGreaterThan(before + 10);
  // Mid-flight frames sit strictly between the old and new height (no jump), and never overshoot.
  expect(heights.filter((h) => h > before + 1 && h < after - 1).length, JSON.stringify({ before, after, heights })).toBeGreaterThan(2);
  expect(Math.max(...heights), JSON.stringify(heights)).toBeLessThanOrEqual(after);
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
  await settled(page);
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

test("on a phone it is a bottom sheet that slides up without growing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await stretch(page);
  await page.getByTestId("open-danger").click();
  // Travel from the box (the translate is a percentage, serialised differently by each engine).
  const s = await scrub(page, "dialog.dialog[open]", 16, () => dlg(page).evaluate((el) => ({ scale: getComputedStyle(el).scale, bottom: el.getBoundingClientRect().bottom })));
  await release(page);
  expect(s.filter((x) => x.bottom > 801).length, JSON.stringify(s)).toBeGreaterThan(0);
  for (const x of s) expect(x.scale, JSON.stringify(s)).toMatch(/^(none|1)$/);
  await settled(page);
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

test("reduced motion: fades only, no travel or growth", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("open-busy").click();
  const s = await scrub(page, "dialog.dialog[open]", 8, () => look(page));
  await release(page);
  await stretch(page);
  await page.keyboard.press("Escape");
  if (await seek(page, 0.5, "dialog.dialog")) s.push(await look(page)); // the exit, if it runs at all
  await release(page);
  for (const x of s) {
    expect(x.scale).toMatch(/^(none|1)$/);
    expect(x.translate).toMatch(/^(none|0px|0px 0px)$/);
  }
});

for (const id of ["confirm", "typed", "busy", "long", "form"]) {
  test(`no axe violations with the ${id} dialog open @chromium`, async ({ page }) => {
    await page.getByTestId(`open-${id}`).click();
    await settled(page);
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

test("a trigger opens it without state; Dialog.Close closes it, focus returns to the trigger, and it reopens @cross", async ({ page }) => {
  const t = page.getByTestId("trigger-storage");
  await expect(t).toHaveAttribute("aria-haspopup", "dialog");
  await expect(t).toHaveAttribute("aria-expanded", "false");
  const d = page.getByTestId("dialog-storage");
  await expect(t).toHaveAttribute("aria-controls", (await d.getAttribute("id"))!);
  for (let i = 0; i < 2; i++) {
    await t.click();
    await expect(d).toHaveAttribute("open", "");
    await expect(t).toHaveAttribute("aria-expanded", "true");
    await expect(d.getByRole("button", { name: "나중에" })).toBeFocused();
    await settled(page);
    await d.getByRole("button", { name: "나중에" }).click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(t).toHaveAttribute("aria-expanded", "false");
    await expect(t).toBeFocused();
    await settled(page);
  }
  // A Dialog.Close runs its button's own onClick first.
  await t.click();
  await dlg(page).getByRole("button", { name: "휴지통 비우기" }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("log")).toHaveText("휴지통을 비웠습니다.");
});

test("Dialog.Close is refused with a nudge while the dialog isn't dismissible, and closes once it is", async ({ page }) => {
  const t = page.getByTestId("trigger-sync");
  await t.click();
  const d = page.getByTestId("dialog-sync");
  await expect(d).toHaveAttribute("open", "");
  await expect(page.getByTestId("sync-close")).toBeFocused();
  await settled(page);
  await stretch(page);
  await page.getByTestId("sync-close").click();
  const s = await scrub(page, "dialog.dialog[open]", 12, () => look(page));
  await release(page);
  expect(Math.max(...s.map((x) => parseFloat(x.scale) || 1)), JSON.stringify(s.map((x) => x.scale))).toBeGreaterThan(1.001);
  await expect(d).toHaveAttribute("open", "");
  await page.getByTestId("sync-done").click();
  await page.getByTestId("sync-close").click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(t).toBeFocused();
});

test("warning tone: the icon takes the warning tokens; a warning ConfirmDialog keeps a primary confirm", async ({ page }) => {
  await page.getByTestId("trigger-warning").click();
  const d = page.getByRole("alertdialog", { name: "공개 링크를 끌까요?" });
  await expect(d).toBeVisible();
  await settled(page);
  const icon = d.locator(".dialog-icon");
  await expect(icon).toHaveAttribute("data-tone", "warning");
  // The same tokens, resolved on a probe inside the icon.
  const colors = await icon.evaluate((el) => {
    const probe = document.createElement("div");
    probe.style.cssText = "background: var(--color-warning-soft); color: color-mix(in srgb, var(--color-warning), var(--color-text) 30%)";
    el.append(probe);
    const want = getComputedStyle(probe), got = getComputedStyle(el);
    const r = { bg: [got.backgroundColor, want.backgroundColor], fg: [got.color, want.color] };
    probe.remove();
    return r;
  });
  expect(colors.bg[0]).toBe(colors.bg[1]);
  expect(colors.fg[0]).toBe(colors.fg[1]);
  await expect(d.getByRole("button", { name: "링크 끄기" })).not.toHaveClass(/btn-danger/);
  await d.getByRole("button", { name: "링크 끄기" }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.getByTestId("log")).toHaveText("공개 링크를 껐습니다.");
  await expect(page.getByTestId("trigger-warning")).toBeFocused();
});

for (const id of ["storage", "sync", "warning"]) {
  test(`no axe violations with the ${id} trigger's dialog open @chromium`, async ({ page }) => {
    await page.getByTestId(`trigger-${id}`).click();
    await settled(page);
    const r = await new AxeBuilder({ page }).include("dialog[open]").analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
}
