import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  await page.goto("/#otpinput");
  await page.evaluate(() => document.fonts.ready);
});

const root = (id: string) => `.otp:has(> [data-testid="${id}"])`;

/** The input's value and selection, and what the boxes draw: characters, active boxes, the box with the caret. */
const state = (page: Page, id: string) =>
  page.locator(root(id)).evaluate((el) => {
    const input = el.querySelector("input")!;
    const slots = [...el.querySelectorAll(".otp-slot")];
    return {
      value: input.value,
      sel: [input.selectionStart, input.selectionEnd],
      text: slots.map((s) => s.querySelector(".otp-char")?.textContent ?? "").join(""),
      active: slots.flatMap((s, i) => (s.hasAttribute("data-active") ? [i] : [])),
      caret: slots.findIndex((s) => s.querySelector(".otp-caret")),
    };
  });

/** The centre of box `i` (the boxes let the pointer through to the input). */
const box = async (page: Page, id: string, i: number) => {
  const b = (await page.locator(`${root(id)} .otp-slot`).nth(i).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const clickBox = async (page: Page, id: string, i: number) => {
  const { x, y } = await box(page, id, i);
  await page.mouse.click(x, y);
};

/**
 * A paste event carrying `text` (the clipboard itself is not open to tests in every engine). Firefox empties the
 * clipboardData of a script-made ClipboardEvent, so the event gets a stand-in with just getData.
 */
const paste = (page: Page, id: string, text: string) =>
  page.getByTestId(id).evaluate((el, text) => {
    const e = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(e, "clipboardData", { value: { getData: (type: string) => (/^text(\/plain)?$/.test(type) ? text : "") } });
    el.dispatchEvent(e);
  }, text);

test("typing fills the boxes; Backspace, ←/→, Home/End and Delete move the caret box by box @cross", async ({ page }) => {
  await clickBox(page, "totp", 3);
  await expect(page.getByTestId("totp")).toBeFocused();
  expect(await state(page, "totp")).toMatchObject({ value: "", caret: 0, active: [0] }); // never past the first empty box
  await page.keyboard.type("123");
  expect(await state(page, "totp")).toMatchObject({ value: "123", text: "123", caret: 3, active: [3] });
  await page.keyboard.press("Backspace");
  expect(await state(page, "totp")).toMatchObject({ value: "12", caret: 2 });
  await page.keyboard.press("ArrowLeft");
  expect(await state(page, "totp")).toMatchObject({ active: [1], sel: [1, 2], caret: -1 });
  await page.keyboard.press("ArrowLeft");
  expect(await state(page, "totp")).toMatchObject({ active: [0], sel: [0, 1] });
  await page.keyboard.press("ArrowRight");
  expect(await state(page, "totp")).toMatchObject({ active: [1], sel: [1, 2] });
  await page.keyboard.type("9"); // over a filled box: replaces it and moves on
  expect(await state(page, "totp")).toMatchObject({ value: "19", caret: 2 });
  await page.keyboard.press("Home");
  expect(await state(page, "totp")).toMatchObject({ active: [0], sel: [0, 1] });
  await page.keyboard.press("End");
  expect(await state(page, "totp")).toMatchObject({ caret: 2 });
  await page.keyboard.type("3456x7");
  expect(await state(page, "totp")).toMatchObject({ value: "193457", active: [5], caret: -1 });
  await expect(page.getByTestId("totp-complete")).toHaveText("완료 2번 · 193457"); // 193456, then 7 over the last box
  await page.keyboard.press("Home");
  await page.keyboard.press("Delete");
  expect(await state(page, "totp")).toMatchObject({ value: "93457", active: [0], sel: [0, 1] });
});

test("a click goes to the box under the pointer, a filled one selected so typing replaces it @cross", async ({ page }) => {
  const input = page.getByTestId("totp");
  await input.focus();
  await page.keyboard.type("1234");
  await clickBox(page, "totp", 1);
  expect(await state(page, "totp")).toMatchObject({ active: [1], sel: [1, 2] });
  await page.keyboard.type("7");
  expect(await state(page, "totp")).toMatchObject({ value: "1734", active: [2], sel: [2, 3] });
  await clickBox(page, "totp", 5);
  expect(await state(page, "totp")).toMatchObject({ caret: 4, sel: [4, 4] });
  // The input paints nothing itself: no text, caret or selection of its own over the boxes.
  const look = await input.evaluate((el) => {
    const cs = getComputedStyle(el);
    return [cs.color, cs.caretColor, cs.backgroundColor];
  });
  expect(look.every((c) => /rgba\(0, 0, 0, 0\)|transparent/.test(c))).toBe(true);
});

test("paste: a whole code with separators fills every box; a piece goes in at the caret @cross", async ({ page }) => {
  await page.getByTestId("totp").focus();
  await paste(page, "totp", "123-456");
  expect(await state(page, "totp")).toMatchObject({ value: "123456", active: [5] });
  await expect(page.getByTestId("totp-complete")).toHaveText("완료 1번 · 123456");
  await paste(page, "totp", "인증번호 [987 654]를 입력하세요");
  expect(await state(page, "totp")).toMatchObject({ value: "987654" });
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await paste(page, "totp", "1");
  expect(await state(page, "totp")).toMatchObject({ value: "98761", caret: 5 });
});

test("text inserted at once (SMS autofill, an IME commit) is cleaned: full-width digits become digits @cross", async ({ page }) => {
  await page.getByTestId("totp").focus();
  await page.keyboard.insertText("１２３４５６");
  expect(await state(page, "totp")).toMatchObject({ value: "123456", text: "123456", active: [5] });
  await expect(page.getByTestId("totp-complete")).toHaveText("완료 1번 · 123456");
  // Letters can't land in a numeric code.
  await page.keyboard.press("Backspace");
  await page.keyboard.type("가a");
  expect(await state(page, "totp")).toMatchObject({ value: "12345", caret: 5 });
});

test("alphanumeric: letters and digits, hyphens dropped @cross", async ({ page }) => {
  await page.getByTestId("invite").focus();
  await page.keyboard.type("k7m2-q9xa");
  expect(await state(page, "invite")).toMatchObject({ value: "K7M2Q9XA", active: [7] });
  await expect(page.getByTestId("invite-value")).toHaveText("K7M2Q9XA");
});

test("Hangul IME: the composition shows in the boxes, then leaves only what a code allows @chromium", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.getByTestId("totp").focus();
  await page.keyboard.type("12");
  await cdp.send("Input.imeSetComposition", { text: "ㄱ", selectionStart: 1, selectionEnd: 1 });
  expect((await state(page, "totp")).text).toBe("12ㄱ");
  await cdp.send("Input.insertText", { text: "가" });
  expect(await state(page, "totp")).toMatchObject({ value: "12", text: "12", caret: 2 });
  // Full-width digits through an IME.
  await cdp.send("Input.imeSetComposition", { text: "３", selectionStart: 1, selectionEnd: 1 });
  await cdp.send("Input.insertText", { text: "３４" });
  expect(await state(page, "totp")).toMatchObject({ value: "1234", caret: 4 });
  // A composition over a filled box that leaves nothing valid puts the box back.
  await page.keyboard.press("Home");
  await cdp.send("Input.imeSetComposition", { text: "ㅎ", selectionStart: 1, selectionEnd: 1 });
  await cdp.send("Input.insertText", { text: "하" });
  expect(await state(page, "totp")).toMatchObject({ value: "1234", active: [0], sel: [0, 1] });
});

test("in a form: required and incomplete codes are stopped with the Field message; a full one is submitted", async ({ page }) => {
  const input = page.getByTestId("totp");
  const form = page.locator("form").filter({ has: input });
  await form.locator("button[type=submit]").click();
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(`${root("totp")} .otp-slot`).first()).toHaveCSS("border-top-color", await page.evaluate(() => {
    const p = document.createElement("i");
    p.style.color = "var(--color-danger)";
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  }));
  await page.keyboard.type("12");
  await form.locator("button[type=submit]").click();
  await expect(form.locator(".field-error")).toHaveText("6자리를 모두 입력하세요. 4자리가 남았습니다.");
  await expect(input).toBeFocused();
  await page.keyboard.type("3456");
  await expect(input).not.toHaveAttribute("aria-invalid");
  await form.locator("button[type=submit]").click();
  await expect(page.getByTestId("totp-sent")).toHaveText("otp=123456");
});

test("SMS check: a wrong code clears with an error and keeps the focus; the right one verifies", async ({ page }) => {
  const input = page.getByTestId("sms");
  await input.focus();
  await page.keyboard.type("111111");
  await expect(page.locator(".field").filter({ has: input }).locator(".field-error")).toHaveText("인증번호가 일치하지 않습니다. 다시 입력하세요.");
  expect(await state(page, "sms")).toMatchObject({ value: "", caret: 0 });
  await expect(input).toBeFocused();
  await page.keyboard.type("246810");
  await expect(page.getByTestId("sms-status")).toHaveText("인증되었습니다.");
  await expect(input).toBeDisabled();
});

test("the active box takes the focus ring; the others don't", async ({ page }) => {
  await page.getByTestId("totp").focus();
  await page.keyboard.type("12");
  await settled(page);
  const rings = await page.locator(`${root("totp")} .otp-slot`).evaluateAll((els) => els.map((e) => getComputedStyle(e).outlineWidth));
  expect(rings).toEqual(["0px", "0px", "3px", "0px", "0px", "0px"]);
  await page.getByTestId("totp").blur();
  await settled(page);
  expect(await page.locator(`${root("totp")} [data-active]`).count()).toBe(0);
});

test("a new character pops in (small spring); under reduced motion it only fades", async ({ page }) => {
  const slot = `${root("totp")} .otp-slot`;
  await page.getByTestId("totp").focus();
  await stretch(page);
  await page.keyboard.type("5");
  const scales = await scrub(page, slot, 12, () => page.locator(`${slot} .otp-char`).first().evaluate((el) => {
    const s = getComputedStyle(el).scale;
    return s === "none" ? 1 : parseFloat(s);
  }));
  await release(page);
  expect(scales[0]).toBeLessThan(0.75);
  expect(scales.at(-1)).toBe(1);
  expect(Math.max(...scales)).toBeLessThan(1.2); // a small overshoot at most

  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await stretch(page);
  await page.keyboard.type("6");
  await seek(page, 0.1, slot);
  const second = page.locator(`${slot} .otp-char`).nth(1);
  expect(await second.evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(none|1)$/);
  await release(page);
});

test("the caret blinks; reduced motion keeps it steady", async ({ page }) => {
  const caret = `${root("totp")} .otp-caret`;
  await page.getByTestId("totp").focus();
  const blink = () => page.locator(caret).evaluate((el) => el.getAnimations().map((a) => [(a as CSSAnimation).animationName, a.effect!.getTiming().iterations]));
  expect(await blink()).toEqual([["otp-blink", Infinity]]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.type("1");
  expect(await blink()).toEqual([]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.keyboard.type("2");
  expect(await blink()).toEqual([]);
});

test("boxes are 44px (34px small), empty or not; eight fit a phone without scrolling sideways @cross", async ({ page }) => {
  const widths = (id: string) => page.locator(`${root(id)} .otp-slot`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(new Set(await widths("totp"))).toEqual(new Set([44])); // empty
  expect(new Set(await widths("readonly"))).toEqual(new Set([44])); // filled
  expect(new Set(await widths("pin"))).toEqual(new Set([34]));
  // The row is as wide as its boxes, not the whole Field (a click beside them is not a click on the code).
  expect(await page.locator(root("totp")).evaluate((el) => el.getBoundingClientRect().width)).toBe(6 * 44 + 5 * 8);
  await page.setViewportSize({ width: 360, height: 740 });
  await settled(page);
  const fit = await page.locator(root("invite")).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { right: r.right, slots: [...el.querySelectorAll(".otp-slot")].map((s) => s.getBoundingClientRect().width) };
  });
  expect(fit.right).toBeLessThanOrEqual(360);
  expect(Math.min(...fit.slots)).toBeGreaterThan(20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("no axe violations, with a focused code and an error @chromium", async ({ page }) => {
  await page.locator('[data-testid="totp"]').focus();
  await page.keyboard.type("123");
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations).toEqual([]);
});
