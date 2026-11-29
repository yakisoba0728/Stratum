import { lazy, StrictMode, Suspense, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

// Every file in ./pages is a page: `export const title = "…"` and a default component. No shared registry to edit.
// Only the open page's code loads: the list reads each title from the file's source text, not by running the page.
const sources = import.meta.glob<string>("./pages/*.tsx", { query: "?raw", import: "default", eager: true });
const loaders = import.meta.glob<{ default: ComponentType }>("./pages/*.tsx");
const pages = Object.entries(sources)
  .map(([path, src]) => ({ id: path.slice(8, -4), title: /export const title = "([^"]+)"/.exec(src)?.[1] ?? path.slice(8, -4), Component: lazy(loaders[path]!) }))
  .sort((a, b) => a.title.localeCompare(b.title, "ko"));

/** Marks <html data-page> once the page has rendered: tests (tests/e2e/fixtures.ts) wait for it after each navigation. */
function Ready({ id, children }: { id: string; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.page = id;
    return () => void delete document.documentElement.dataset.page;
  }, [id]);
  return children;
}

const current = () => location.hash.slice(1) || pages[0]?.id;

// Writing direction for the RTL demo: `?dir=rtl` (tests use it), or the control in the list. Set on <html> before the
// first render, so components read it from the start.
const startDir = new URLSearchParams(location.search).get("dir") === "rtl" ? "rtl" : "";
if (startDir) document.documentElement.dir = startDir;

function App() {
  const [id, setId] = useState(current);
  const [theme, setTheme] = useState<"" | "light" | "dark">("");
  const [dir, setDir] = useState<"" | "rtl">(startDir);
  useEffect(() => {
    const on = () => setId(current());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }, [theme]);
  useEffect(() => {
    if (dir) document.documentElement.dir = dir;
    else document.documentElement.removeAttribute("dir");
    // Kept in the URL, so a reload stays in the same direction.
    const url = new URL(location.href);
    if (dir) url.searchParams.set("dir", dir);
    else url.searchParams.delete("dir");
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }, [dir]);
  const page = pages.find((p) => p.id === id) ?? pages[0];
  return (
    <div className="pg-shell">
      <nav aria-label="컴포넌트" className="pg-nav">
        <p className="px-2 pb-2 font-mono text-xs tracking-wider text-text-hint">STRATUM</p>
        {pages.map((p) => (
          <a key={p.id} href={`#${p.id}`} aria-current={p.id === page?.id ? "page" : undefined} className="pg-nav-link">
            {p.title}
          </a>
        ))}
        <label className="mt-4 flex items-center gap-2 px-2 text-sm text-text-hint">
          테마
          <select className="field-control control-sm" data-testid="pg-theme" value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)}>
            <option value="">시스템</option>
            <option value="light">라이트</option>
            <option value="dark">다크</option>
          </select>
        </label>
        <label className="mt-2 flex items-center gap-2 px-2 text-sm text-text-hint">
          방향
          <select className="field-control control-sm" value={dir} onChange={(e) => setDir(e.target.value as typeof dir)} data-testid="pg-dir">
            <option value="">LTR</option>
            <option value="rtl">RTL</option>
          </select>
        </label>
      </nav>
      <main className="min-w-0 p-8 max-md:p-4" data-page={page?.id}>
        {page ? <Suspense fallback={null}><Ready key={page.id} id={page.id}><page.Component /></Ready></Suspense> : <p>페이지가 없습니다.</p>}
      </main>
    </div>
  );
}

// Dev hook for /decide.html's side-by-side previews: ?style=<css> adds unlayered CSS before the first render.
const extra = new URLSearchParams(location.search).get("style");
if (extra) document.head.append(Object.assign(document.createElement("style"), { textContent: extra }));

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
