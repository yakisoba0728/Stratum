import { StrictMode, useEffect, useState, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

// Every file in ./pages is a page: `export const title = "…"` and a default component. No shared registry to edit.
type Page = { title: string; default: ComponentType };
const pages = Object.entries(import.meta.glob<Page>("./pages/*.tsx", { eager: true }))
  .map(([path, mod]) => ({ id: path.slice(8, -4), title: mod.title, Component: mod.default }))
  .sort((a, b) => a.title.localeCompare(b.title, "ko"));

const current = () => location.hash.slice(1) || pages[0]?.id;

function App() {
  const [id, setId] = useState(current);
  const [theme, setTheme] = useState<"" | "light" | "dark">("");
  useEffect(() => {
    const on = () => setId(current());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }, [theme]);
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
          <select className="field-control control-sm" value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)}>
            <option value="">시스템</option>
            <option value="light">라이트</option>
            <option value="dark">다크</option>
          </select>
        </label>
      </nav>
      <main className="min-w-0 p-8 max-md:p-4" data-page={page?.id}>
        {page ? <page.Component /> : <p>페이지가 없습니다.</p>}
      </main>
    </div>
  );
}

// Dev hook for /decide.html's side-by-side previews: ?style=<css> adds unlayered CSS before the first render.
const extra = new URLSearchParams(location.search).get("style");
if (extra) document.head.append(Object.assign(document.createElement("style"), { textContent: extra }));

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
