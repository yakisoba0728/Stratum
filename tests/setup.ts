import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => cleanup());

// jsdom has no matchMedia; motion helpers and components query it. (No window at all in `@vitest-environment node` files.)
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) => ({ matches: false, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as MediaQueryList;
}

// Test files share one jsdom per worker (`isolate: false` in vitest.config.ts), so whatever a file changes must not
// reach the next one. This file runs again before every test file: it notes the document as the file finds it, and
// after the file puts it back, then drops the modules so the next file starts with fresh module-level state (the
// shared tooltip bubble, the toast store, warn-once sets...), as it would in a process of its own. Dependencies outside
// src (React, Testing Library) are loaded by Node itself and stay shared; that is where the time goes otherwise.
if (typeof window !== "undefined") {
  type Snapshot = Map<PropertyKey, PropertyDescriptor>;
  const snapshot = (o: object, keys: (o: object) => PropertyKey[]): Snapshot => new Map(keys(o).map((k) => [k, Object.getOwnPropertyDescriptor(o, k)!]));
  // Prototypes and objects tests patch or shim (showModal, animate, the popover API, scroll sizes, navigator.clipboard
  // and platform, execCommand). React's marks (`_reactListening…` on a node it listens on, `__reactContainer…`) stay:
  // React is shared, and its listeners can't be taken off, so without the mark it would listen a second time. On the
  // document, symbol keys stay for the same reason (user-event marks its listeners with one).
  const own = (o: object) => Reflect.ownKeys(o).filter((k) => typeof k !== "string" || !/^_+react/.test(k));
  const named = (o: object) => Object.getOwnPropertyNames(o).filter((k) => !/^_+react/.test(k));
  const objects: [object, (o: object) => PropertyKey[]][] = [
    [Node.prototype, own], [Element.prototype, own], [HTMLElement.prototype, own], [HTMLDialogElement.prototype, own],
    [Document.prototype, own], [Navigator.prototype, own], [navigator, own], [document.documentElement, own], [document.body, own],
    [document, named],
  ];
  const props = objects.map(([o, keys]) => [o, keys, snapshot(o, keys)] as const);
  const attrs = [document.documentElement, document.body].map((el) => [el, [...el.attributes].map((a) => [a.name, a.value] as const)] as const);
  const head = [...document.head.childNodes];
  const matchMedia = window.matchMedia;

  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    document.body.replaceChildren();
    for (const n of [...document.head.childNodes]) if (!head.includes(n)) n.remove();
    for (const [el, was] of attrs) {
      for (const a of [...el.attributes]) if (!was.some(([name]) => name === a.name)) el.removeAttribute(a.name);
      for (const [name, value] of was) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    }
    for (const [o, keys, was] of props) {
      for (const k of keys(o)) if (!was.has(k)) Reflect.deleteProperty(o, k);
      for (const [k, d] of was) {
        const now = Object.getOwnPropertyDescriptor(o, k);
        if (now && now.value === d.value && now.get === d.get && now.set === d.set) continue;
        try { Object.defineProperty(o, k, d); } catch { /* not configurable, so no test changed it either */ }
      }
    }
    window.matchMedia = matchMedia;
    vi.resetModules();
  });
}
