import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { Kbd } from "./index.js";

const caps = (el: HTMLElement) => [...el.querySelectorAll(":scope > kbd")].map((k) => k.textContent);

afterEach(() => vi.restoreAllMocks());

describe("Kbd", () => {
  it("is one <kbd> key cap from its children, with native props", () => {
    render(<Kbd data-testid="k" title="Escape" className="ml-2">Esc</Kbd>);
    const k = screen.getByTestId("k");
    expect(k.tagName).toBe("KBD");
    expect(k).toHaveClass("kbd", "ml-2");
    expect(k).toHaveAttribute("title", "Escape");
    expect(k).toHaveTextContent("Esc");
  });

  it("draws a combination as one cap per key inside an outer <kbd>; Mod reads Ctrl off Apple platforms", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("Win32");
    render(<Kbd data-testid="k" keys="Mod+Shift+N" />);
    const k = screen.getByTestId("k");
    expect(k.tagName).toBe("KBD");
    expect(k).toHaveClass("kbd-group");
    expect(caps(k)).toEqual(["Ctrl", "Shift", "N"]);
    expect(k.querySelectorAll(".kbd")).toHaveLength(3);
  });

  it("a + where a key is expected is the plus key (Mod++ is zoom in); a key named like an Object member is just text", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("Win32");
    const { rerender } = render(<Kbd data-testid="k" keys="Mod++" />);
    const k = screen.getByTestId("k");
    expect(caps(k)).toEqual(["Ctrl", "+"]);
    rerender(<Kbd data-testid="k" keys="Mod + Shift + +" />);
    expect(caps(k)).toEqual(["Ctrl", "Shift", "+"]);
    rerender(<Kbd data-testid="k" keys="+" />);
    expect(caps(k)).toEqual(["+"]);
    rerender(<Kbd data-testid="k" keys="Mod+Plus" />);
    expect(caps(k)).toEqual(["Ctrl", "Plus"]);
    rerender(<Kbd data-testid="k" keys="Mod+__proto__+constructor" />);
    expect(caps(k)).toEqual(["Ctrl", "__proto__", "constructor"]);
  });

  it("reads ⌘ and the Apple symbols on a Mac", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    render(<Kbd data-testid="k" keys="Mod + Alt + Enter" />);
    expect(caps(screen.getByTestId("k"))).toEqual(["⌘", "⌥", "↵"]);
  });

  it("renders the Ctrl form on the server, whatever the platform", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const html = renderToString(<Kbd keys="Mod+K" />);
    expect(html).toContain("Ctrl");
    expect(html).not.toContain("⌘");
  });

  it("hydrates the server's Ctrl form on a Mac without a mismatch, then reads ⌘", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const el = <Kbd keys="Mod+K" />;
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = renderToString(el);
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const recoverable: unknown[] = [];
    const root = await act(async () => hydrateRoot(container, el, { onRecoverableError: (e) => recoverable.push(e) }));
    expect(recoverable).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    expect(caps(container.querySelector("kbd")!)).toEqual(["⌘", "K"]);
    act(() => root.unmount());
    container.remove();
  });
});
