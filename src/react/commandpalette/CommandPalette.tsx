import { cloneElement, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { glide } from "../combobox/glide.js";
import { matchQuery } from "../combobox/match.js";
import { Dialog } from "../dialog/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import type { Messages } from "../locale/messages.js";
import { isRtl } from "../internal/direction.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { useIsMac } from "../internal/platform.js";
import { isKey } from "../internal/keys.js";
import type { Trigger } from "../popover/place.js";
import { commandPaletteMessages } from "./messages.js";

export interface CommandItem {
  /** Unique; also what the recent list stores. */
  id: string;
  label: string;
  /** Items with the same group are listed together under it, in the order the groups first appear. */
  group?: string;
  /** Other words that find it ("설정" for "환경설정"). */
  keywords?: string[];
  description?: string;
  /** Shown on the right, e.g. "Mod+Shift+N": Mod reads ⌘ on Apple platforms, Ctrl elsewhere. Display only. */
  shortcut?: string;
  /** Leading icon (an <svg>, 18px). */
  icon?: ReactNode;
  disabled?: boolean;
  /** Runs after the palette has closed and focus has gone back. */
  onSelect?: () => void;
  /**
   * The items of a page this one opens: choosing it lists them in place of the current list (its label becomes a
   * breadcrumb before the search) instead of running `onSelect`. Backspace in the empty search, or Escape, goes back.
   */
  children?: CommandItem[];
}

/** Scores an item against the search: 0 or false hides it, a higher score lists it earlier (ties keep their order). */
export type CommandFilter = (item: CommandItem, search: string) => number | boolean;

export interface CommandSearchContext {
  /** The page being searched (the item that opened it), undefined at the top. */
  page: CommandItem | undefined;
  /** Aborted once a newer search (or a close) replaces this one. */
  signal: AbortSignal;
}

export interface CommandPaletteProps extends Omit<ComponentProps<"dialog">, "open" | "onSelect" | "children"> {
  items: CommandItem[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** ⌘K / Ctrl+K anywhere toggles the palette. On by default (one palette per page). A ⌘K another listener already
   * handled (`defaultPrevented`) is left alone. */
  shortcut?: boolean;
  /** The button that opens it, as for Dialog: an element (it receives the trigger props and ref; its own onClick runs
   * first and can preventDefault) or a render function that spreads them on its own element. It gets
   * `aria-haspopup="dialog"`, `aria-expanded` and, while `shortcut` is on, `aria-keyshortcuts`; focus returns to it on
   * close. Without `open`, the palette keeps its own state. */
  trigger?: Trigger;
  /** Ids of recently run items, newest first; shown above the rest while the search is empty. */
  recent?: string[];
  defaultRecent?: string[];
  onRecentChange?: (ids: string[]) => void;
  recentLimit?: number;
  recentLabel?: string;
  /** The dialog's and the search box's accessible name. */
  label?: string;
  placeholder?: string;
  emptyLabel?: ReactNode;
  /** The polite announcement of the result count. */
  statusLabel?: (count: number) => string;
  /** The key hints under the list; null hides them. */
  hints?: ReactNode;
  /** Controlled search text. Every open starts from an empty search (`onSearchChange("")` when it wasn't). */
  search?: string;
  onSearchChange?: (search: string) => void;
  /**
   * How items answer the search (only called while there is one): a score per item, see CommandFilter. Default: the
   * label or a keyword contains it, ignoring case, with lone Hangul consonants. false: no filtering, the items are
   * listed as given (a server already searched them; pass them as `items` with `loading` while it works).
   */
  filter?: CommandFilter | false;
  /** Shows a loading row under the list and says `loadingLabel` (the list is aria-busy). */
  loading?: boolean;
  loadingLabel?: string;
  /**
   * Async results: called with the trimmed search (empty too) and the current page whenever either changes, after
   * `searchDelay` while typing. What it returns is listed after the matching items, as given; while it works the
   * loading row shows and the previous results stay. A newer search aborts the older one (`signal`), whose answer is
   * then ignored, as is a failure.
   */
  onSearch?: (search: string, context: CommandSearchContext) => Promise<CommandItem[]> | CommandItem[];
  /** How long typing must pause before `onSearch` runs, in ms. */
  searchDelay?: number;
  /** The name of the back button inside a page. */
  backLabel?: string;
}

const MAC: Record<string, string> = { mod: "⌘", shift: "⇧", alt: "⌥", ctrl: "⌃", enter: "↵", backspace: "⌫" };
const OTHER: Record<string, string> = { mod: "Ctrl", ctrl: "Ctrl" };
const ARIA: Record<string, string> = { ctrl: "Control" };
const keysOf = (s: string) => s.split("+").map((k) => k.trim()).filter(Boolean);

const SEARCH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" /><path d="m21 21-4.3-4.3" /></svg>
);

const BACK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
);
const MORE = (
  <svg className="command-palette-more" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
);

// Inside a page, Escape goes back first.
const hintsFor = (m: Messages["commandPalette"], page: boolean) => (
  <>
    <span><kbd>↑</kbd><kbd>↓</kbd>{` ${m.hintMove}`}</span>
    <span><kbd>↵</kbd>{` ${m.hintRun}`}</span>
    {page ? <span><kbd>⌫</kbd>{` ${m.hintBack}`}</span> : <span><kbd>esc</kbd>{` ${m.hintClose}`}</span>}
  </>
);

const matches = (it: CommandItem, q: string) => matchQuery(it.label, q) || !!it.keywords?.some((k) => matchQuery(k, q));
/** An item anywhere in the tree of pages (what the recent list stores may live in one). */
function find(list: CommandItem[], id: string): CommandItem | undefined {
  for (const it of list) {
    if (it.id === id) return it;
    const inner = it.children && find(it.children, id);
    if (inner) return inner;
  }
}

interface Section { key: string; title?: string; items: CommandItem[] }

/**
 * A modal command menu on the native <dialog> (Dialog): a search box over a grouped list, opened with ⌘K / Ctrl+K.
 * Focus stays in the search (combobox + listbox, aria-activedescendant); ↑/↓ move a gliding highlight, Enter runs the
 * item and closes, Escape clears the search, then closes. Matching ignores case and takes lone Hangul consonants.
 * An item with `children` opens them as a page (Backspace in the empty search or Escape goes back); `filter` scores the
 * matches, `onSearch` adds async results, and `loading` shows a loading row.
 */
export function CommandPalette(props: CommandPaletteProps) {
  const m = useMessages(commandPaletteMessages);
  const {
    items, open: openProp, defaultOpen = false, onOpenChange, shortcut = true, trigger, recent: recentProp, defaultRecent = [], onRecentChange,
    recentLimit = 5, recentLabel = m.recent, label = m.label, placeholder = m.placeholder, emptyLabel = m.empty,
    statusLabel = m.status, hints, search, onSearchChange, filter, loading: loadingProp,
    loadingLabel = m.loading, onSearch, searchDelay = 200, backLabel = m.back, className, ...rest
  } = props;
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const [recent, setRecent] = useControllable(recentProp, defaultRecent, onRecentChange);
  const [innerQuery, setInnerQuery] = useState("");
  const query = search ?? innerQuery;
  const setQuery = (v: string) => {
    if (search === undefined) setInnerQuery(v);
    onSearchChange?.(v);
  };
  // The pages entered, outermost first.
  const [stack, setStack] = useState<CommandItem[]>([]);
  const page = stack.at(-1);
  const pageKey = stack.map((p) => p.id).join("\u0000");
  const [active, setActive] = useState<string | null>(null);
  // The pointer chose the highlighted item; otherwise it is the keyboard's (typing, arrows), and wears the accent wash,
  // though only once a key has been pressed in this open (on opening, a marked first item read as already chosen).
  const [byPointer, setByPointer] = useState(false);
  const [keyed, setKeyed] = useState(false);
  const pick = (id: string | null, pointer = false) => {
    setActive(id);
    setByPointer(pointer);
  };
  const nav = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const hl = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const mac = useIsMac();
  const uid = useId();
  const listId = `${uid}l`;
  const crumbsId = `${uid}c`;
  // One id per item id, and never the same for two ("a b" and "a_b"): anything but a letter, digit or "-" is spelled
  // out as _<hex>_, "_" included.
  const optionId = (id: string) => `${uid}-${id.replace(/[^A-Za-z0-9-]/g, (c) => `_${c.charCodeAt(0).toString(16)}_`)}`;

  // Async results for this page and search; those of an older search stay listed (with the loading row) until the new
  // ones arrive, but never another page's.
  const [found, setFound] = useState<{ page: string; items: CommandItem[] } | null>(null);

  // Every open starts from an empty search, at the top. A controlling parent is asked after the render (not during it).
  const [seen, setSeen] = useState(open);
  const cleared = useRef(false);
  if (seen !== open) {
    setSeen(open);
    if (open) {
      setInnerQuery("");
      setStack([]);
      pick(null);
      setKeyed(false);
      // The last session's async results too: the empty search's own answer may take a while.
      setFound(null);
      cleared.current = true;
    }
  }
  useLayoutEffect(() => {
    if (!cleared.current) return;
    cleared.current = false;
    if (query !== "") onSearchChange?.("");
  });

  const latest = useRef({ open, setOpen });
  latest.current = { open, setOpen };
  useEffect(() => {
    if (!shortcut) return;
    const key = (e: globalThis.KeyboardEvent) => {
      const k = isKey(e, "k"); // a Hangul layout reports "ㅏ"
      if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || !k) return;
      e.preventDefault();
      // A held shortcut toggles once, not on every auto-repeat.
      if (e.repeat) return;
      latest.current.setOpen(!latest.current.open);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shortcut]);

  const q = query.trim();

  const [searching, setSearching] = useState(false);
  const ask = useRef(onSearch);
  ask.current = onSearch;
  const asking = !!onSearch;
  useEffect(() => {
    if (!open || !ask.current) return setSearching(false);
    const ctrl = new AbortController();
    const at = stack.at(-1), key = pageKey;
    // Loading from when the search is sent (not while typing pauses); a quick answer lands in the same render.
    const t = setTimeout(async () => {
      setSearching(true);
      let next: CommandItem[] = [];
      try {
        next = (await ask.current?.(q, { page: at, signal: ctrl.signal })) ?? [];
      } catch {
        // A failed or aborted search lists nothing more.
      }
      if (ctrl.signal.aborted) return;
      setFound({ page: key, items: next });
      setSearching(false);
    }, q ? searchDelay : 0);
    return () => {
      ctrl.abort();
      clearTimeout(t);
    };
  }, [open, q, pageKey, asking, searchDelay]);
  const loading = !!loadingProp || searching;

  const source = page ? page.children ?? [] : items;
  let hits = source;
  if (filter !== false && q) {
    const score = (it: CommandItem) => Number(filter ? filter(it, q) : matches(it, q));
    hits = source.map((it, i) => ({ it, i, s: score(it) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.it);
  }
  const more = found && found.page === pageKey ? found.items.filter((it) => !hits.some((h) => h.id === it.id)) : [];
  if (more.length) hits = [...hits, ...more];
  const recentItems = q || page ? [] : recent.map((id) => find(items, id)).filter((it): it is CommandItem => !!it && !it.children);
  const sections: Section[] = recentItems.length ? [{ key: "\u0000recent", title: recentLabel, items: recentItems }] : [];
  for (const it of hits) {
    if (recentItems.includes(it)) continue;
    const key = it.group ?? "";
    const s = sections.find((x) => x.key === key) ?? sections[sections.push({ key, title: it.group, items: [] }) - 1];
    s.items.push(it);
  }
  const flat = sections.flatMap((s) => s.items);
  const enabled = flat.filter((it) => !it.disabled);
  const current = enabled.find((it) => it.id === active) ?? enabled[0];

  useLayoutEffect(() => {
    const el = current ? document.getElementById(optionId(current.id)) : null;
    glide(hl.current, el, list.current);
    // Moving onto the first item of a group brings its heading into view too.
    if (el && nav.current) (el.previousElementSibling?.matches(".command-palette-heading") ? el.parentElement! : el).scrollIntoView?.({ block: "nearest" });
  });

  // Entering or leaving a page: the new list slides in from the side it lies on (a page from the end, its parent from
  // the start), the highlight on its first item, or back on the item that opened the page just left.
  const moved = useRef(0);
  useLayoutEffect(() => {
    const dir = moved.current;
    moved.current = 0;
    if (!dir || !list.current) return;
    const x = (isRtl(list.current) ? -dir : dir) * 12;
    animateOnce(list.current, "page", [{ opacity: 0, translate: `${x}px 0` }, { opacity: 1, translate: "0 0" }], { duration: duration("--dur"), easing: easing("--ease-out") });
  }, [pageKey]);
  const toPage = (next: CommandItem[], dir: 1 | -1, highlight: string | null) => {
    setStack(next);
    if (query) setQuery("");
    nav.current = false;
    pick(highlight);
    moved.current = dir;
  };
  const back = () => stack.length && toPage(stack.slice(0, -1), -1, stack.at(-1)!.id);

  const run = (it: CommandItem | undefined) => {
    if (!it || it.disabled) return;
    if (it.children) return toPage([...stack, it], 1, null);
    setRecent([it.id, ...recent.filter((id) => id !== it.id)].slice(0, recentLimit));
    setOpen(false);
    // After the close has committed, so focus is back on the opener before the command moves it anywhere.
    setTimeout(() => it.onSelect?.());
  };

  const keyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    setKeyed(true);
    if (e.nativeEvent.isComposing) return;
    const n = enabled.length;
    const i = current ? enabled.indexOf(current) : -1;
    const go = (to: number) => {
      e.preventDefault();
      if (!n) return;
      nav.current = true;
      pick(enabled[(to + n) % n].id);
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i < 0 ? -1 : i - 1);
    else if (e.key === "Enter") {
      e.preventDefault();
      run(current);
    } else if (e.key === "Escape" && (query || stack.length)) {
      // Handled before the dialog's own Escape (React's root listener runs first): the first Escape only clears, the
      // next one leaves the page.
      e.preventDefault();
      if (!query) return back();
      setQuery("");
      pick(null);
    } else if (e.key === "Backspace" && !query && stack.length && !e.repeat) {
      e.preventDefault();
      back();
    }
  };

  const keys = (s: string) => keysOf(s).map((k) => (mac ? MAC[k.toLowerCase()] : OTHER[k.toLowerCase()]) ?? k);
  const ariaKeys = (s: string) => keysOf(s).map((k) => (k.toLowerCase() === "mod" ? (mac ? "Meta" : "Control") : ARIA[k.toLowerCase()] ?? k)).join("+");

  const option = (it: CommandItem) => (
    <div
      key={it.id}
      id={optionId(it.id)}
      role="option"
      aria-selected={it === current}
      aria-disabled={it.disabled || undefined}
      aria-keyshortcuts={it.shortcut ? ariaKeys(it.shortcut) : undefined}
      data-id={it.id}
      className="command-palette-item"
    >
      {it.icon}
      <span className="command-palette-text">
        <span>{it.label}</span>
        {it.description && <span className="command-palette-description">{it.description}</span>}
      </span>
      {it.shortcut && (
        <span className="command-palette-keys" aria-hidden>
          {keys(it.shortcut).map((k, j) => <kbd key={j}>{k}</kbd>)}
        </span>
      )}
      {it.children && MORE}
    </div>
  );

  // The trigger says which keys open the palette too (an element's own aria-keyshortcuts wins).
  const keysHint = shortcut ? "Meta+K Control+K" : undefined;
  let opener = trigger;
  if (trigger !== undefined && keysHint) {
    if (typeof trigger === "function") opener = (p) => trigger({ "aria-keyshortcuts": keysHint, ...p });
    else if (isValidElement<Record<string, unknown>>(trigger) && trigger.props["aria-keyshortcuts"] === undefined) opener = cloneElement(trigger, { "aria-keyshortcuts": keysHint });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen} trigger={opener} size="lg" className={cx("command-palette", className)} aria-label={label} {...rest}>
      <div className="command-palette-search">
        {stack.length ? (
          <button
            type="button"
            className="command-palette-back"
            aria-label={backLabel}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              back();
              input.current?.focus();
            }}
          >
            {BACK}
          </button>
        ) : SEARCH}
        {/* The path to this page, read with the search box. */}
        {stack.length > 0 && (
          <span id={crumbsId} className="command-palette-crumbs">
            {stack.map((p) => <span key={p.id} className="command-palette-crumb">{p.label}</span>)}
          </span>
        )}
        <input
          ref={input}
          data-autofocus
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current ? optionId(current.id) : undefined}
          aria-describedby={stack.length ? crumbsId : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            pick(null);
            nav.current = false;
          }}
          onKeyDown={keyDown}
        />
      </div>
      <Dialog.Body className="command-palette-body">
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={page ? page.label : label}
          aria-busy={loading || undefined}
          className="command-palette-list"
          onMouseDown={(e) => e.preventDefault()}
          onPointerMove={(e) => {
            const id = (e.target as Element).closest<HTMLElement>("[role=option]:not([aria-disabled=true])")?.dataset.id;
            if (id !== undefined && id !== current?.id) {
              nav.current = false;
              pick(id, true);
            }
          }}
          onClick={(e) => run(flat.find((it) => it.id === (e.target as Element).closest<HTMLElement>("[role=option]")?.dataset.id))}
        >
          <div ref={hl} className="command-palette-hl" data-kbd={byPointer || !keyed ? undefined : ""} aria-hidden />
          {sections.map((s) =>
            s.title ? (
              <div key={s.key} role="group" aria-label={s.title}>
                <div className="command-palette-heading" aria-hidden>{s.title}</div>
                {s.items.map(option)}
              </div>
            ) : (
              s.items.map(option)
            ),
          )}
        </div>
        {loading ? (
          <div className="command-palette-loading" aria-hidden><span className="command-palette-spinner" />{loadingLabel}</div>
        ) : (
          !flat.length && <p className="command-palette-empty">{emptyLabel}</p>
        )}
      </Dialog.Body>
      {hints !== null && <div className="command-palette-hints" aria-hidden>{hints === undefined ? hintsFor(m, stack.length > 0) : hints}</div>}
      <span role="status" className="command-palette-status">
        {!open ? "" : loading ? loadingLabel : q || page ? `${page ? `${page.label}: ` : ""}${statusLabel(flat.length)}` : ""}
      </span>
    </Dialog>
  );
}
