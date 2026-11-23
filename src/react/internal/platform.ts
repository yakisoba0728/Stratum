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

/** `<html lang>`: "" on the server and in the hydrating render, so the server HTML never mismatches. */
export const useDocumentLang = () => useSyncExternalStore(never, () => document.documentElement.lang, () => "");
