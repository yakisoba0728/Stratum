import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState, type CSSProperties } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { registerModal } from "../internal/layers.js";
import { AppShell, Breadcrumb, Nav, PageHeader, PageTransition, type AppShellProps } from ".";

function Demo({ onSelect = () => {}, ...shell }: Partial<AppShellProps> & { onSelect?: (id: string) => void }) {
  const [page, setPage] = useState("web");
  const item = (id: string, label: string) => (
    <Nav.Item href={`/${id}`} label={label} current={page === id} onSelect={(e) => { e.preventDefault(); setPage(id); onSelect(id); }} />
  );
  return (
    <AppShell
      {...shell}
      sidebar={
        <Nav>
          <Nav.Brand href="/" mark="A">Acme</Nav.Brand>
          <Nav.Search />
          <Nav.List>
            <Nav.Section label="작업 공간">
              {item("home", "홈")}
              <Nav.Item label="프로젝트">
                {item("web", "웹사이트 개편")}
                {item("app", "모바일 앱")}
              </Nav.Item>
            </Nav.Section>
            <Nav.Section label="관리">
              {item("billing", "결제")}
              <Nav.Item label="SSO" disabled onSelect={() => onSelect("sso")} />
              <Nav.Item label="새로 고침" onSelect={() => onSelect("refresh")} />
            </Nav.Section>
          </Nav.List>
          <Nav.Footer><Nav.RailToggle /></Nav.Footer>
        </Nav>
      }
    >
      <PageHeader title={page} breadcrumb={<Breadcrumb><Breadcrumb.Item href="/">작업 공간</Breadcrumb.Item><Breadcrumb.Item current>{page}</Breadcrumb.Item></Breadcrumb>} />
      <PageTransition page={page}>본문</PageTransition>
    </AppShell>
  );
}

const link = (name: string) => screen.getByRole("link", { name });
const realMatchMedia = window.matchMedia;
afterEach(() => { window.matchMedia = realMatchMedia; });
const phone = () => {
  window.matchMedia = (q: string) => ({ matches: q.includes("max-width: 900px"), media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as MediaQueryList;
};

describe("Nav", () => {
  it("renders a navigation landmark with links, the current page, and a header", () => {
    render(<Demo />);
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(link("웹사이트 개편")).toHaveAttribute("aria-current", "page");
    expect(link("웹사이트 개편")).toHaveAttribute("href", "/web");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("web");
    expect(screen.getByRole("navigation", { name: "위치" })).toHaveTextContent("작업 공간");
  });

  it("selects items; a disabled one is aria-disabled and does nothing", async () => {
    const onSelect = vi.fn();
    render(<Demo onSelect={onSelect} />);
    await userEvent.click(link("결제"));
    expect(onSelect).toHaveBeenLastCalledWith("billing");
    expect(link("결제")).toHaveAttribute("aria-current", "page");
    expect(link("웹사이트 개편")).not.toHaveAttribute("aria-current");
    await userEvent.click(screen.getByRole("button", { name: "새로 고침" }));
    expect(onSelect).toHaveBeenLastCalledWith("refresh");
    expect(link("SSO")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(link("SSO"));
    expect(onSelect).not.toHaveBeenCalledWith("sso");
  });

  it("sections and groups fold", async () => {
    const { container } = render(<Demo />);
    const group = screen.getByRole("button", { name: "프로젝트" });
    expect(group).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(group.getAttribute("aria-controls")!)).toHaveAttribute("data-closed");
    const section = screen.getByRole("button", { name: "관리" });
    await userEvent.click(section);
    expect(section).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelectorAll(".nav-box[data-closed]")).toHaveLength(2);
  });

  it("keeps one tab stop in the list and moves with arrows, Home and End", async () => {
    render(<Demo />);
    const stops = () => document.querySelectorAll('.nav-list [tabindex="0"]');
    expect(stops()).toHaveLength(1);
    expect(stops()[0]).toBe(link("웹사이트 개편"));
    link("웹사이트 개편").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(link("모바일 앱")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("button", { name: "새로 고침" })).toHaveFocus(); // the disabled item is skipped
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("button", { name: "작업 공간" })).toHaveFocus();
    expect(stops()).toHaveLength(1);
  });

  it("search dims non-matches and Enter opens the first match", async () => {
    const onSelect = vi.fn();
    render(<Demo onSelect={onSelect} />);
    const box = screen.getByRole("searchbox", { name: "메뉴 검색" });
    await userEvent.type(box, "모바");
    expect(link("홈")).toHaveAttribute("data-dim");
    expect(link("모바일 앱")).not.toHaveAttribute("data-dim");
    expect(screen.getByRole("button", { name: "프로젝트" })).not.toHaveAttribute("data-dim");
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith("app");
    await userEvent.keyboard("{Escape}");
    expect(box).toHaveValue("");
  });

  it("the highlight follows the current item when entries are added or removed above it", async () => {
    // A laid-out list: each item 36px below the one before it.
    const H = 36;
    const rect = (top: number) => ({ top, bottom: top + H, left: 0, right: 200, width: 200, height: H, x: 0, y: top, toJSON() {} }) as DOMRect;
    const spies = [
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const list = this.closest(".nav-list");
        return rect(this.classList.contains("nav-item") && list ? [...list.querySelectorAll(".nav-item")].indexOf(this) * H : 0);
      }),
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this.classList.contains("nav-item") ? H : 0;
      }),
    ];
    try {
      const nav = (extra: boolean) => (
        <Nav>
          <Nav.List>
            {extra && <Nav.Item key="x" label="새 항목" onSelect={() => {}} />}
            <Nav.Item key="a" label="홈" onSelect={() => {}} />
            <Nav.Item key="b" label="결제" current onSelect={() => {}} />
          </Nav.List>
        </Nav>
      );
      const { container, rerender } = render(nav(false));
      const ind = container.querySelector<HTMLElement>(".nav-ind")!;
      expect(ind.style.getPropertyValue("--nav-t")).toBe(`${H}px`);
      await act(async () => rerender(nav(true)));
      expect(ind.style.getPropertyValue("--nav-t")).toBe(`${2 * H}px`);
      expect(ind.style.getPropertyValue("--nav-b")).toBe(`${3 * H}px`);
      await act(async () => rerender(nav(false)));
      expect(ind.style.getPropertyValue("--nav-t")).toBe(`${H}px`);
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });
});

describe("AppShell", () => {
  it("collapses to the rail with the toggle and ⌘\\; the rail group header opens its current entry", async () => {
    const onRailChange = vi.fn();
    const { container } = render(<Demo onRailChange={onRailChange} />);
    await userEvent.click(screen.getByRole("button", { name: "사이드바 접기" }));
    expect(onRailChange).toHaveBeenLastCalledWith(true);
    expect(container.querySelector(".shell")).toHaveAttribute("data-rail");
    expect(screen.getByRole("button", { name: "사이드바 펼치기" })).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(link("결제"));
    await userEvent.click(screen.getByRole("button", { name: "프로젝트" }));
    expect(link("웹사이트 개편")).toHaveAttribute("aria-current", "page");
    await userEvent.keyboard("{Control>}\\{/Control}");
    expect(onRailChange).toHaveBeenLastCalledWith(false);
    expect(container.querySelector(".shell")).not.toHaveAttribute("data-rail");
  });

  it("at ≤900px the sidebar is a drawer: the menu button opens it, Escape closes it and focus returns", async () => {
    window.matchMedia = (q: string) => ({ matches: q.includes("max-width: 900px"), media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as MediaQueryList;
    const { container } = render(<Demo />);
    const sidebar = container.querySelector(".shell-sidebar") as HTMLElement;
    const menu = screen.getByRole("button", { name: "메뉴 열기" });
    expect(sidebar).toHaveAttribute("inert");
    await userEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    expect(sidebar).not.toHaveAttribute("inert");
    expect(container.querySelector(".shell-main")).toHaveAttribute("inert");
    link("결제").focus();
    await userEvent.keyboard("{Escape}");
    expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(menu).toHaveFocus();
    // Picking an item closes it too.
    await userEvent.click(menu);
    await userEvent.click(link("홈"));
    expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("home");
    // The bar shows the page title (hidden from readers: the heading already says it).
    expect(container.querySelector(".shell-bar-title")).toHaveTextContent("home");
  });

  it("renders links through renderLink", () => {
    const renderLink = vi.fn((p) => <a {...p} data-router="" />);
    render(<Demo renderLink={renderLink} />);
    expect(link("홈")).toHaveAttribute("data-router");
    expect(screen.getByRole("link", { name: "작업 공간" })).toHaveAttribute("data-router");
  });
});

describe("refs, ids and handlers pass through", () => {
  it("every part takes a ref without losing its own behaviour", async () => {
    const refs = { shell: createRef<HTMLDivElement>(), list: createRef<HTMLDivElement>(), search: createRef<HTMLInputElement>(), brand: createRef<HTMLElement>(), crumb: createRef<HTMLElement>(), page: createRef<HTMLDivElement>() };
    const onListKey = vi.fn();
    const onSelect = vi.fn();
    render(
      <AppShell
        ref={refs.shell}
        sidebar={
          <Nav>
            <Nav.Brand ref={refs.brand} href="/">Acme</Nav.Brand>
            <Nav.Search ref={refs.search} />
            <Nav.List ref={refs.list} id="menu-list" onKeyDown={onListKey}>
              <Nav.Item href="/a" label="알림" onSelect={(e) => { e.preventDefault(); onSelect("a"); }} />
              <Nav.Item href="/b" label="결제" onSelect={(e) => { e.preventDefault(); onSelect("b"); }} />
            </Nav.List>
          </Nav>
        }
      >
        <PageHeader title="알림" breadcrumb={<Breadcrumb><Breadcrumb.Item ref={refs.crumb} href="/">홈</Breadcrumb.Item></Breadcrumb>} />
        <PageTransition ref={refs.page} page="a">본문</PageTransition>
      </AppShell>,
    );
    expect(refs.shell.current).toHaveClass("shell");
    expect(refs.list.current).toHaveClass("nav-list");
    expect(refs.list.current).toHaveAttribute("id", "menu-list");
    expect(refs.search.current).toBe(screen.getByRole("searchbox", { name: "메뉴 검색" }));
    expect(refs.brand.current).toBe(link("Acme"));
    expect(refs.crumb.current).toBe(link("홈"));
    expect(refs.page.current).toHaveClass("page-content");
    // The list still walks with the arrows (and the user's handler runs first); ⌘K / Ctrl+K still reaches the search.
    link("알림").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(link("결제")).toHaveFocus();
    expect(onListKey).toHaveBeenCalled();
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(refs.search.current).toHaveFocus();
    await userEvent.keyboard("결");
    expect(link("알림")).toHaveAttribute("data-dim");
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith("b");
  });

  it("PageTransition with a ref still plays its entrance when motion is on", () => {
    const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel() {} }) as unknown as Animation);
    const had = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
    Element.prototype.animate = animate;
    try {
      const ref = createRef<HTMLDivElement>();
      const { rerender } = render(<PageTransition ref={ref} page="a"><div data-stagger><p>하나</p></div></PageTransition>);
      rerender(<PageTransition ref={ref} page="b"><div data-stagger><p>하나</p></div></PageTransition>);
      expect(animate).toHaveBeenCalled();
      expect(ref.current).toHaveClass("page-content");
    } finally {
      if (had) Object.defineProperty(Element.prototype, "animate", had);
      else delete (Element.prototype as { animate?: unknown }).animate;
    }
  });
});

describe("AppShell drawer", () => {
  it("is a named modal dialog only in the drawer layout; defaultDrawerOpen starts it open", () => {
    const { container, unmount } = render(<Demo />);
    expect(container.querySelector(".shell-sidebar")).not.toHaveAttribute("role");
    unmount();
    phone();
    const closed = render(<Demo />);
    expect(closed.container.querySelector(".shell-sidebar")).not.toHaveAttribute("role");
    closed.unmount();
    render(<Demo defaultDrawerOpen drawerLabel="사이드 메뉴" />);
    expect(screen.getByRole("dialog", { name: "사이드 메뉴" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("button", { name: "메뉴 열기", hidden: true })).toHaveAttribute("aria-expanded", "true");
  });

  it("Escape leaves the drawer open while a dialog is over it", async () => {
    phone();
    render(<Demo defaultDrawerOpen />);
    const menu = screen.getByRole("button", { name: "메뉴 열기", hidden: true });
    const off = registerModal(document.createElement("dialog"));
    fireEvent.keyDown(link("홈"), { key: "Escape" });
    expect(menu).toHaveAttribute("aria-expanded", "true");
    off();
    fireEvent.keyDown(link("홈"), { key: "Escape" });
    expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  it("registers its key listener once, even with an inline onDrawerOpenChange", () => {
    phone();
    const add = vi.spyOn(document, "addEventListener");
    function Controlled() {
      const [open, setOpen] = useState(false);
      return <Demo drawerOpen={open} onDrawerOpenChange={(o) => setOpen(o)} />;
    }
    render(<Controlled />);
    const before = add.mock.calls.filter(([t]) => t === "keydown").length;
    act(() => screen.getByRole("button", { name: "메뉴 열기" }).click());
    fireEvent.keyDown(link("홈"), { key: "Escape" });
    act(() => screen.getByRole("button", { name: "메뉴 열기" }).click());
    expect(add.mock.calls.filter(([t]) => t === "keydown").length).toBe(before);
    add.mockRestore();
  });

  it("opening it focuses the current page, or the header that folds it away while its group or section is closed", () => {
    phone();
    const shell = (closed: "group" | "section") => (
      <AppShell
        sidebar={
          <Nav>
            <Nav.List>
              <Nav.Item label="홈" onSelect={() => {}} />
              <Nav.Section label="관리" defaultOpen={closed !== "section"}>
                <Nav.Item label="프로젝트" defaultOpen={closed !== "group"}>
                  <Nav.Item label="웹사이트 개편" current onSelect={() => {}} />
                </Nav.Item>
              </Nav.Section>
            </Nav.List>
          </Nav>
        }
      >
        <PageHeader title="웹사이트 개편" />
      </AppShell>
    );
    const { unmount } = render(shell("group"));
    act(() => screen.getByRole("button", { name: "메뉴 열기" }).click());
    // The current item sits in a visibility: hidden box, where focus() does nothing: its group header takes focus.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "프로젝트" }));
    unmount();
    render(shell("section"));
    act(() => screen.getByRole("button", { name: "메뉴 열기" }).click());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "관리" }));
  });
});

/** A mouse pointer event (jsdom's PointerEvent drops pointerId and buttons on some versions). */
function mouse(type: string, x: number, buttons: number) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 100, button: 0, buttons });
  Object.defineProperties(e, { pointerId: { value: 1 }, pointerType: { value: "mouse" } });
  return e;
}

describe("AppShell drawer swipe", () => {
  function Open() {
    return (
      <AppShell defaultDrawerOpen sidebar={<Nav><Nav.List><Nav.Item label="홈" onSelect={() => {}} /><Nav.Item label="결제" current onSelect={() => {}} /></Nav.List></Nav>}>
        <PageHeader title="결제" />
      </AppShell>
    );
  }

  it("follows a drag toward its edge and lets go when the button comes up", () => {
    phone();
    const { container } = render(<Open />);
    const shell = container.querySelector<HTMLElement>(".shell")!, side = container.querySelector<HTMLElement>(".shell-sidebar")!;
    const item = screen.getByRole("button", { name: "홈" });
    act(() => { item.dispatchEvent(mouse("pointerdown", 100, 1)); });
    act(() => { item.dispatchEvent(mouse("pointermove", 60, 1)); });
    expect(shell).toHaveAttribute("data-dragging");
    expect(side.style.translate).toMatch(/^-40px/);
    act(() => { item.dispatchEvent(mouse("pointerup", 60, 0)); });
    expect(shell).not.toHaveAttribute("data-dragging");
    expect(side.style.translate).toBe("");
  });

  it("a press released off the drawer ends there: a later hover doesn't drag it, nor leave it stuck after closing", () => {
    phone();
    const { container } = render(<Open />);
    const shell = container.querySelector<HTMLElement>(".shell")!, side = container.querySelector<HTMLElement>(".shell-sidebar")!;
    const scrim = container.querySelector<HTMLElement>(".shell-scrim")!;
    const item = screen.getByRole("button", { name: "홈" });
    // Press an item, change your mind: move off the drawer and release over the backdrop.
    act(() => { item.dispatchEvent(mouse("pointerdown", 100, 1)); });
    act(() => { scrim.dispatchEvent(mouse("pointerup", 400, 0)); });
    // Back over the drawer, no button held, a little left of where it was pressed.
    act(() => { item.dispatchEvent(mouse("pointermove", 60, 0)); });
    expect(shell).not.toHaveAttribute("data-dragging");
    expect(side.style.translate).toBe("");
    // A press whose release this never hears (the button comes up as a buttonless move) doesn't drag either.
    act(() => { item.dispatchEvent(mouse("pointerdown", 100, 1)); });
    act(() => { item.dispatchEvent(mouse("pointermove", 40, 0)); });
    act(() => { item.dispatchEvent(mouse("pointermove", 20, 0)); });
    expect(shell).not.toHaveAttribute("data-dragging");
    fireEvent.click(item);
    expect(shell).not.toHaveAttribute("data-open");
    expect(side.style.translate).toBe("");
  });
});

describe("Nav.Search", () => {
  it("controlled: the query comes from `value` and typing reports through onValueChange", async () => {
    const onValueChange = vi.fn();
    function Controlled() {
      const [q, setQ] = useState("모바");
      return (
        <Nav>
          <Nav.Search value={q} onValueChange={(v) => { onValueChange(v); setQ(v.replace("x", "")); }} />
          <Nav.List>
            <Nav.Item href="/h" label="홈" />
            <Nav.Item href="/m" label="모바일 앱" />
          </Nav.List>
        </Nav>
      );
    }
    render(<Controlled />);
    const box = screen.getByRole("searchbox");
    expect(box).toHaveValue("모바");
    expect(link("홈")).toHaveAttribute("data-dim");
    await userEvent.type(box, "x");
    expect(onValueChange).toHaveBeenLastCalledWith("모바x");
    expect(box).toHaveValue("모바");
    await userEvent.keyboard("{Escape}");
    expect(box).toHaveValue("");
    expect(link("홈")).not.toHaveAttribute("data-dim");
  });

  it("defaultValue starts the filter", () => {
    render(<Nav><Nav.Search defaultValue="홈" /><Nav.List><Nav.Item href="/h" label="홈" /><Nav.Item href="/b" label="결제" /></Nav.List></Nav>);
    expect(link("결제")).toHaveAttribute("data-dim");
  });

  it("⌘K / Ctrl+K focuses it (by the K key on a Hangul layout too) and says so in aria-keyshortcuts", () => {
    render(<Nav><Nav.Search /><Nav.List><Nav.Item href="/h" label="홈" /></Nav.List></Nav>);
    const box = screen.getByRole("searchbox");
    expect(box).toHaveAttribute("aria-keyshortcuts", "Meta+K Control+K");
    expect(fireEvent.keyDown(document.body, { key: "k", metaKey: true })).toBe(false);
    expect(box).toHaveFocus();
    box.blur();
    expect(fireEvent.keyDown(document.body, { key: "ㅏ", code: "KeyK", ctrlKey: true })).toBe(false);
    expect(box).toHaveFocus();
    box.blur();
    // With Shift or Alt it is another shortcut.
    expect(fireEvent.keyDown(document.body, { key: "K", ctrlKey: true, shiftKey: true })).toBe(true);
    expect(box).not.toHaveFocus();
  });

  it("⌘K leaves a modal dialog over the page alone: no drawer opens behind it, and the key stays the dialog's", () => {
    phone();
    render(
      <AppShell sidebar={<Nav><Nav.Search /><Nav.List><Nav.Item label="홈" onSelect={() => {}} /></Nav.List></Nav>}>
        <PageHeader title="홈" />
      </AppShell>,
    );
    const menu = screen.getByRole("button", { name: "메뉴 열기" });
    const dialog = document.body.appendChild(document.createElement("dialog"));
    const off = registerModal(dialog);
    try {
      expect(fireEvent.keyDown(dialog, { key: "k", code: "KeyK", metaKey: true })).toBe(true); // not prevented
      expect(menu).toHaveAttribute("aria-expanded", "false");
    } finally {
      off();
      dialog.remove();
    }
    // Closed again: the key works.
    expect(fireEvent.keyDown(document.body, { key: "k", code: "KeyK", metaKey: true })).toBe(false);
    expect(menu).toHaveAttribute("aria-expanded", "true");
  });

  it("shortcut={false}: no key, no hint, nothing in aria-keyshortcuts", () => {
    render(<Nav><Nav.Search shortcut={false} /><Nav.List><Nav.Item href="/h" label="홈" /></Nav.List></Nav>);
    const box = screen.getByRole("searchbox");
    expect(box).not.toHaveAttribute("aria-keyshortcuts");
    expect(document.querySelector(".nav-search kbd")).toBeNull();
    expect(fireEvent.keyDown(document.body, { key: "k", ctrlKey: true })).toBe(true); // not prevented
    expect(box).not.toHaveFocus();
  });

  it("leaves a ⌘K an earlier listener already handled (a CommandPalette) alone", () => {
    const palette = (e: KeyboardEvent) => { if (e.key === "k" && e.ctrlKey) e.preventDefault(); };
    document.addEventListener("keydown", palette);
    try {
      render(<Nav><Nav.Search /><Nav.List><Nav.Item href="/h" label="홈" /></Nav.List></Nav>);
      fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
      expect(screen.getByRole("searchbox")).not.toHaveFocus();
    } finally {
      document.removeEventListener("keydown", palette);
    }
  });

  it("a custom hint string keeps the key on", () => {
    render(<Nav><Nav.Search shortcut="/" /><Nav.List><Nav.Item href="/h" label="홈" /></Nav.List></Nav>);
    expect(document.querySelector(".nav-search kbd")).toHaveTextContent("/");
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });
});

describe("shortcut hints", () => {
  const platform = (p: string) => Object.defineProperty(navigator, "platform", { value: p, configurable: true });
  afterEach(() => platform(""));

  it("say Ctrl off Apple platforms, ⌘ on them", () => {
    platform("Win32");
    const { unmount } = render(<Demo />);
    expect(document.querySelector(".nav-search kbd")).toHaveTextContent("Ctrl K");
    unmount();
    platform("MacIntel");
    render(<Demo />);
    expect(document.querySelector(".nav-search kbd")).toHaveTextContent("⌘K");
  });

  it("hydrate without a mismatch: server HTML says Ctrl, a Mac client then shows ⌘", async () => {
    platform("Win32");
    const html = renderToString(<Demo />);
    platform("MacIntel");
    const el = document.createElement("div");
    el.innerHTML = html;
    document.body.append(el);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const recoverable = vi.fn();
    const root = await act(async () => hydrateRoot(el, <Demo />, { onRecoverableError: recoverable }));
    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(el.querySelector(".nav-search kbd")).toHaveTextContent("⌘K");
    act(() => root.unmount());
    el.remove();
    errors.mockRestore();
  });
});

describe("passthrough on the remaining parts", () => {
  it("Nav, Section, Item, Footer, RailToggle, PageHeader and Breadcrumb take a ref, an id and a handler", () => {
    const parts = ["nav", "section", "item", "footer", "toggle", "header", "crumbs"] as const;
    const refs = Object.fromEntries(parts.map((p) => [p, createRef<HTMLElement>()])) as Record<(typeof parts)[number], ReturnType<typeof createRef<HTMLElement>>>;
    const onClick = vi.fn();
    const props = (p: (typeof parts)[number]) => ({ ref: refs[p] as never, id: `x-${p}`, onClick: () => onClick(p) });
    render(
      <AppShell sidebar={
        <Nav {...props("nav")}>
          <Nav.List>
            <Nav.Section label="팀" {...props("section")}><Nav.Item label="일정" {...props("item")} /></Nav.Section>
          </Nav.List>
          <Nav.Footer {...props("footer")}><Nav.RailToggle {...props("toggle")} /></Nav.Footer>
        </Nav>
      }>
        <PageHeader title="일정" {...props("header")} breadcrumb={<Breadcrumb {...props("crumbs")}><Breadcrumb.Item current>일정</Breadcrumb.Item></Breadcrumb>} />
      </AppShell>,
    );
    for (const p of parts) {
      expect(refs[p].current).toHaveAttribute("id", `x-${p}`);
      onClick.mockClear();
      fireEvent.click(refs[p].current!);
      expect(onClick).toHaveBeenCalledWith(p);
    }
    // The toggle's own click still runs after the user's.
    expect(refs.toggle.current).toHaveAccessibleName("사이드바 펼치기");
  });
});

describe("AppShell keys, rail and page header", () => {
  const sidebar = (
    <Nav>
      <Nav.Search />
      <Nav.List>
        <Nav.Section label="작업 공간">
          <Nav.Item href="/home" label="홈" current />
          <Nav.Item href="/files" label="파일" />
        </Nav.Section>
      </Nav.List>
      <Nav.Footer><Nav.RailToggle /></Nav.Footer>
    </Nav>
  );
  const shell = (c: HTMLElement) => c.querySelector(".shell")!;

  it("⌘\\ / Ctrl+\\ leaves fields alone and can be turned off", () => {
    const { container, rerender } = render(<AppShell sidebar={sidebar}><textarea aria-label="메모" /></AppShell>);
    const memo = screen.getByRole("textbox", { name: "메모" });
    expect(fireEvent.keyDown(memo, { key: "\\", ctrlKey: true })).toBe(true); // not prevented
    expect(shell(container)).not.toHaveAttribute("data-rail");
    expect(fireEvent.keyDown(document.body, { key: "\\", ctrlKey: true })).toBe(false);
    expect(shell(container)).toHaveAttribute("data-rail");
    rerender(<AppShell sidebar={sidebar} shortcut={false}><textarea aria-label="메모" /></AppShell>);
    expect(fireEvent.keyDown(document.body, { key: "\\", metaKey: true })).toBe(true);
    expect(shell(container)).toHaveAttribute("data-rail");
  });

  it("the drawer layout doesn't take ⌘\\ (there is no rail to toggle)", () => {
    phone();
    render(<AppShell sidebar={sidebar} />);
    expect(fireEvent.keyDown(document.body, { key: "\\", metaKey: true })).toBe(true);
  });

  it("in the rail, tabbing into the search opens the sidebar, and section heads report no expanded state", () => {
    const { container } = render(<AppShell sidebar={sidebar} defaultRail />);
    const head = screen.getByRole("button", { name: "작업 공간" });
    expect(head).not.toHaveAttribute("aria-expanded");
    fireEvent.click(head);
    expect(container.querySelector(".nav-box")).not.toHaveAttribute("data-closed");
    act(() => screen.getByRole("searchbox", { name: "메뉴 검색" }).focus());
    expect(shell(container)).not.toHaveAttribute("data-rail");
    expect(head).toHaveAttribute("aria-expanded", "true");
  });

  it("a page re-render with an equal JSX title doesn't re-render the shell's parts; a new title reaches the bar", async () => {
    const renderLink = vi.fn((p) => <a {...p} />);
    function Page() {
      const [n, setN] = useState(0);
      const [name, setName] = useState("홈");
      return (
        <>
          <PageHeader title={<span>{name}</span>} />
          <button type="button" onClick={() => setN(n + 1)}>다시 그리기 {n}</button>
          <button type="button" onClick={() => setName("파일")}>이름 바꾸기</button>
        </>
      );
    }
    const { container } = render(<AppShell sidebar={sidebar} renderLink={renderLink}><Page /></AppShell>);
    const calls = renderLink.mock.calls.length;
    await userEvent.click(screen.getByRole("button", { name: /다시 그리기/ }));
    await userEvent.click(screen.getByRole("button", { name: /다시 그리기/ }));
    expect(renderLink.mock.calls.length).toBe(calls);
    await userEvent.click(screen.getByRole("button", { name: "이름 바꾸기" }));
    expect(container.querySelector(".shell-bar-title")).toHaveTextContent("파일");
  });

  it("embedded marks the frame for the CSS (fill the parent, keep the drawer inside); off by default", () => {
    const { container, rerender } = render(<AppShell sidebar={sidebar}><PageHeader title="홈" /></AppShell>);
    expect(container.querySelector(".shell")).not.toHaveAttribute("data-embedded");
    rerender(<AppShell sidebar={sidebar} embedded style={{ "--shell-height": "480px" } as CSSProperties}><PageHeader title="홈" /></AppShell>);
    const shell = container.querySelector<HTMLElement>(".shell")!;
    expect(shell).toHaveAttribute("data-embedded", "true");
    expect(shell.style.getPropertyValue("--shell-height")).toBe("480px");
  });

  it("PageHeader's title is an h1 unless `level` says otherwise, and still feeds the phone bar", () => {
    const { unmount } = render(<PageHeader title="결제" />);
    expect(screen.getByRole("heading", { level: 1, name: "결제" })).toHaveClass("page-title");
    unmount();
    const { container } = render(<AppShell sidebar={sidebar}><PageHeader title="알림 설정" level={2} description="새 댓글과 일정 변경을 받는 방법입니다." /></AppShell>);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "알림 설정" })).toHaveClass("page-title");
    expect(container.querySelector(".shell-bar-title")).toHaveTextContent("알림 설정");
  });

  it("focus under the sticky page header scrolls out from under it; focus in the header doesn't scroll", () => {
    const { container } = render(
      <AppShell sidebar={sidebar}>
        <PageHeader title="홈" style={{ position: "sticky" }} actions={<button type="button">공유</button>} />
        <button type="button">아래 버튼</button>
      </AppShell>,
    );
    const main = container.querySelector<HTMLElement>(".shell-main")!;
    const header = container.querySelector<HTMLElement>(".page-header")!;
    const below = screen.getByRole("button", { name: "아래 버튼" });
    // jsdom has no layout: the header covers 0–120, the button sits at 100–132.
    const box = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON() {} }) as DOMRect;
    header.getBoundingClientRect = () => box(0, 120);
    main.getBoundingClientRect = () => box(0, 600);
    below.getBoundingClientRect = () => box(100, 132);
    main.scrollTop = 300;
    act(() => screen.getByRole("button", { name: "공유" }).focus());
    expect(main.scrollTop).toBe(300);
    act(() => below.focus());
    expect(main.scrollTop).toBe(300 - (120 - 100 + 8));
  });

  it("renders without matchMedia (a test environment without the polyfill)", () => {
    const mm = window.matchMedia;
    // @ts-expect-error: removed on purpose
    delete window.matchMedia;
    try {
      render(<AppShell sidebar={sidebar}><PageHeader title="홈" /></AppShell>);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("홈");
    } finally {
      window.matchMedia = mm;
    }
  });
});
