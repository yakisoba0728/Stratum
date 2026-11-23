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
  });

  for (const [name, elements] of Object.entries(cases)) {
    it(name, () => {
      for (const el of elements) expect(typeof renderToString(el)).toBe("string");
    });
  }
});
