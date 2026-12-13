import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useRef } from "react";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { TableOfContents, type TableOfContentsProps } from "./index.js";

/** Headings placed by hand: jsdom has no layout. `tops` are viewport tops, moved by the fake scroll position. */
let scroll = 0;
const tops: Record<string, number> = {};
const orig = Element.prototype.getBoundingClientRect;
beforeEach(() => {
  scroll = 0;
  delete document.documentElement.dataset.motion;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const top = this.id in tops ? tops[this.id]! - scroll : 0;
    return { top, bottom: top + 20, left: 0, right: 100, width: 100, height: 20, x: 0, y: top, toJSON() {} } as DOMRect;
  };
  (Element.prototype as unknown as { scrollTo: unknown }).scrollTo = vi.fn(function (this: HTMLElement, o: ScrollToOptions) {
    scroll = o.top ?? 0;
    this.dispatchEvent(new Event("scroll"));
  });
});
afterEach(() => {
  Element.prototype.getBoundingClientRect = orig;
  for (const k of Object.keys(tops)) delete tops[k];
});

function Article(props: Partial<TableOfContentsProps> & { headings?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <>
      <TableOfContents scrollContainer={box} root={() => box.current} {...props} />
      <div ref={box} data-testid="box">
        <h2 id="intro">소개</h2>
        <p>…</p>
        <h3 id="install">설치</h3>
        <h2 id="usage">사용법</h2>
        <h2>사용법</h2>
      </div>
    </>
  );
}

describe("TableOfContents", () => {
  it("collects the headings under the root, naming the nav and indenting deeper levels", async () => {
    render(<Article />);
    const nav = await screen.findByRole("navigation", { name: "목차" });
    const links = await screen.findAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["소개", "설치", "사용법", "사용법"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#intro", "#install", "#usage", "#사용법"]);
    expect(links[1]!.style.getPropertyValue("--toc-depth")).toBe("1");
    expect(links[0]!.style.getPropertyValue("--toc-depth")).toBe("0");
    // A heading without an id gets one from its text, kept unique.
    expect(screen.getAllByRole("heading", { name: "사용법" })[1]!.id).toBe("사용법");
    expect(nav).not.toHaveAttribute("hidden");
  });

  it("follows headings added later", async () => {
    render(<Article />);
    await screen.findAllByRole("link");
    const h = document.createElement("h2");
    h.textContent = "Get started";
    act(() => void screen.getByTestId("box").append(h));
    expect(await screen.findByRole("link", { name: "Get started" })).toHaveAttribute("href", "#get-started");
  });

  it("takes given items, and a title names the nav", () => {
    render(
      <TableOfContents
        title="이 페이지"
        items={[{ id: "a", label: "하나" }, { id: "b", label: "둘", level: 3 }]}
      />,
    );
    expect(screen.getByRole("navigation", { name: "이 페이지" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("marks the last heading that reached the top as the reader scrolls", async () => {
    Object.assign(tops, { intro: 0, install: 300, usage: 700, 사용법: 1200 });
    const onActiveChange = vi.fn();
    render(<Article onActiveChange={onActiveChange} />);
    const box = screen.getByTestId("box");
    await waitFor(() => expect(screen.getByRole("link", { name: "소개" })).toHaveAttribute("aria-current", "location"));
    scroll = 320;
    fireEvent.scroll(box);
    await waitFor(() => expect(screen.getByRole("link", { name: "설치" })).toHaveAttribute("aria-current", "location"));
    expect(screen.getByRole("link", { name: "소개" })).not.toHaveAttribute("aria-current");
    expect(onActiveChange).toHaveBeenLastCalledWith("install");
  });

  it("offset counts a heading as reached earlier (a sticky header's height)", async () => {
    Object.assign(tops, { intro: 10, install: 300, usage: 700, 사용법: 1200 });
    render(<Article offset={64} />);
    const box = screen.getByTestId("box");
    scroll = 250;
    fireEvent.scroll(box);
    await waitFor(() => expect(screen.getByRole("link", { name: "설치" })).toHaveAttribute("aria-current", "location"));
  });

  it("a click scrolls the container to the heading, focuses it and keeps that entry current", async () => {
    Object.assign(tops, { intro: 0, install: 300, usage: 700, 사용법: 1200 });
    const onActiveChange = vi.fn();
    // Other files share this document (isolate: false) and may have left a hash behind.
    const hash = location.hash;
    render(<Article offset={16} onActiveChange={onActiveChange} />);
    const link = (await screen.findAllByRole("link", { name: "사용법" }))[0]!;
    fireEvent.click(link);
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith({ top: 684, behavior: "smooth" });
    expect(link).toHaveAttribute("aria-current", "location");
    expect(onActiveChange).toHaveBeenLastCalledWith("usage");
    const heading = document.getElementById("usage")!;
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute("tabindex", "-1");
    // The hash router's hash is left alone by default.
    expect(location.hash).toBe(hash);
  });

  it("jumps with reduced motion and can write the hash", async () => {
    document.documentElement.dataset.motion = "reduce";
    Object.assign(tops, { intro: 0, install: 300, usage: 700, 사용법: 1200 });
    const url = location.href;
    render(<Article updateHash />);
    fireEvent.click(await screen.findByRole("link", { name: "설치" }));
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith({ top: 300, behavior: "auto" });
    expect(location.hash).toBe("#install");
    history.replaceState(null, "", url);
  });

  it("leaves a modified click (new tab) to the browser", async () => {
    render(<Article />);
    const link = await screen.findByRole("link", { name: "설치" });
    const e = fireEvent.click(link, { ctrlKey: true });
    expect(e).toBe(true);
    expect(Element.prototype.scrollTo).not.toHaveBeenCalled();
  });

  it("passes className, style and native props, and forwards ref", () => {
    const ref = { current: null as HTMLElement | null };
    render(<TableOfContents ref={ref} className="side" style={{ width: 200 }} data-x="1" items={[{ id: "a", label: "A" }]} />);
    const nav = screen.getByRole("navigation");
    expect(ref.current).toBe(nav);
    expect(nav).toHaveClass("toc", "side");
    expect(nav).toHaveAttribute("data-x", "1");
    expect(nav.style.width).toBe("200px");
  });

  it("speaks English under an English locale, and renders on the server", () => {
    render(
      <LocaleProvider locale="en">
        <TableOfContents items={[{ id: "a", label: "A" }]} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("navigation", { name: "On this page" })).toBeInTheDocument();
    expect(renderToString(<TableOfContents items={[{ id: "a", label: "A" }]} />)).toContain('href="#a"');
    expect(renderToString(<TableOfContents />)).toContain("hidden");
  });
});
