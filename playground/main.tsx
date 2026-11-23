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
    <div className="grid min-h-dvh grid-cols-[200px_minmax(0,1fr)] max-[720px]:grid-cols-1">
      <nav aria-label="컴포넌트" className="sticky top-0 h-dvh overflow-auto border-r border-line bg-surface p-3 max-[720px]:static max-[720px]:h-auto max-[720px]:border-r-0 max-[720px]:border-b">
        <p className="px-2 pb-2 font-mono text-xs tracking-wider text-text-hint">STRATUM</p>
        {pages.map((p) => (
          <a key={p.id} href={`#${p.id}`} aria-current={p.id === page?.id ? "page" : undefined} className="block rounded-sm px-2 py-1.5 text-sm text-text-hint no-underline hover:bg-hover hover:text-text aria-[current=page]:bg-accent-soft aria-[current=page]:text-text">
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
      <main className="min-w-0 p-8 max-[720px]:p-4" data-page={page?.id}>
        {page ? <page.Component /> : <p>페이지가 없습니다.</p>}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
