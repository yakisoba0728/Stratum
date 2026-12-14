import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { useDocumentLang } from "./platform.js";

afterEach(() => {
  document.documentElement.removeAttribute("lang");
  vi.restoreAllMocks();
});

function Lang({ id, active }: { id: string; active?: boolean }) {
  return <span data-testid={id}>{useDocumentLang(active) || "-"}</span>;
}
const text = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.textContent;
// The observer reports in a microtask: let it run inside act.
const setLang = (lang: string) => act(async () => void (document.documentElement.lang = lang));

describe("useDocumentLang", () => {
  it("re-renders when <html lang> changes, without anything else re-rendering it", async () => {
    document.documentElement.lang = "ko";
    render(<><Lang id="a" /><Lang id="b" /></>);
    expect(text("a")).toBe("ko");
    await setLang("en-GB");
    expect(text("a")).toBe("en-GB");
    expect(text("b")).toBe("en-GB");
    await act(async () => void document.documentElement.removeAttribute("lang"));
    expect(text("a")).toBe("-");
  });

  it("shares one observer among every subscriber and disconnects it when the last one leaves", async () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const one = render(<><Lang id="a" /><Lang id="b" /></>);
    const two = render(<Lang id="c" />);
    expect(observe).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledWith(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    one.unmount();
    expect(disconnect).not.toHaveBeenCalled();
    await setLang("de");
    expect(text("c")).toBe("de");
    two.unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
    // A new subscriber starts a new observer, which sees later changes.
    render(<Lang id="d" />);
    expect(observe).toHaveBeenCalledTimes(2);
    await setLang("fr");
    expect(text("d")).toBe("fr");
  });

  it("active: false reads \"\" and doesn't observe", async () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    document.documentElement.lang = "ko";
    render(<Lang id="a" active={false} />);
    expect(text("a")).toBe("-");
    expect(observe).not.toHaveBeenCalled();
  });
});
