import { useEffect, useState } from "react";
import { reducedMotion } from "@yakihyuk0728/stratum-ui";
import { tr } from "./i18n";

// "이 페이지": the page's h2 (sections) and h3 (examples, props tables) beside the column on wide screens, the one
// being read marked. Read from the DOM, since pages load lazily and build their headings themselves.

interface Heading { id: string; text: string; level: 2 | 3 }

const SELECTOR = ".site-section > header > h2, .site-section article > header > h3, .site-section .site-props-title";

export function PageToc({ route }: { route: string }) {
  const [items, setItems] = useState<Heading[]>([]);
  const [active, setActive] = useState<string | null>(null);

  // Collect the headings whenever the page's content changes (the lazy page arriving, a section toggling).
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".site-content");
    if (!root) return;
    const read = () => {
      const next = [...root.querySelectorAll<HTMLElement>(SELECTOR)]
        .filter((h) => h.id)
        .map((h) => ({ id: h.id, text: h.textContent ?? "", level: (h.tagName === "H2" ? 2 : 3) as 2 | 3 }));
      setItems((prev) => (prev.length === next.length && prev.every((p, i) => p.id === next[i]!.id && p.text === next[i]!.text) ? prev : next));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [route]);

  // The current one: the last heading whose top has passed a line a little below the top of the scrolling area.
  useEffect(() => {
    const main = document.querySelector<HTMLElement>(".shell-main");
    if (!main || !items.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = main.getBoundingClientRect().top + 96;
      let current = items[0]!.id;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= line) current = it.id;
      }
      // At the very bottom the last heading may never reach the line: it is the one being read.
      if (main.scrollTop + main.clientHeight >= main.scrollHeight - 2) current = items[items.length - 1]!.id;
      setActive(current);
    };
    const onScroll = () => void (frame ||= requestAnimationFrame(update));
    update();
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      main.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [items]);

  if (items.length < 2) return <aside className="site-toc" aria-hidden />;
  return (
    <nav className="site-toc" aria-label={tr("이 페이지", "On this page")}>
      <p className="site-toc-title">{tr("이 페이지", "On this page")}</p>
      <ul>
        {items.map((it) => (
          <li key={it.id} data-level={it.level}>
            <a
              href={`#${it.id}`}
              aria-current={it.id === active ? "location" : undefined}
              onClick={(e) => {
                // The router owns the hash: scroll the heading into view instead of following the link.
                e.preventDefault();
                document.getElementById(it.id)?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
              }}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
