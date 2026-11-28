// @vitest-environment node
// Server-render smoke test: every public component must render with react-dom/server, without window or document.
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as S from "../index.js";
import { cases } from "../../../tests/ssr-cases.js";

const { Toaster, toast } = S;

describe("SSR (react-dom/server)", () => {
  it("covers every exported component and hook", () => {
    expect(typeof window).toBe("undefined");
    const exported = Object.keys(S).filter((k) => /^[A-Z]|^use[A-Z]/.test(k));
    expect(exported.filter((k) => !(k in cases))).toEqual([]);
  });

  it("toast() works without a DOM, and Toaster renders afterwards", () => {
    expect(() => toast("파일을 올렸습니다")).not.toThrow();
    expect(() => renderToString(<Toaster />)).not.toThrow();
  });

  it("open overlays render their content on the server", () => {
    expect(renderToString(cases.Dialog[1])).toContain("알림 끄기");
    expect(renderToString(cases.Menu[1])).toContain("복제");
    expect(renderToString(cases.ContextMenu[1])).toContain("열기");
  });

  it("open disclosures render open on the server", () => {
    for (const [el, text] of [[cases.Disclosure[1], "펼친 내용"], [cases.Disclosure[2], "제어된 내용"], [cases.AccordionItem[1], "펼친 배송 안내"]] as const) {
      const html = renderToString(el!);
      expect(html).toContain('aria-expanded="true"');
      expect(html).toContain('data-state="open"');
      expect(html).toContain(text);
    }
    expect(renderToString(cases.Disclosure[0])).toContain('aria-expanded="false"');
  });

  // The lowercase exports are plain modules (no "use client"): a server component may call them.
  it("server-safe helpers run without a DOM", async () => {
    const { reducedMotion, duration, easing, formatBytes, pageItems, parseISODate, toISODate, acceptsFile } = S;
    expect(reducedMotion()).toBe(true);
    expect(duration("--dur-slow")).toBe(0);
    expect(easing("--ease-out")).toBe("ease");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(pageItems(5, 20)).toEqual([1, "start-ellipsis", 4, 5, 6, "end-ellipsis", 20]);
    expect(parseISODate("2026-02-30")).toBeNull();
    expect(parseISODate(" 2026-11-29 ")).toBe("2026-11-29");
    expect(toISODate(new Date(2026, 10, 29))).toBe("2026-11-29");
    expect(acceptsFile(new File(["x"], "보고서.PDF", { type: "application/pdf" }), ".pdf, image/*")).toBe(true);
    expect(acceptsFile(new File(["x"], "노트.txt", { type: "text/plain" }), ".pdf, image/*")).toBe(false);
    const done = Promise.resolve(3);
    expect(() => toast.promise(done, { loading: "올리는 중…", success: (n) => `파일 ${n}개를 올렸습니다.`, error: "실패" })).not.toThrow();
    await done;
  });

  for (const [name, elements] of Object.entries(cases)) {
    it(name, () => {
      for (const el of elements) expect(typeof renderToString(el)).toBe("string");
    });
  }
});
