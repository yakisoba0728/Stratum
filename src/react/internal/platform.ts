import { useSyncExternalStore } from "react";

const never = () => () => {};
const mac = () => /Mac|iP/.test(navigator.platform);

/**
 * Whether shortcut hints should read ⌘ (Apple platforms) or Ctrl. The server and the hydrating render say Ctrl, the
 * client corrects it right after, so server HTML never mismatches.
 */
export const useIsMac = () => useSyncExternalStore(never, mac, () => false);

/** False on the server and in the hydrating render, true after (and from the start in a client-only render). */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false);

// Every subscriber to <html lang> shares one MutationObserver, made for the first and disconnected when the last leaves.
const langListeners = new Set<() => void>();
let langObserver: MutationObserver | undefined;
function subscribeLang(onChange: () => void) {
  langListeners.add(onChange);
  if (!langObserver && typeof MutationObserver !== "undefined") {
    langObserver = new MutationObserver(() => [...langListeners].forEach((listener) => listener()));
    langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  return () => {
    langListeners.delete(onChange);
    if (langListeners.size) return;
    langObserver?.disconnect();
    langObserver = undefined;
  };
}
const documentLang = () => document.documentElement.lang;
const noLang = () => "";

/**
 * `<html lang>`, re-rendering when it changes: "" on the server and in the hydrating render, so the server HTML never
 * mismatches. `active: false` reads "" and doesn't subscribe (for a caller whose answer doesn't depend on it right now).
 */
export const useDocumentLang = (active = true) =>
  useSyncExternalStore(active ? subscribeLang : never, active ? documentLang : noLang, noLang);
