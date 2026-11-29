import { useSyncExternalStore } from "react";

// Hash routing (#/button): a static host serves the one index.html for every page, with no rewrite rules.

const read = () => location.hash.replace(/^#\/?/, "").split(/[?#]/)[0] ?? "";
const subscribe = (fn: () => void) => {
  addEventListener("hashchange", fn);
  return () => removeEventListener("hashchange", fn);
};

/** The current page id ("" for home). */
export const useRoute = () => useSyncExternalStore(subscribe, read, () => "");

export const href = (id: string) => (id ? `#/${id}` : "#/");
export const navigate = (id: string) => {
  location.hash = href(id);
};

/* ---------- Theme: data-theme on <html>, remembered per browser ---------- */

export type Theme = "system" | "light" | "dark";
const KEY = "stratum-site-theme";
const themeListeners = new Set<() => void>();

const readTheme = (): Theme => {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
};

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Storage blocked (private mode): the choice lasts for this visit only.
  }
  themeListeners.forEach((l) => l());
}

export const useTheme = () =>
  useSyncExternalStore(
    (fn) => {
      themeListeners.add(fn);
      return () => void themeListeners.delete(fn);
    },
    readTheme,
    () => "system" as Theme,
  );
