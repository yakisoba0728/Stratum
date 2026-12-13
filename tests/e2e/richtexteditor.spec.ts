import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// RichTextEditor (playground/pages/richtexteditor.tsx): a post form (title + body: name, required, maxLength, reset), a
// comment box (compact toolbar, send in toolbarEnd, controlled), and a controlled editor beside a read-only view of the
// same HTML. Real keys and clicks: Markdown rules, shortcuts, the toolbar keeping the selection, the link popover, list
// Tab and Esc-then-Tab, a real clipboard paste cleaned, Korean IME composition, undo, and the form's submit and reset.

const go = async (page: Page) => {
  await page.goto("/#richtexteditor");
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const post = (page: Page) => page.getByTestId("post-editor").getByRole("textbox");
const comment = (page: Page) => page.getByTestId("comment-editor").getByRole("textbox");
const live = (page: Page) => page.getByTestId("controlled-editor").getByRole("textbox");

test("Markdown as you type, shortcuts, list Tab, and undo @cross", async ({ page }) => {
  await post(page).click();
  await page.keyboard.type("## 출시 노트");
  await page.keyboard.press("Enter");
  await page.keyboard.type("- 첫째");
  await page.keyboard.press("Enter");
  await page.keyboard.type("둘째");
  await page.keyboard.press("Tab");
  await expect(post(page)).toBeFocused(); // Tab in a list nests the item, focus stays
  await expect(post(page).locator("h2")).toHaveText("출시 노트");
  await expect(post(page).locator("ul > li > ul > li")).toHaveText("둘째");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(post(page).locator("ul > li > ul")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter"); // an empty item leaves the list
  await page.keyboard.type("보통 ");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("굵게");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type(" 그리고 **마크다운** 끝");
  await expect(post(page).locator("p").last()).toHaveText("보통 굵게 그리고 마크다운 끝");
  await expect(post(page).locator("p strong")).toHaveText(["굵게", "마크다운"]);
});

test("a toolbar toggle formats the selection and keeps focus in the editor @cross", async ({ page }) => {
  await post(page).click();
  await page.keyboard.type("hello world");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowLeft");
  const italic = page.getByTestId("post-editor").getByRole("button", { name: "기울임" });
  await italic.click();
  await expect(post(page)).toBeFocused();
  await expect(post(page).locator("em")).toHaveText("world");
  await expect(italic).toHaveAttribute("aria-pressed", "true");
  // The caret elsewhere: the toggle follows it.
  await page.keyboard.press("Home");
  await expect(italic).toHaveAttribute("aria-pressed", "false");
});

test("the link popover: ⌘/Ctrl+K, a bare host, back to the editor @cross", async ({ page }) => {
  await post(page).click();
  await page.keyboard.type("문서 보기");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "링크" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "주소" })).toBeFocused();
  await page.keyboard.type("javascript:alert(1)");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText(/http·https·mailto·tel/)).toBeVisible();
  await dialog.getByRole("textbox", { name: "주소" }).fill("example.com/docs");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(post(page)).toBeFocused();
  await expect(post(page).locator("a")).toHaveAttribute("href", "https://example.com/docs");
  await expect(post(page).locator("a")).toHaveText("문서 보기");
  // Escape closes without a change, focus back in the text.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(post(page)).toBeFocused();
});

test("a real paste is cleaned: no script, handler, iframe or javascript: link @chromium", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await post(page).click();
  await page.evaluate(async () => {
    const dirty = '<p style="font-weight:700" onclick="window.pwned=1">굵은 글</p><script>window.pwned=1</script><a href="javascript:window.pwned=1">링크</a><img src=x onerror="window.pwned=1"><iframe src="about:blank"></iframe><h1>제목</h1>';
    await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([dirty], { type: "text/html" }), "text/plain": new Blob(["굵은 글 링크 제목"], { type: "text/plain" }) })]);
  });
  await page.keyboard.press("ControlOrMeta+v");
  await expect(post(page).locator("h2")).toHaveText("제목");
  await expect(post(page).locator("strong")).toHaveText("굵은 글");
  expect(await post(page).locator("script, img, iframe, [onclick], [style], a").count()).toBe(0);
  expect(await page.evaluate(() => (window as { pwned?: number }).pwned)).toBeUndefined();
});

test("Korean composed inside a bold mark stays one word, and nothing breaks the composition @chromium", async ({ page }) => {
  await post(page).click();
  await page.keyboard.press("ControlOrMeta+b");
  const cdp = await page.context().newCDPSession(page);
  for (const step of ["ㅎ", "하", "한"]) await cdp.send("Input.imeSetComposition", { text: step, selectionStart: step.length, selectionEnd: step.length });
  await cdp.send("Input.insertText", { text: "한" });
  for (const step of ["ㄱ", "그", "글"]) await cdp.send("Input.imeSetComposition", { text: step, selectionStart: step.length, selectionEnd: step.length });
  await cdp.send("Input.insertText", { text: "글" });
  await expect(post(page).locator("strong")).toHaveText("한글");
  // A Markdown start typed while composing ("- " as composition text) is not a rule.
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.press("Enter");
  await cdp.send("Input.imeSetComposition", { text: "- ", selectionStart: 2, selectionEnd: 2 });
  await expect(post(page).locator("ul")).toHaveCount(0);
  await cdp.send("Input.insertText", { text: "- " });
  await expect(post(page).locator("p").last()).toHaveText(/^-\s/);
});

test("the form: submits the HTML, required blocks an empty body, reset brings back the first value @cross", async ({ page }) => {
  await page.getByTestId("post-submit").click();
  await expect(page.getByText("내용을 입력하세요.")).toBeVisible();
  await expect(post(page)).toBeFocused();
  await page.keyboard.type("첫 글");
  await page.getByTestId("post-submit").click();
  await expect(page.getByTestId("post-output")).toContainText("<p>첫 글</p>");
  await page.getByTestId("post-reset").click();
  await expect(post(page)).toHaveAttribute("data-empty", "");
  await expect(page.getByTestId("post-output")).toHaveCount(0);
});

test("comments: a compact toolbar, send in toolbarEnd, the stored HTML shown cleaned @cross", async ({ page, browserName }) => {
  const send = page.getByTestId("comment-send");
  await expect(send).toBeDisabled();
  await comment(page).click();
  await page.keyboard.type("확인했습니다 `v2.1`");
  await expect(send).toBeEnabled();
  await send.click();
  await expect(page.getByTestId("comments").locator("li").last()).toContainText("확인했습니다 v2.1");
  await expect(page.getByTestId("comments").locator("li").last().locator("code")).toHaveText("v2.1");
  await expect(comment(page)).toHaveAttribute("data-empty", "");
  await expect(comment(page)).toBeFocused();
  // Esc, then Tab: out of the editor (a list would otherwise keep Tab).
  await page.keyboard.type("- 항목");
  await page.keyboard.press("Escape");
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab"); // WebKit tabs to buttons only with Option
  await expect(comment(page)).not.toBeFocused();
});

test("controlled: a template from outside, a read-only view that follows; the toolbar is one tab stop @cross", async ({ page, browserName }) => {
  await page.getByTestId("template").click();
  await expect(live(page).locator("h2")).toHaveText("회의록");
  const view = page.getByTestId("readonly").getByRole("textbox");
  await expect(view).toHaveAttribute("contenteditable", "false");
  await expect(view).toHaveAttribute("aria-readonly", "true");
  await expect(view.locator("pre code")).toHaveText("npm run release -- --tag next");
  await expect(page.getByTestId("readonly").getByRole("toolbar")).toHaveCount(0);
  await live(page).locator("h2").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" (초안)");
  await expect(view.locator("h2")).toHaveText("회의록 (초안)");
  await expect(page.getByTestId("live-html")).toContainText("<h2>회의록 (초안)</h2>");
  // Shift+Tab from the text reaches the toolbar's one stop; arrows walk its tools.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
  const bar = page.getByTestId("controlled-editor").getByRole("toolbar", { name: "서식" });
  await expect(bar.locator(":focus")).toHaveCount(1);
  const first = await bar.locator(":focus").getAttribute("aria-label");
  await page.keyboard.press("ArrowRight");
  expect(await bar.locator(":focus").getAttribute("aria-label")).not.toBe(first);
  await page.getByTestId("clear").click();
  await expect(live(page)).toHaveAttribute("data-empty", "");
  await expect(view).toHaveAttribute("data-empty", "");
});

test("a long text stretches to maxHeight and then scrolls; the toolbar stays @cross", async ({ page }) => {
  await post(page).click();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.type(`줄 ${i}`);
    await page.keyboard.press("Enter");
  }
  const size = await post(page).evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight, top: el.scrollTop }));
  expect(size.client).toBeLessThanOrEqual(420);
  expect(size.scroll).toBeGreaterThan(size.client);
  expect(size.top).toBeGreaterThan(0); // the caret's line is in view
  await expect(page.getByTestId("post-editor").getByRole("toolbar")).toBeInViewport();
  await expect(page.getByTestId("post-editor").locator(".rte-count")).toContainText("/ 2000자");
});

test("no axe violations, with a document and the link popover open @chromium", async ({ page }) => {
  await page.getByTestId("template").click();
  await live(page).locator("a").click();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "링크" })).toBeVisible();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
