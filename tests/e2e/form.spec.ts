import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";
import { expectSlowSpin, reduceMotion } from "./motion.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/#form");
  await page.evaluate(() => document.fonts.ready);
});

/** Records an expression on the first match every frame for `ms`, while `act` runs: samples mid-animation without timing races. */
async function record<T = number>(page: Page, selector: string, read: string, ms: number, act: () => Promise<unknown>) {
  const done = page.evaluate(
    ([sel, src, dur]) =>
      new Promise<unknown[]>((resolve) => {
        const fn = new Function("el", `return ${src}`) as (el: Element) => unknown;
        const out: unknown[] = [];
        const start = performance.now();
        const tick = () => {
          const el = document.querySelector(sel as string);
          if (el) out.push(fn(el));
          if (performance.now() - start < (dur as number)) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
    [selector, read, ms] as const,
  );
  await act();
  return (await done) as T[];
}
const settle = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const bar = (page: Page) => page.getByTestId("savebar");
const listbox = (page: Page, testId: string) => page.locator(`[data-testid=${testId}] ~ [role=listbox]`);
const isOpen = (page: Page, testId: string) => listbox(page, testId).evaluate((el) => el.matches(":popover-open"));
// How far the bar sits below its docked place (16px above the viewport's bottom edge).
const barY = (page: Page) => bar(page).evaluate((el) => el.getBoundingClientRect().bottom - (innerHeight - 16));

test("the focus ring grows out of the edge", async ({ page }) => {
  await stretch(page);
  await page.getByTestId("slug").focus();
  await seek(page, 0.1, ".field:has([data-testid=slug])");
  const w = await page.getByTestId("slug").evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
  expect(w).toBeGreaterThan(0.2);
  expect(w).toBeLessThan(2.8);
  await release(page);
  await expect.poll(() => page.getByTestId("slug").evaluate((el) => getComputedStyle(el).outlineWidth)).toBe("3px");
  // The label takes the accent while its field has focus.
  const label = page.locator(".field-label", { hasText: "프로젝트 주소" });
  await expect.poll(() => label.evaluate((el) => getComputedStyle(el).color)).toBe(await page.evaluate(() => {
    const p = document.createElement("span");
    p.style.color = "var(--color-accent)";
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  }));
});

test("the textarea grows with its text, eased", async ({ page }) => {
  const about = page.getByTestId("about");
  await about.click();
  await page.keyboard.press("ControlOrMeta+End");
  const start = (await about.boundingBox())!.height;
  await stretch(page);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Enter");
    await page.keyboard.type("준비물");
  }
  const heights = await scrub(page, "[data-testid=about]", 16, () => about.evaluate((el) => el.getBoundingClientRect().height));
  await release(page);
  const end = heights.at(-1)!;
  expect(end).toBeGreaterThan(start + 40);
  // Continuous: many distinct in-between heights, never shrinking while lines are added.
  const distinct = new Set(heights.map((h) => Math.round(h)));
  expect(distinct.size).toBeGreaterThan(6);
  for (let i = 1; i < heights.length; i++) expect(heights[i]).toBeGreaterThanOrEqual(heights[i - 1] - 0.5);
  // The counter follows the length.
  await expect(page.locator(".field-count").first()).toHaveText(/^\d+ \/ 200$/);
});

test("Select: a click opens the listbox under the trigger; keyboard picks; the value swaps in and the chevron turns", async ({ page }) => {
  const trigger = page.getByTestId("visibility");
  await trigger.click();
  await expect.poll(() => isOpen(page, "visibility")).toBe(true);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(trigger).toBeFocused();
  await settle(page);
  const t = (await trigger.boundingBox())!;
  const l = (await listbox(page, "visibility").boundingBox())!;
  expect(l.y).toBeGreaterThan(t.y + t.height - 1);
  expect(Math.abs(l.width - t.width)).toBeLessThan(2);
  expect(await trigger.locator(".menu-chevron").evaluate((el) => getComputedStyle(el).rotate)).toBe("180deg");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "전체 공개" })).toHaveAttribute("data-active", "");
  await page.keyboard.press("Home");
  await expect(page.getByRole("option", { name: "비공개" })).toHaveAttribute("data-active", "");
  await page.keyboard.press("End");
  await stretch(page);
  await page.keyboard.press("Enter");
  await seek(page, 0.1, ".field:has([data-testid=visibility])");
  const swapped = await trigger.locator(".select-value").evaluate((el) => [el.textContent, Number(getComputedStyle(el).opacity)] as const);
  await release(page);
  await expect(trigger).toHaveText("전체 공개");
  expect(swapped[0]).toBe("전체 공개");
  expect(swapped[1]).toBeLessThan(0.98);
  await expect.poll(() => isOpen(page, "visibility")).toBe(false);
  await expect(trigger).toBeFocused();
  // Escape closes without choosing.
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => isOpen(page, "visibility")).toBe(true);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "visibility")).toBe(false);
  await expect(trigger).toHaveText("전체 공개");
  // A real click on an option.
  await trigger.click();
  await page.getByRole("option", { name: "팀만" }).click();
  await expect(trigger).toHaveText("팀만");
});

test("Select: a keyboard highlight has the accent ring; a hovered one only the tint", async ({ page }) => {
  const trigger = page.getByTestId("visibility");
  await trigger.focus();
  await page.keyboard.press("ArrowDown"); // opens on the current value
  await expect.poll(() => isOpen(page, "visibility")).toBe(true);
  await page.keyboard.press("Home");
  const first = listbox(page, "visibility").locator("[role=option]").first();
  await expect(first).toHaveAttribute("data-active", "");
  await settled(page);
  expect(await first.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("inset");
  const last = listbox(page, "visibility").locator("[role=option]").last();
  await last.hover();
  await expect(last).toHaveAttribute("data-active", "");
  await settled(page);
  expect(await last.evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
  expect(await last.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});

test("Select typeahead with real typing: closed it changes the value, open it moves the highlight", async ({ page }) => {
  const trigger = page.getByTestId("lang");
  await trigger.focus();
  await page.keyboard.type("e");
  await expect(trigger).toHaveText("English");
  await expect.poll(() => isOpen(page, "lang")).toBe(false);
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(page, "lang")).toBe(true);
  await page.keyboard.type("ni");
  await expect(page.getByRole("option", { name: "日本語" })).toHaveAttribute("data-active", "");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText("日本語");
});

test("Select reopened during its close fade doesn't blink @cross", async ({ page, browserName }) => {
  const trigger = page.getByTestId("digest");
  await trigger.scrollIntoViewIfNeeded();
  const t = (await trigger.boundingBox())!;
  const sel = "[data-testid=digest] ~ [role=listbox]";
  const read = () => page.locator(sel).evaluate((el) => [getComputedStyle(el).display, Number(getComputedStyle(el).opacity)] as [string, number]);
  await page.mouse.click(t.x + 20, t.y + t.height / 2);
  await expect.poll(() => isOpen(page, "digest")).toBe(true);
  await settled(page);
  // Close, frozen early in the fade, then reopen there, with raw mouse clicks. Every token stretched alike, so the
  // closing hold (WebKit, Firefox) still outlasts the fade, as it does at real speed.
  await stretch(page);
  await page.mouse.click(t.x + 20, t.y + t.height / 2);
  const fading = await seek(page, 0.3, sel);
  if (browserName === "chromium") expect(fading).toBeGreaterThan(0);
  await page.mouse.click(t.x + 20, t.y + t.height / 2);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const samples = [await read()];
  if (await seek(page, 0, sel)) samples.push(...(await scrub(page, sel, 12, read)));
  await release(page);
  await settled(page);
  samples.push(await read());
  expect(await isOpen(page, "digest")).toBe(true);
  const stayedUp = samples.every(([d]) => d !== "none");
  if (browserName === "chromium") expect(stayedUp).toBe(true); // the engine with an exit fade must exercise the check
  if (stayedUp) {
    // A blink would drop the panel back to transparent when it reopens; it turns around from where it was instead.
    expect(Math.min(...samples.map(([, o]) => o))).toBeGreaterThan(0.2);
  } else test.info().annotations.push({ type: "note", description: "listbox was hidden between close and reopen (no exit fade)" });
  await expect.poll(() => listbox(page, "digest").evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
});

test("number: press and hold repeats, speeds up and stops at the limit; focus stays in the input @chromium", async ({ page }) => {
  const input = page.getByTestId("daily");
  const inc = page.getByRole("button", { name: "늘리기" }).first();
  await inc.scrollIntoViewIfNeeded();
  const box = (await inc.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const values = await record<string>(page, "[data-testid=daily]", "el.value", 2200, async () => {
    await page.mouse.down();
    await page.waitForTimeout(2000);
    await page.mouse.up();
  });
  const nums = values.map(Number);
  expect(new Set(nums).size).toBeGreaterThan(8); // repeated, not a single step
  expect(Math.max(...nums)).toBe(100);
  for (let i = 1; i < nums.length; i++) expect(nums[i]).toBeGreaterThanOrEqual(nums[i - 1]);
  await expect(input).toHaveValue("100");
  await expect(inc).toHaveAttribute("aria-disabled", "true");
  await expect(input).toBeFocused();
  // A tick: the value slides in when it changes.
  const moved = await record<string>(page, "[data-testid=daily]", "getComputedStyle(el).translate", 250, () => page.keyboard.press("ArrowDown"));
  expect(moved.some((t) => t !== "none" && t !== "0px")).toBe(true);
  await expect(input).toHaveValue("95");
});

test("number: typed digit grouping reads as the number; the form gets the plain number before and after blur", async ({ page }) => {
  const seats = page.getByTestId("invite-seats");
  await seats.fill("");
  await seats.pressSequentially("1,500");
  // The text stays as typed (each comma on the way is kept) while the value is already the number.
  await expect(seats).toHaveValue("1,500");
  await expect(seats).toHaveAttribute("aria-valuenow", "1500");
  // A real FormData fires `formdata` (jsdom doesn't): the plain number goes, before blur too (Enter, a script).
  const sent = () => seats.evaluate((el) => new FormData((el as HTMLInputElement).form!).getAll("seats"));
  expect(await sent()).toEqual(["1500"]);
  await seats.blur();
  await expect(seats).toHaveValue("1500");
  expect(await sent()).toEqual(["1500"]);
});

test("buttons inside a box keep the focus in its input (reveal, clear)", async ({ page }) => {
  const secret = page.getByTestId("secret");
  await secret.click();
  await page.keyboard.type("abcdef");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "서명 키 보기" }).click();
  await expect(secret).toBeFocused();
  await expect(secret).toHaveAttribute("type", "text");
  expect(await secret.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([4, 4]);
  await page.keyboard.type("X");
  await expect(secret).toHaveValue("abcdXef");

  const search = page.getByTestId("search");
  await search.click();
  await page.keyboard.type("서명");
  await expect(page.getByTestId("log")).toContainText("1개 설정");
  const clear = page.locator(".field-search").first().getByRole("button", { name: "검색어 지우기" });
  await settled(page);
  expect(await clear.evaluate((el) => Number(getComputedStyle(el).scale))).toBeCloseTo(1, 1);
  await clear.click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
});

test("search: / and ⌘K / Ctrl+K focus it; Escape clears, then leaves @cross", async ({ page }) => {
  await page.locator("h1").click();
  await page.keyboard.press("/");
  await expect(page.getByTestId("search")).toBeFocused();
  await page.keyboard.type("알림");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("search")).toHaveValue("");
  await expect(page.getByTestId("search")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("search")).not.toBeFocused();
  await page.getByTestId("slug").focus();
  await page.keyboard.press("/");
  await expect(page.getByTestId("slug")).toBeFocused(); // "/" types in a field
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByTestId("search")).toBeFocused();
});

test("SaveBar slides up on the first change, the count rolls, 되돌리기 restores and blinks each box", async ({ page }) => {
  await expect(bar(page)).toHaveAttribute("data-state", "hidden");
  await page.getByTestId("slug").click();
  await stretch(page);
  await page.keyboard.type("-2");
  await expect(bar(page)).toHaveAttribute("data-state", "dirty");
  const ys = await scrub(page, "[data-testid=savebar]", 12, () => barY(page));
  await release(page);
  expect(ys[0]).toBeGreaterThan(40);
  expect(ys.some((y) => y > 2 && y < ys[0] - 2)).toBe(true); // mid-slide
  await expect.poll(async () => Math.round(await barY(page))).toBe(0);
  await expect(bar(page)).toContainText("저장하지 않은 변경 1건");

  await page.getByTestId("maxSize").focus();
  await stretch(page);
  await page.keyboard.press("ArrowUp");
  // The old digit leaves while the new one arrives.
  await expect.poll(() => bar(page).locator(".savebar-num").evaluate((el) => el.children.length)).toBe(2);
  await release(page);
  await expect(bar(page)).toContainText("저장하지 않은 변경 2건");

  await stretch(page);
  await page.getByRole("button", { name: "되돌리기" }).click();
  await seek(page, 0.5, "body");
  expect(await page.getByTestId("slug").evaluate((el) => el.classList.contains("field-flash"))).toBe(true);
  await release(page);
  await expect(page.getByTestId("slug")).toHaveValue("spring-offsite");
  await expect(page.getByTestId("maxSize")).toHaveValue("10");
  await expect(page.getByTestId("log")).toHaveText("2개 칸을 되돌렸습니다");
  await expect(bar(page)).toHaveAttribute("data-state", "hidden");
  await expect(bar(page)).toHaveText(/변경 2건/); // the last line stays while it slides away
  await expect.poll(() => bar(page).evaluate((el) => getComputedStyle(el).visibility)).toBe("hidden");
});

test("⌘S / Ctrl+S saves: saving → tick → slides away", async ({ page }) => {
  await page.getByTestId("webhook").click();
  await page.keyboard.press("End");
  await page.keyboard.type("/v2");
  await expect(bar(page)).toHaveAttribute("data-state", "dirty");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(bar(page)).toHaveAttribute("data-state", "saving");
  await expect(bar(page).getByRole("button", { name: /저장/ })).toHaveAttribute("aria-busy", "true");
  await expect(bar(page)).toHaveAttribute("data-state", "saved");
  await expect(bar(page)).toContainText("저장했습니다");
  await expect(bar(page)).toHaveAttribute("data-state", "hidden", { timeout: 4000 });
  await expect(bar(page)).toHaveAttribute("data-was", "saved"); // the tick stays while it leaves
  await expect(page.getByTestId("webhook")).toBeFocused();
  await expect(page.locator("code").first()).toHaveText("spring-offsite");
});

test("a failed save keeps the bar in the error tone with 다시 시도", async ({ page }) => {
  await page.getByTestId("fail").check();
  await page.getByTestId("slug").fill("autumn-offsite");
  await page.getByTestId("slug").press("ControlOrMeta+s");
  await expect(bar(page)).toHaveAttribute("data-state", "error", { timeout: 4000 });
  await expect(bar(page)).toContainText("저장하지 못했습니다 (503)");
  await expect(bar(page).getByRole("button", { name: /다시 시도/ })).toBeVisible();
  await page.getByTestId("fail").uncheck();
  await bar(page).getByRole("button", { name: /다시 시도/ }).click();
  await expect(bar(page)).toHaveAttribute("data-state", "saved", { timeout: 4000 });
  await expect(page.locator("code").first()).toHaveText("autumn-offsite");
});

test("an invalid field blocks the save: it gets focus, its error eases open and its box shakes once", async ({ page }) => {
  await page.getByTestId("maxSize").click();
  await page.keyboard.press("ArrowUp");
  const slug = page.getByTestId("slug");
  await slug.fill("Bad Slug");
  await page.getByTestId("search").focus();
  // Blur already shows the error under the box; its row eases open.
  const err = page.locator(".field", { has: slug }).locator(".field-reveal[data-tone=danger]");
  await expect(err).toHaveAttribute("data-open");
  await slug.fill("Bad Slug!");
  await page.getByTestId("about").focus();
  await stretch(page);
  await page.keyboard.press("ControlOrMeta+s");
  const shakes = await scrub(page, "[data-testid=slug]", 10, () => slug.evaluate((el) => getComputedStyle(el).transform));
  await release(page);
  expect(shakes.some((t) => t !== "none" && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t))).toBe(true);
  await expect(slug).toBeFocused();
  await expect(slug).toHaveAttribute("aria-invalid", "true");
  await expect(bar(page)).toHaveAttribute("data-state", "dirty"); // not saving
  // Fixing the value clears the error as you type.
  await slug.fill("good-slug");
  await expect(slug).not.toHaveAttribute("aria-invalid");
  await expect(err).not.toHaveAttribute("data-open");
});

test("guard: leaving with changes shakes the bar and offers 버리고 이동", async ({ page }) => {
  await page.getByTestId("slug").fill("winter-offsite");
  await expect(bar(page)).toHaveAttribute("data-state", "dirty");
  await settle(page);
  await page.getByTestId("leave").focus();
  await stretch(page);
  await page.keyboard.press("Enter");
  const shake = await scrub(page, "[data-testid=savebar]", 10, () => bar(page).evaluate((el) => getComputedStyle(el).transform));
  await release(page);
  expect(shake.some((t) => t !== "none" && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t))).toBe(true);
  await expect(bar(page)).toContainText("이동하지 않았습니다");
  await page.getByRole("button", { name: "버리고 이동" }).click();
  await expect(page.getByTestId("log")).toContainText("버리고 프로젝트 목록으로");
  await expect(page.getByTestId("slug")).toHaveValue("spring-offsite");
  await expect(bar(page)).toHaveAttribute("data-state", "hidden");
});

// Stretched, any motion the reduce rule missed is still running when seek freezes it mid-way, and the read shows it.
test("reduced motion: no travel — the bar fades in place, the ring starts at full width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("slug").click();
  await page.keyboard.type("x");
  await expect(bar(page)).toHaveAttribute("data-state", "dirty");
  await seek(page, 0.5, "[data-testid=savebar]");
  expect(await bar(page).evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0);
  expect(Math.abs(await barY(page))).toBeLessThan(1);
  await page.getByTestId("webhook").click();
  await seek(page, 0.5, ".field:has([data-testid=webhook])");
  expect(await page.getByTestId("webhook").evaluate((el) => parseFloat(getComputedStyle(el.closest(".field-control")!).outlineWidth))).toBe(3);
  await release(page);
});

test("no axe violations: at rest, with an error, an open Select and the SaveBar up @chromium", async ({ page }) => {
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByTestId("slug").fill("Bad Slug");
  await page.getByTestId("about").focus();
  await page.getByTestId("visibility").click();
  await expect.poll(() => isOpen(page, "visibility")).toBe(true);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByTestId("leave").click();
  await expect(bar(page)).toContainText("이동하지 않았습니다");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test("closed hint, error and caps-lock rows leave the accessibility tree once collapsed", async ({ page }) => {
  const slug = page.getByTestId("slug");
  const field = page.locator(".field", { has: slug });
  const hint = field.getByText("영문 소문자로 시작하고");
  const errRow = field.locator(".field-reveal[data-tone=danger] p");
  // At rest: the hint shows, the (empty) error row is hidden.
  await expect(hint).toBeVisible();
  await expect(errRow).toBeHidden();
  await slug.fill("Bad Slug");
  await page.getByTestId("search").focus();
  await expect(field.getByRole("alert")).toBeVisible();
  // The hint gives way: once its row has collapsed its text is out of the tree.
  await expect(hint).toBeHidden();
  expect(await field.ariaSnapshot()).not.toContain("영문 소문자로 시작하고");
  // Fixed: the error row collapses, keeps its last text on screen meanwhile, and then leaves the tree too.
  await slug.fill("good-slug");
  await expect(errRow).toBeHidden();
  expect(await field.ariaSnapshot()).not.toMatch(/alert|일치/);
  // Caps Lock: the warning's text is only in the tree while it is on.
  const secret = page.getByTestId("secret");
  const caps = page.locator(".field", { has: secret }).locator(".field-reveal[data-tone=warning] p");
  await expect(caps).toBeHidden();
  await secret.focus();
  await secret.evaluate((el) => {
    const e = new KeyboardEvent("keydown", { key: "A", bubbles: true });
    Object.defineProperty(e, "getModifierState", { value: (k: string) => k === "CapsLock" });
    el.dispatchEvent(e);
  });
  await expect(caps).toBeVisible();
  await page.getByTestId("about").focus();
  await expect(caps).toBeHidden();
});

test("the textarea re-measures when its own width changes (no window resize), so its height stays right", async ({ page }) => {
  const about = page.getByTestId("about");
  await about.fill("가나다라마바사아자차카타파하 ".repeat(12));
  await settled(page);
  const wide = (await about.boundingBox())!.height;
  // Narrower box, same window: the text wraps onto more lines and the height follows (with no ResizeObserver loop).
  await page.evaluate(() => {
    const w = window as unknown as { __errs: string[] };
    w.__errs = [];
    addEventListener("error", (e) => w.__errs.push(e.message));
  });
  await about.evaluate((el) => void ((el.closest(".field") as HTMLElement).style.maxWidth = "240px"));
  await expect.poll(async () => (await about.boundingBox())!.height).toBeGreaterThan(wide + 20);
  const mirror = page.locator("[data-testid=about] ~ .field-mirror");
  await expect.poll(() => mirror.evaluate((m) => m.getBoundingClientRect().width)).toBeCloseTo(await about.evaluate((el) => el.getBoundingClientRect().width), 0);
  await settled(page);
  expect(await page.evaluate(() => (window as unknown as { __errs: string[] }).__errs)).toEqual([]);
});

test("typing into a field whose error is showing keeps every key (controlled input)", async ({ page }) => {
  const slug = page.getByTestId("slug");
  await slug.fill("");
  await slug.pressSequentially("1");
  await slug.blur();
  await expect(page.locator(".field-error").filter({ visible: true }).first()).toBeVisible();
  await slug.focus();
  // Replacing the bad text: the first key clears the error (a re-render mid-keystroke), the rest must still land.
  await slug.evaluate((el: HTMLInputElement) => el.select());
  await page.keyboard.type("abc-def", { delay: 15 });
  await expect(slug).toHaveValue("abc-def");
});

test("a hint that is there from the start doesn't play its swap rise on mount", async ({ page }) => {
  expect(await page.locator(".field-swap").count()).toBe(0);
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the SaveBar's saving spinner keeps turning, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await page.getByTestId("webhook").click();
    await page.keyboard.press("End");
    await page.keyboard.type("/v2");
    await expect(bar(page)).toHaveAttribute("data-state", "dirty");
    await expectSlowSpin(page, ".savebar-spin", () => page.keyboard.press("ControlOrMeta+s"));
  });
}

test("Select controlled open: the page's button opens it under the trigger, focus on the trigger; each change reports once; a refusing page keeps it shut", async ({ page }) => {
  const trigger = page.getByTestId("open-select");
  const list = page.locator(".select-list:popover-open");
  const log = page.getByTestId("open-select-log");
  await trigger.scrollIntoViewIfNeeded();
  await page.getByTestId("open-select-show").click();
  await expect(list).toHaveCount(1);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  // Placed as on a click: beside the trigger (below unless there is no room), at its start edge, at least as wide.
  const t = (await trigger.boundingBox())!, p = (await list.boundingBox())!;
  expect(p.y >= t.y + t.height - 1 || p.y + p.height <= t.y + 1).toBe(true);
  expect(Math.abs(p.x - t.x)).toBeLessThan(1);
  expect(p.width).toBeGreaterThanOrEqual(t.width - 1);
  // An open made through `open` isn't reported back.
  await expect(log).toHaveText("open=true · onOpenChange 0번");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(list).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 1번 (마지막 false)");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(list).toHaveCount(1);
  await expect(log).toHaveText("open=true · onOpenChange 2번 (마지막 true)");
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 3번 (마지막 false)");
  // Refused: the click and the keys only ask; the list stays shut.
  await page.getByTestId("open-select-lock").check();
  await trigger.click();
  await expect(log).toHaveText("open=false · onOpenChange 4번 (마지막 true)");
  await settled(page);
  await expect(list).toHaveCount(0);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("ArrowDown");
  await expect(log).toHaveText("open=false · onOpenChange 5번 (마지막 true)");
  await settled(page);
  await expect(list).toHaveCount(0);
  // The page's own open still works while it refuses the user's.
  await page.getByTestId("open-select-show").click();
  await expect(list).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(log).toHaveText("open=true · onOpenChange 6번 (마지막 false)");
  await expect(list).toHaveCount(1);
});

test("FormSection stacks by its own width: a narrow section on a wide screen puts the fields under the title", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const parts = (id: string) => page.getByTestId(id).evaluate((el) => {
    const head = el.querySelector(".form-section-head")!.getBoundingClientRect(), body = el.querySelector(".form-section-body")!.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { headBottom: head.bottom, headW: head.width, bodyTop: body.top, bodyLeft: body.left, headLeft: head.left, bodyW: body.width, inner: box.width - 48 };
  });
  const narrow = await parts("narrow-section");
  expect(narrow.bodyTop).toBeGreaterThanOrEqual(narrow.headBottom);
  expect(narrow.bodyLeft).toBeCloseTo(narrow.headLeft, 0);
  expect(narrow.bodyW).toBeCloseTo(narrow.inner, 0);
  expect(narrow.headW).toBeCloseTo(narrow.inner, 0);
  const wide = await parts("wide-section");
  expect(wide.bodyTop).toBeLessThan(wide.headBottom); // side by side
  expect(wide.headW).toBeGreaterThanOrEqual(220);
  expect(wide.headW).toBeLessThan(222);
  expect(wide.bodyLeft).toBeCloseTo(wide.headLeft + wide.headW + 40, 0);
});

// ---- Server validation: Form validationErrors, Field validate, useActionState (the last section) ---------------------
/** The error row under a control's Field: its text and whether it is open. */
const fieldError = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((el) => {
    const f = el.closest(".field")!, row = f.querySelector(".field-error")!;
    return { text: row.textContent ?? "", open: row.closest(".field-reveal")!.hasAttribute("data-open"), invalid: el.getAttribute("aria-invalid") === "true" };
  });
const invite = async (page: Page) => {
  await page.getByTestId("invite").scrollIntoViewIfNeeded();
  await page.getByTestId("invite-send").click();
};

test("server errors land in their Fields: announced, the first focused; each clears once its value changes; a new send shows them again", async ({ page }) => {
  const status = page.getByTestId("invite-status"), team = page.getByTestId("invite-team");
  const pickTeam = async (label: string, value: string) => {
    await team.click();
    await team.press("ControlOrMeta+a");
    await page.keyboard.type(label);
    await page.locator(`.combobox-list:popover-open .combobox-option[data-value="${value}"]`).click();
  };
  await invite(page);
  await expect(status).toHaveText("서버가 확인하는 중…");
  await expect(status).toHaveText("1번째 답: 고칠 칸이 3개 있습니다.");
  await expect.poll(() => fieldError(page, "invite-email")).toEqual({ text: "이미 초대한 주소입니다.", open: true, invalid: true });
  expect(await fieldError(page, "invite-team")).toEqual({ text: "이 팀은 자리가 가득 찼습니다.", open: true, invalid: true });
  expect(await fieldError(page, "invite-seats")).toEqual({ text: "남은 좌석은 5개입니다. 관리자에게 좌석을 더 요청하세요.", open: true, invalid: true });
  expect((await fieldError(page, "invite-labels")).open).toBe(false);
  await expect(page.getByTestId("invite-email")).toBeFocused();
  // An error is an alert when it arrives (not a quiet row).
  expect(await page.getByTestId("invite-email").evaluate((el) => el.closest(".field")!.querySelector(".field-error")!.getAttribute("role"))).toBe("alert");
  // Changing the value dismisses the server's word for it; the others stay.
  await page.getByTestId("invite-email").fill("minji@example.com");
  await expect.poll(async () => (await fieldError(page, "invite-email")).invalid).toBe(false);
  expect((await fieldError(page, "invite-team")).invalid).toBe(true);
  await page.getByTestId("invite-seats").fill("3");
  await page.getByTestId("invite-seats").blur();
  await expect.poll(async () => (await fieldError(page, "invite-seats")).invalid).toBe(false);
  // A server error stands until its value changes: the send is refused here, and the team takes focus.
  await page.getByTestId("invite-send").click();
  await expect(team).toBeFocused();
  expect(await fieldError(page, "invite-team")).toEqual({ text: "이 팀은 자리가 가득 찼습니다.", open: true, invalid: true });
  await expect(status).toHaveText("1번째 답: 고칠 칸이 3개 있습니다."); // nothing was sent
  // Another full team: the change dismisses the error, and the same words after the next send show again, focused.
  await pickTeam("성장", "growth");
  await expect.poll(async () => (await fieldError(page, "invite-team")).invalid).toBe(false);
  await page.getByTestId("invite-send").click();
  await expect(status).toHaveText("2번째 답: 고칠 칸이 1개 있습니다.");
  await expect(team).toBeFocused();
  await expect.poll(() => fieldError(page, "invite-team")).toEqual({ text: "이 팀은 자리가 가득 찼습니다.", open: true, invalid: true });
  // A team with room: the send goes through.
  await pickTeam("디자인", "design");
  await page.getByTestId("invite-send").click();
  await expect(status).toHaveText("minji@example.com 님을 초대했습니다.");
  expect((await fieldError(page, "invite-team")).invalid).toBe(false);
});

test("Field validate: runs after the browser's checks, shows on blur and follows the typing; blocks the send before the server", async ({ page }) => {
  await page.getByTestId("invite").scrollIntoViewIfNeeded();
  const email = page.getByTestId("invite-email");
  await email.fill("minji@gmail.com");
  expect((await fieldError(page, "invite-email")).open).toBe(false); // not while typing a first time
  await email.blur();
  await expect.poll(() => fieldError(page, "invite-email")).toEqual({ text: "회사 메일(@example.com)만 초대할 수 있습니다.", open: true, invalid: true });
  // The browser's own message comes first: a malformed address is "type" before it is "company".
  await email.fill("minji@");
  await expect.poll(async () => (await fieldError(page, "invite-email")).text).not.toContain("회사 메일");
  await email.fill("minji@example.com");
  await expect.poll(async () => (await fieldError(page, "invite-email")).invalid).toBe(false);
  // Controls that only use the Field context get it too: a fourth label, a Saturday.
  const labels = page.getByTestId("invite-labels");
  await labels.fill("결제");
  await labels.press("Enter");
  await labels.fill("긴급");
  await labels.press("Enter");
  await page.getByTestId("invite-start").fill("2026-12-05");
  await page.getByTestId("invite-start").blur();
  await expect.poll(async () => (await fieldError(page, "invite-labels")).text).toBe("라벨이 1개 많습니다.");
  await expect.poll(async () => (await fieldError(page, "invite-start")).text).toBe("주말에는 시작할 수 없습니다.");
  // A send is refused here: the first bad Field takes focus and nothing reaches the server.
  await page.getByTestId("invite-send").click();
  await expect(labels).toBeFocused();
  await expect(page.getByTestId("invite-status")).toHaveText("");
});

test("no axe violations: the server form at rest and with its errors showing @chromium", async ({ page }) => {
  const check = async () => {
    const r = await new AxeBuilder({ page }).include("[data-testid=invite]").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };
  await page.getByTestId("invite").scrollIntoViewIfNeeded();
  await check();
  await page.getByTestId("invite-send").click();
  await expect(page.getByTestId("invite-status")).toHaveText("1번째 답: 고칠 칸이 3개 있습니다.");
  await settled(page);
  await check();
});

test("Select groups: headings name the groups, the keys walk the listed order past a disabled option, a description reads after the name", async ({ page }) => {
  const trigger = page.getByTestId("region");
  const list = listbox(page, "region");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await expect.poll(() => isOpen(page, "region")).toBe(true);
  await expect(list.getByRole("group")).toHaveCount(3);
  await expect(list.locator(".select-group-label")).toHaveText(["아시아", "유럽", "북미"]);
  const seoul = list.locator('[role=option][data-value="seoul"]');
  await expect(seoul).toHaveAttribute("aria-selected", "true");
  await expect(seoul).toHaveAccessibleName("서울 ap-northeast-2");
  // ↓ from 서울: 도쿄, then past 싱가포르 (disabled) into the next group.
  const active = () => list.locator("[role=option][data-active]").getAttribute("data-value");
  await page.keyboard.press("ArrowDown");
  await expect.poll(active).toBe("tokyo");
  await page.keyboard.press("ArrowDown");
  await expect.poll(active).toBe("frankfurt");
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(page, "region")).toBe(false);
  await expect(trigger.locator(".select-value")).toHaveText("프랑크푸르트");
  await expect(trigger.locator(".select-value > svg")).toHaveCount(1);
  // The group's hairline and its icon: an icon sits before the label, the check at the end.
  await trigger.click();
  const row = list.locator('[role=option][data-value="frankfurt"]');
  const [icon, label, check] = await Promise.all([".select-option-icon", ".select-option-label", ":scope > svg"].map((s) => row.locator(s).boundingBox()));
  expect(icon!.x).toBeLessThan(label!.x);
  expect(check!.x).toBeGreaterThan(label!.x + label!.width - 1);
  await page.keyboard.press("Escape");
});

test("Select long grouped list: the current group's heading stays at the top while its options scroll under it", async ({ page }) => {
  const trigger = page.getByTestId("zone");
  const list = listbox(page, "zone");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await expect.poll(() => isOpen(page, "zone")).toBe(true);
  await settled(page);
  expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight + 40)).toBe(true);
  // Scroll into the middle of 유럽: its heading is pinned to the list's top edge, over the options.
  await list.evaluate((el) => {
    const g = [...el.querySelectorAll<HTMLElement>(".select-group")][1];
    el.scrollTop += g.getBoundingClientRect().top - el.getBoundingClientRect().top + 60;
  });
  const pinned = await list.evaluate((el) => {
    const h = [...el.querySelectorAll<HTMLElement>(".select-group-label")][1];
    const r = h.getBoundingClientRect(), top = el.getBoundingClientRect().top + el.clientTop;
    const at = (y: number) => { const u = document.elementFromPoint(r.left + 20, y); return !!u && (u === h || h.contains(u)); };
    return { gap: Math.round(r.top - top), text: h.textContent, edge: at(top + 1), middle: at(r.top + r.height / 2) };
  });
  expect(pinned).toEqual({ gap: 0, text: "유럽", edge: true, middle: true });
  // The keys keep the active option in view under the heading.
  await page.keyboard.press("End");
  await expect.poll(() => list.locator("[role=option][data-active]").getAttribute("data-value")).toBe("오클랜드");
  await expect(list.locator("[role=option][data-active]")).toBeInViewport();
  await page.keyboard.press("Escape");
});

test("Select fitContent: the trigger is as wide as its widest option whatever is chosen; the list keeps its own width", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.scrollIntoViewIfNeeded();
  const w0 = (await trigger.boundingBox())!.width;
  const row = (await trigger.locator("xpath=..").boundingBox())!;
  expect(w0).toBeLessThan(row.width - 60); // not the full width of its row
  // Wide enough for the longest label without cutting it.
  expect(await trigger.locator(".select-value").evaluate((el) => el.scrollWidth <= el.clientWidth + 0.5)).toBe(true);
  await trigger.click();
  await expect.poll(() => isOpen(page, "sort")).toBe(true);
  const list = listbox(page, "sort");
  const [min, anchor] = await list.evaluate((el) => [el.style.minWidth, el.style.getPropertyValue("--anchor-width")]);
  expect(min).toBe("");
  expect(Math.abs(parseFloat(anchor) - w0)).toBeLessThanOrEqual(1);
  await list.getByRole("option", { name: "이름순" }).click();
  await expect(page.getByTestId("sort-log")).toHaveText("name");
  expect((await trigger.boundingBox())!.width).toBeCloseTo(w0, 0);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("sort-log")).toHaveText("owner");
  expect((await trigger.boundingBox())!.width).toBeCloseTo(w0, 0);
});
