// Hydration test: server HTML (rendered with no window or document, like a Next.js server) must hydrate in the
// browser with no recoverable error and no hydration warning, for every public export.
import { act, type ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cases } from "../../../tests/ssr-cases.js";
import { Calendar, RelativeTime } from "../index.js";
import { installPopoverShim } from "../popover/test-popover.js";

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  installPopoverShim();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function serverRender(el: ReactElement) {
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", undefined);
  try {
    expect(typeof document).toBe("undefined");
    return renderToString(el);
  } finally {
    vi.unstubAllGlobals();
  }
}

async function hydrate(el: ReactElement, html = serverRender(el)) {
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  const recoverable: string[] = [];
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const root = await act(async () => hydrateRoot(container, el, { onRecoverableError: (e) => recoverable.push(String(e)) }));
  const logged = error.mock.calls.map((args) => args.map(String).join(" "));
  error.mockRestore();
  await act(async () => root.unmount());
  container.remove();
  return [...recoverable, ...logged];
}

// The detector itself: a structural and an attribute-only mismatch must both be caught, every time (not deduped).
const Structural = () => (typeof document === "undefined" ? <b>서버</b> : <i>브라우저</i>);
const Attribute = () => <div data-env={typeof document} />;

describe("hydration", () => {
  it("catches a deliberate mismatch", async () => {
    for (let i = 0; i < 2; i++) {
      expect(await hydrate(<Structural />)).not.toEqual([]);
      expect(await hydrate(<Attribute />)).not.toEqual([]);
    }
  });

  for (const [name, elements] of Object.entries(cases)) {
    it(name, async () => {
      for (const el of elements) expect(await hydrate(el)).toEqual([]);
    });
  }

  // Server and browser disagree on the day (another time zone, or a page prerendered at build time).
  it("Calendar on a different day than the server", async () => {
    for (const el of [<Calendar aria-label="일정" />, <Calendar aria-label="일정" defaultValue="2026-11-23" />]) {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 10, 30, 23));
      const html = serverRender(el);
      vi.setSystemTime(new Date(2026, 11, 1, 1));
      expect(await hydrate(el, html)).toEqual([]);
      vi.useRealTimers();
    }
  });

  // RelativeTime: the browser's clock, time zone and <html lang> differ from the server's; text and title switch after.
  it("RelativeTime with a different clock and language than the server", async () => {
    const date = "2026-11-29T03:00:00Z";
    for (const el of [<RelativeTime date={date} />, <RelativeTime date={date} now="2026-11-29T03:05:00Z" />]) {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-29T03:05:00Z"));
      const html = serverRender(el);
      vi.setSystemTime(new Date("2026-12-01T09:00:00Z"));
      document.documentElement.lang = "en";
      try {
        expect(await hydrate(el, html)).toEqual([]);
      } finally {
        document.documentElement.lang = "";
        vi.useRealTimers();
      }
    }
  });
});
