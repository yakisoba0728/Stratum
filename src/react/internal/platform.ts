import { useSyncExternalStore } from "react";

const never = () => () => {};
const mac = () => /Mac|iP/.test(navigator.platform);

/**
 * Whether shortcut hints should read ⌘ (Apple platforms) or Ctrl. The server and the hydrating render say Ctrl, the
 * client corrects it right after, so server HTML never mismatches.
 */
export const useIsMac = () => useSyncExternalStore(never, mac, () => false);
