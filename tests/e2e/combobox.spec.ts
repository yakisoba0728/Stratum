import { test, expect, type Page, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/#combobox");
  await page.evaluate(() => document.fonts.ready);
});

const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const city = (page: Page) => page.getByTestId("city");
const list = (page: Page) => page.locator(".combobox-list:popover-open");
const hlSel = ".combobox-list:popover-open .combobox-hl";
const hlY = (page: Page) => page.locator(hlSel).evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
const active = (page: Page) => city(page).evaluate((el) => document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.textContent ?? null);

test("typing filters by Hangul initials; arrows and Enter pick; Escape closes, then clears @cross", async ({ page }) => {
  const input = city(page);
  await input.click();
  await input.press("ControlOrMeta+a");
  await page.keyboard.type("ㅈㅈ");
  await expect(list(page).getByRole("option")).toHaveText(["전주", "제주"]);
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => active(page)).toBe("전주");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => active(page)).toBe("제주");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("제주");
  await expect(page.getByTestId("log")).toContainText("도시=제주");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(input).toBeFocused();
  // Reopening on a chosen value lists everything, starting on the chosen one.
  await page.keyboard.press("ArrowDown");
  await expect(list(page).getByRole("option")).toHaveCount(13);
  await expect.poll(() => active(page)).toBe("제주");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(input).toHaveValue("제주");
  await page.keyboard.press("Escape");
  await expect(input).toHaveValue("");
  await expect(page.getByTestId("log")).toContainText("도시=∅");
});

test("the list sits under the box at its width; a click picks and leaving puts back unmatched text", async ({ page }) => {
  await page.getByTestId("pay").click();
  await expect(list(page)).toHaveCount(1);
  await settle(page);
  const box = (await page.locator(".combobox").nth(1).boundingBox())!;
  const panel = (await list(page).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(box.y + box.height);
  expect(Math.abs(panel.x - box.x)).toBeLessThan(1);
  expect(Math.abs(panel.width - box.width)).toBeLessThan(1);
  // A disabled option ignores the click.
  await list(page).getByRole("option", { name: /휴대폰 결제/ }).click({ force: true });
  await expect(page.getByTestId("log")).toContainText("결제=∅");
  await list(page).getByRole("option", { name: /계좌 이체/ }).click();
  await expect(page.getByTestId("pay")).toHaveValue("계좌 이체");
  await expect(page.getByTestId("pay")).toBeFocused();
  await expect(page.getByTestId("log")).toContainText("결제=transfer");
  await page.keyboard.type("는 없음");
  await page.getByRole("heading", { name: "Combobox" }).click();
  await expect(page.getByTestId("pay")).toHaveValue("계좌 이체");
});

test("allowCustom keeps typed text; async search shows a loading row, then results", async ({ page }) => {
  const cat = page.getByTestId("cat");
  await cat.click();
  await page.keyboard.type("워크숍");
  await expect(page.locator(".combobox-note:visible")).toHaveText("결과가 없습니다");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toContainText("분류=워크숍");

  const who = page.getByTestId("who");
  await who.click();
  await page.keyboard.type("서");
  await expect(list(page).locator(".combobox-note")).toContainText("불러오는 중");
  await expect(list(page).getByRole("listbox")).toHaveAttribute("aria-busy", "true");
  await expect(list(page).getByRole("option")).toHaveText(["박서연", "강서준"]);
  await page.keyboard.press("ArrowDown"); // the first match is already active
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toContainText("담당자=강서준");
});

test("the panel grows in mid-flight and the highlight glides between options", async ({ page }) => {
  const o = () => list(page).evaluate((el) => Number(getComputedStyle(el).opacity));
  await stretch(page);
  await city(page).click();
  const frames = await scrub(page, ".combobox-list:popover-open", 12, o);
  await release(page);
  expect(frames.some((x) => x > 0.02 && x < 0.98), JSON.stringify(frames)).toBe(true);
  await settle(page);
  expect(await o()).toBe(1);
  await page.keyboard.press("ArrowDown"); // onto 서울 (the chosen one)
  await settle(page);
  await stretch(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const ys = await scrub(page, hlSel, 12, () => hlY(page));
  await release(page);
  const end = await hlY(page);
  expect(end).toBeGreaterThan(60);
  expect(ys.some((y) => y > 1 && y < end - 1), JSON.stringify(ys)).toBe(true);
});

test("the option the keys reach carries the accent ring; one under the pointer is only tinted", async ({ page }) => {
  const ring = () => page.locator(hlSel).evaluate((el) => getComputedStyle(el).boxShadow);
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(await ring()).toContain("inset");
  await list(page).getByRole("option").nth(3).hover();
  await settle(page);
  expect(await ring()).toBe("none");
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(await ring()).toContain("inset");
});

test("reduced motion: the highlight jumps, the panel neither moves nor scales", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  const before = await hlY(page);
  // Read in the first frame after the key, armed before it: a read sent after can land frames later and miss a held row.
  await page.evaluate((sel) => {
    (window as unknown as { __first: Promise<number> }).__first = new Promise((done) => document.addEventListener("keydown", () => requestAnimationFrame(() =>
      done(parseFloat(getComputedStyle(document.querySelector(sel)!).translate.split(" ")[1] ?? "0"))), { capture: true, once: true }));
  }, hlSel);
  await stretch(page); // a glide would surely still be running in that frame
  await page.keyboard.press("ArrowDown");
  const first = await page.evaluate(() => (window as unknown as { __first: Promise<number> }).__first);
  await release(page);
  await settle(page);
  const end = await hlY(page);
  expect(end).toBeGreaterThan(before);
  expect(first).toBe(end); // the first frame already has it where it ends
  const [translate, scale] = await list(page).evaluate((el) => [getComputedStyle(el).translate, getComputedStyle(el).scale]);
  expect(["none", "0px"]).toContain(translate);
  expect(["none", "1"]).toContain(scale);
});

test("on a phone the list stays under the box, inside the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByTestId("pay").scrollIntoViewIfNeeded();
  await page.getByTestId("pay").click();
  await settle(page);
  const box = (await page.locator(".combobox").nth(1).boundingBox())!;
  const panel = (await list(page).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(box.y + box.height);
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const h = await list(page).getByRole("option").first().evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(44);
});

test("no axe violations, closed or open @chromium", async ({ page }) => {
  await settle(page); // Field hints rise in on mount (field-swap); mid-fade they read as low contrast
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.keyboard.type("없는 도시");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the loading spinner keeps turning, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await page.getByTestId("who").click();
    await expectSlowSpin(page, ".combobox-spinner", () => page.keyboard.type("서"));
  });
}

test("controlled open: the page's button opens the list under the box and focuses the input; each change reports once; a refusing page keeps it shut", async ({ page }) => {
  const input = page.getByTestId("open-combo");
  const log = page.getByTestId("open-combo-log");
  await input.scrollIntoViewIfNeeded();
  await page.getByTestId("open-combo-show").click();
  await expect(list(page)).toHaveCount(1);
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect(list(page).getByRole("option")).toHaveCount(13);
  await settle(page);
  const box = (await page.locator(".combobox").filter({ has: input }).boundingBox())!;
  const panel = (await list(page).boundingBox())!;
  // Placed as on a click: beside the box (below unless there is no room), at its width.
  expect(panel.y >= box.y + box.height - 1 || panel.y + panel.height <= box.y + 1).toBe(true);
  expect(Math.abs(panel.x - box.x)).toBeLessThan(1);
  expect(Math.abs(panel.width - box.width)).toBeLessThan(1);
  // An open made through `open` isn't reported back.
  await expect(log).toHaveText("open=true · onOpenChange 0번");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 1번 (마지막 false)");
  // Typing opens once, however many keys.
  await page.keyboard.type("ㅈㅈ");
  await expect(list(page).getByRole("option")).toHaveText(["전주", "제주"]);
  await expect(log).toHaveText("open=true · onOpenChange 2번 (마지막 true)");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("전주");
  await expect(list(page)).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 3번 (마지막 false)");
  await page.keyboard.press("Alt+ArrowDown");
  await expect(list(page)).toHaveCount(1);
  await expect(log).toHaveText("open=true · onOpenChange 4번 (마지막 true)");
  // Tab closes on the key and the blur that follows finds it closed: one report.
  await page.keyboard.press("Tab");
  await expect(list(page)).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 5번 (마지막 false)");
  // Refused: the click and the keys only ask; the list stays shut.
  await page.getByTestId("open-combo-lock").check();
  await input.click();
  await expect(log).toHaveText("open=false · onOpenChange 6번 (마지막 true)");
  await page.keyboard.press("ArrowDown");
  await expect(log).toHaveText("open=false · onOpenChange 7번 (마지막 true)");
  await settle(page);
  await expect(list(page)).toHaveCount(0);
  await expect(input).toHaveAttribute("aria-expanded", "false");
  // The page's own open still works while it refuses the user's, and Escape can't close it then.
  await page.getByTestId("open-combo-show").click();
  await expect(list(page)).toHaveCount(1);
  await expect(input).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(log).toHaveText("open=true · onOpenChange 8번 (마지막 false)");
  await expect(list(page)).toHaveCount(1);
});

// Option groups, `multiple` and right-to-left (demos appended at the end of the page, so the indices above hold).
const boxOf = (page: Page, id: string) => page.locator(".combobox").filter({ has: page.getByTestId(id) });
const chipsOf = (page: Page, id: string) => boxOf(page, id).locator(".combobox-chips .tag-label");
const removesOf = (page: Page, id: string) => boxOf(page, id).locator(".combobox-chips .tag-remove");
const statusOf = (page: Page, id: string) => boxOf(page, id).locator("xpath=following-sibling::span[contains(@class, 'combobox-status')][1]");
const activeOf = (page: Page, id: string) => page.getByTestId(id).evaluate((el) =>
  document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.querySelector(".combobox-option-text > :first-child")?.textContent ?? null);
const optionNames = (page: Page) => list(page).locator(".combobox-option-text > :first-child");
const optionAt = (page: Page, value: string) => list(page).locator(`.combobox-option[data-value="${value}"]`);
/** The horizontal extent of an element's text (not its box). */
const textSpan = (el: Element) => {
  const r = document.createRange();
  r.selectNodeContents(el);
  const t = r.getBoundingClientRect(), b = el.getBoundingClientRect();
  return { left: t.left - b.left, right: b.right - t.right };
};

test("option groups: headings name their groups; the keys and the gliding highlight pass over them; filtering drops an empty group", async ({ page }) => {
  const input = page.getByTestId("group-combo");
  await input.scrollIntoViewIfNeeded();
  await input.click();
  const groups = list(page).getByRole("group");
  await expect(groups).toHaveCount(2);
  await expect(list(page).locator(".combobox-group-label")).toHaveText(["외부로 보내기", "연결한 앱"]);
  for (const g of await groups.all()) {
    const heading = await g.getAttribute("aria-labelledby");
    await expect(g.locator(`[id="${heading}"]`)).toHaveCount(1);
  }
  await expect(optionNames(page)).toHaveText(["받은 편지함", "이메일", "문자", "휴대폰 알림", "Slack", "Microsoft Teams", "웹훅"]);
  // Opened by a click nothing is highlighted: onto 받은 편지함, down through 외부로 보내기 and over the 연결한 앱 heading onto Slack.
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  await expect.poll(() => activeOf(page, "group-combo")).toBe("Slack");
  await settle(page);
  // The highlight sits exactly on the option it reached, not offset by the headings.
  const onActive = async () => {
    const [hl, opt] = await Promise.all([page.locator(hlSel).boundingBox(), list(page).locator(".combobox-option[data-active]").boundingBox()]);
    expect(Math.abs(hl!.y - opt!.y)).toBeLessThan(1);
    expect(Math.abs(hl!.height - opt!.height)).toBeLessThan(1);
  };
  await onActive();
  // Back over the heading: the highlight glides through the gap, mid-flight between the two rows.
  const from = await hlY(page);
  await stretch(page);
  await page.keyboard.press("ArrowUp");
  const ys = await scrub(page, hlSel, 12, () => hlY(page));
  await release(page);
  await settle(page);
  const to = await hlY(page);
  expect(to).toBeLessThan(from);
  expect(ys.some((y) => y < from - 1 && y > to + 1), JSON.stringify(ys)).toBe(true);
  await onActive();
  // End skips the disabled 웹훅.
  await page.keyboard.press("End");
  await expect.poll(() => activeOf(page, "group-combo")).toBe("Microsoft Teams");
  await page.keyboard.type("이");
  await expect(groups).toHaveCount(1);
  await expect(list(page).locator(".combobox-group-label")).toHaveText(["외부로 보내기"]);
  await expect(optionNames(page)).toHaveText(["이메일"]);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("group-log")).toHaveText("채널=email");
  await expect(input).toHaveValue("이메일");
});

test("multiple: a pick adds a chip, clears the text and keeps the list open with the option checked; Backspace and × remove", async ({ page }) => {
  const input = page.getByTestId("multi");
  const log = page.getByTestId("multi-log");
  await input.scrollIntoViewIfNeeded();
  await input.click();
  await expect(list(page).getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
  await page.keyboard.type("ㅂㅅ");
  await expect(optionNames(page)).toHaveText(["박서연"]);
  await page.keyboard.press("Enter");
  await expect(log).toHaveText('공유=["김민지","박서연"]');
  await expect(input).toHaveValue("");
  await expect(list(page)).toHaveCount(1);
  await expect(list(page).getByRole("option")).toHaveCount(12);
  await expect.poll(() => activeOf(page, "multi")).toBe("박서연");
  await expect(chipsOf(page, "multi")).toHaveText(["김민지", "박서연"]);
  await expect(statusOf(page, "multi")).toContainText("박서연 선택함");
  const chosen = list(page).locator('.combobox-option[aria-selected="true"]');
  await expect(chosen.locator(".combobox-option-text > :first-child")).toHaveText(["김민지", "박서연"]);
  await settle(page);
  expect(await chosen.first().locator("svg").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  expect(await list(page).locator('.combobox-option[aria-selected="false"] svg').first().evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  // A click adds another; focus stays in the input and the list stays open.
  await optionAt(page, "최하준").click();
  await expect(log).toHaveText('공유=["김민지","박서연","최하준"]');
  await expect(input).toBeFocused();
  await expect(list(page)).toHaveCount(1);
  // A click on a chosen option takes it out again.
  await optionAt(page, "박서연").click();
  await expect(log).toHaveText('공유=["김민지","최하준"]');
  await expect(statusOf(page, "multi")).toContainText("박서연 선택 해제함");
  await page.keyboard.press("Backspace");
  await expect(log).toHaveText('공유=["김민지"]');
  await expect(removesOf(page, "multi")).toHaveAttribute("aria-label", "김민지 선택 해제");
  await removesOf(page, "multi").click();
  await expect(log).toHaveText("공유=[]");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("placeholder", "이름");
});

test("multiple: ← walks into the chips, Backspace there removes and moves on, Escape goes back", async ({ page }) => {
  const input = page.getByTestId("multi");
  await input.scrollIntoViewIfNeeded();
  await input.click();
  for (const name of ["이도윤", "정지우"]) await optionAt(page, name).click();
  await expect(chipsOf(page, "multi")).toHaveText(["김민지", "이도윤", "정지우"]);
  await page.keyboard.press("ArrowLeft");
  await expect(list(page)).toHaveCount(0);
  await expect(removesOf(page, "multi").nth(2)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(removesOf(page, "multi").nth(1)).toBeFocused();
  await page.keyboard.press("Backspace");
  await expect(chipsOf(page, "multi")).toHaveText(["김민지", "정지우"]);
  await expect(removesOf(page, "multi").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(input).toBeFocused();
});

test("multiple: chips wrap onto new rows and the open list moves down with the box", async ({ page }) => {
  const input = page.getByTestId("multi");
  await input.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await input.click();
  const box = boxOf(page, "multi");
  const h0 = (await box.boundingBox())!.height;
  for (const name of ["이도윤", "박서연", "최하준", "정지우", "강서준", "조하은", "윤시우", "장예린", "임주원"]) await optionAt(page, name).click();
  await expect(chipsOf(page, "multi")).toHaveCount(10);
  await settle(page);
  const b = (await box.boundingBox())!;
  expect(b.height).toBeGreaterThan(h0 + 10);
  const tops = await chipsOf(page, "multi").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBeGreaterThan(1);
  const panel = (await list(page).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
  expect(Math.abs(panel.width - b.width)).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("multiple: past four rows the box scrolls inside itself, and an add scrolls it back to the input", async ({ page }) => {
  const box = boxOf(page, "multi-many");
  await box.scrollIntoViewIfNeeded();
  const m = await box.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth, h: el.getBoundingClientRect().height }));
  expect(m.sh).toBeGreaterThan(m.ch);
  expect(m.sw).toBeLessThanOrEqual(m.cw);
  const chip = (await boxOf(page, "multi-many").locator(".combobox-chips > .tag").first().boundingBox())!.height;
  expect(m.h).toBeLessThan(chip * 6);
  await box.evaluate((el) => void (el.scrollTop = 0));
  await page.getByTestId("multi-many").click();
  await page.keyboard.type("부천");
  await page.keyboard.press("Enter");
  await expect(chipsOf(page, "multi-many")).toHaveCount(25);
  await expect.poll(() => box.evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1)).toBe(true);
  await expect(page.getByTestId("multi-many")).toBeInViewport();
});

test("multiple in a form: one value per hidden input, required stops an empty submit, a reset brings back the default", async ({ page }) => {
  const input = page.getByTestId("multi-form");
  const sent = page.getByTestId("multi-sent");
  await input.scrollIntoViewIfNeeded();
  await page.getByTestId("multi-submit").click();
  await expect(sent).toHaveText("이도윤");
  await input.click();
  await page.keyboard.type("오수");
  await page.keyboard.press("Enter");
  await expect(chipsOf(page, "multi-form")).toHaveText(["이도윤", "오수아"]);
  await page.getByTestId("multi-submit").click();
  await expect(sent).toHaveText("이도윤, 오수아");
  await input.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(chipsOf(page, "multi-form")).toHaveCount(0);
  await page.getByTestId("multi-submit").click();
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".field").filter({ has: input }).locator(".field-reveal[data-open] [role=alert]")).toHaveText("하나 이상 선택하세요.");
  await expect(sent).toHaveText("이도윤, 오수아");
  await page.getByTestId("multi-reset").click();
  await expect(chipsOf(page, "multi-form")).toHaveText(["이도윤"]);
  await expect(input).not.toHaveAttribute("aria-invalid");
  await page.getByTestId("multi-submit").click();
  await expect(sent).toHaveText("이도윤");
});

test("multiple: disabled shows the chips but changes nothing", async ({ page }) => {
  const input = page.getByTestId("multi-disabled");
  await input.scrollIntoViewIfNeeded();
  await expect(input).toBeDisabled();
  await expect(removesOf(page, "multi-disabled")).toHaveCount(2);
  for (const b of await removesOf(page, "multi-disabled").all()) await expect(b).toBeDisabled();
  await boxOf(page, "multi-disabled").click({ force: true });
  await expect(list(page)).toHaveCount(0);
  await expect(chipsOf(page, "multi-disabled")).toHaveText(["서울", "부산"]);
});

// CDP drives the composition, so Chromium only (as OTPInput's IME test).
test("multiple: a Hangul IME composition filters as it goes, and Enter after it picks @chromium", async ({ page }) => {
  const input = page.getByTestId("multi");
  await input.scrollIntoViewIfNeeded();
  await input.click();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "ㅇ", selectionStart: 1, selectionEnd: 1 });
  await expect(optionNames(page).filter({ hasText: "오수아" })).toHaveCount(1);
  // 최하준 has no syllable starting with ㅇ (박서연 does: 연).
  await expect(optionNames(page).filter({ hasText: "최하준" })).toHaveCount(0);
  await cdp.send("Input.imeSetComposition", { text: "오", selectionStart: 1, selectionEnd: 1 });
  await expect(optionNames(page)).toHaveText(["오수아"]);
  await cdp.send("Input.insertText", { text: "오" });
  await expect(input).toHaveValue("오");
  await page.keyboard.press("Enter");
  await expect(chipsOf(page, "multi")).toHaveText(["김민지", "오수아"]);
  await expect(input).toHaveValue("");
  await expect(list(page)).toHaveCount(1);
});

test("right-to-left: the box, the list, the headings and the chips mirror; → walks into the chips", async ({ page }) => {
  const single = page.getByTestId("rtl-combo");
  await single.scrollIntoViewIfNeeded();
  const sBox = (await boxOf(page, "rtl-combo").boundingBox())!;
  const chevron = (await boxOf(page, "rtl-combo").locator(".combobox-toggle").boundingBox())!;
  const field = (await single.boundingBox())!;
  expect(chevron.x + chevron.width).toBeLessThanOrEqual(field.x + 1); // the chevron at the inline end: the left
  await single.click();
  await settle(page);
  const panel = (await list(page).boundingBox())!;
  expect(Math.abs(panel.x - sBox.x)).toBeLessThan(1);
  expect(Math.abs(panel.width - sBox.width)).toBeLessThan(1);
  // Option text and group headings start at the right edge.
  const label = await optionNames(page).first().evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const t = r.getBoundingClientRect(), o = el.closest(".combobox-option")!.getBoundingClientRect();
    return { left: t.left - o.left, right: o.right - t.right };
  });
  expect(label.right).toBeLessThan(label.left);
  const heading = await list(page).locator(".combobox-group-label").first().evaluate(textSpan);
  expect(heading.right).toBeLessThan(heading.left);
  await page.keyboard.press("Escape");

  const multi = page.getByTestId("rtl-multi");
  const xs = await chipsOf(page, "rtl-multi").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
  expect(xs[0]!).toBeGreaterThan(xs[1]!); // the first chip on the right
  expect((await multi.boundingBox())!.x).toBeLessThan(xs[1]!);
  await multi.click();
  await page.keyboard.press("ArrowRight");
  await expect(removesOf(page, "rtl-multi").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(removesOf(page, "rtl-multi").first()).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(multi).toBeFocused();
});

test("no axe violations with groups, chips and a multiselectable list @chromium", async ({ page }) => {
  await page.getByTestId("group-combo").scrollIntoViewIfNeeded();
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.getByTestId("group-combo").click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByTestId("multi").click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.getByTestId("rtl-multi").click();
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
});
