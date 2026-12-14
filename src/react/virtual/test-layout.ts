// For tests: jsdom has no layout. `installLayout` gives scrollers (elements with one of `scrollers` classes) a VIEW-px
// box (twice as wide), places each list (a `lists` class) where its scroller's scroll puts it, and stands in a
// ResizeObserver that reports item sizes only when a test calls `measure` (the scrollers' sizes when it calls `resize`).
// An element under `[hidden]` has no box, as under `display: none`: client sizes 0, a scroll position that reads 0 and
// takes no writes (the browser keeps it for when the box is back), and `checkVisibility()` false.
import { act } from "@testing-library/react";
import { vi } from "vitest";

let observers: FakeObserver[] = [];
class FakeObserver {
  targets = new Set<Element>();
  constructor(public cb: ResizeObserverCallback) {
    observers.push(this);
  }
  observe(el: Element) {
    this.targets.add(el);
  }
  unobserve(el: Element) {
    this.targets.delete(el);
  }
  disconnect() {
    this.targets.clear();
  }
}

/** Items (by data-index) take these sizes, as the browser would report after a layout. */
export function measure(sizes: Record<number, number>) {
  act(() => {
    for (const o of observers) {
      const entries = [...o.targets]
        .filter((t) => (t as HTMLElement).dataset.index !== undefined && Number((t as HTMLElement).dataset.index) in sizes)
        .map((t) => {
          const s = sizes[Number((t as HTMLElement).dataset.index)];
          return { target: t, borderBoxSize: [{ blockSize: s, inlineSize: s }] } as unknown as ResizeObserverEntry;
        });
      if (entries.length) o.cb(entries, o as unknown as ResizeObserver);
    }
  });
}

/** The scrollers' observers report: their box came or went, or changed size. */
export function resize() {
  act(() => {
    for (const o of observers) {
      const entries = [...o.targets]
        .filter((t) => (t as HTMLElement).dataset.index === undefined)
        .map((t) => ({ target: t }) as unknown as ResizeObserverEntry);
      if (entries.length) o.cb(entries, o as unknown as ResizeObserver);
    }
  });
}

const away = (el: Element) => !!el.closest("[hidden]");

/** Call in beforeEach; `uninstallLayout` in afterEach. */
export function installLayout({ view = 200, scrollers, lists }: { view?: number; scrollers: string[]; lists: string[] }) {
  observers = [];
  vi.stubGlobal("ResizeObserver", FakeObserver);
  const box = (axis: "h" | "w") =>
    function (this: HTMLElement) {
      return scrollers.some((c) => this.classList.contains(c)) && !away(this) ? (axis === "h" ? view : view * 2) : 0;
    };
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: box("h") });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: box("w") });
  const top = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")!;
  Object.defineProperty(HTMLElement.prototype, "scrollTop", {
    configurable: true,
    get(this: HTMLElement) {
      return away(this) ? 0 : top.get!.call(this);
    },
    set(this: HTMLElement, v: number) {
      if (!away(this)) top.set!.call(this, v);
    },
  });
  Object.defineProperty(Element.prototype, "checkVisibility", {
    configurable: true,
    value(this: Element) {
      return !away(this);
    },
  });
  const rect = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (lists.some((c) => this.classList.contains(c))) {
      const sc = this.closest<HTMLElement>(scrollers.map((c) => `.${c}`).join(", "))!;
      return { top: -sc.scrollTop - window.scrollY, left: -sc.scrollLeft, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} } as DOMRect;
    }
    return rect.call(this);
  });
}

export function uninstallLayout() {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
  delete (Element.prototype as { checkVisibility?: unknown }).checkVisibility;
}
