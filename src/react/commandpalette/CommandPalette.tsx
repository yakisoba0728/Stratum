import { cloneElement, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { glide } from "../combobox/glide.js";
import { matchQuery } from "../combobox/match.js";
import { Dialog } from "../dialog/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useIsMac } from "../internal/platform.js";
import type { Trigger } from "../popover/place.js";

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
}

const MAC: Record<string, string> = { mod: "⌘", shift: "⇧", alt: "⌥", ctrl: "⌃", enter: "↵", backspace: "⌫" };
const OTHER: Record<string, string> = { mod: "Ctrl", ctrl: "Ctrl" };
const ARIA: Record<string, string> = { ctrl: "Control" };
const keysOf = (s: string) => s.split("+").map((k) => k.trim()).filter(Boolean);

const SEARCH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" /><path d="m21 21-4.3-4.3" /></svg>
);

const HINTS = (
  <>
    <span><kbd>↑</kbd><kbd>↓</kbd> 이동</span>
    <span><kbd>↵</kbd> 실행</span>
    <span><kbd>esc</kbd> 닫기</span>
  </>
);

interface Section { key: string; title?: string; items: CommandItem[] }

/**
 * A modal command menu on the native <dialog> (Dialog): a search box over a grouped list, opened with ⌘K / Ctrl+K.
 * Focus stays in the search (combobox + listbox, aria-activedescendant); ↑/↓ move a gliding highlight, Enter runs the
 * item and closes, Escape clears the search, then closes. Matching ignores case and takes lone Hangul consonants.
 */
export function CommandPalette({
  items, open: openProp, defaultOpen = false, onOpenChange, shortcut = true, trigger, recent: recentProp, defaultRecent = [], onRecentChange,
  recentLimit = 5, recentLabel = "최근", label = "명령 팔레트", placeholder = "명령 검색", emptyLabel = "일치하는 명령이 없습니다",
  statusLabel = (n) => (n ? `명령 ${n}개` : "결과 없음"), hints = HINTS, className, ...rest
}: CommandPaletteProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const [recent, setRecent] = useControllable(recentProp, defaultRecent, onRecentChange);
  const [query, setQuery] = useState("");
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
  const mac = useIsMac();
  const uid = useId();
  const listId = `${uid}l`;
  // One id per item id, and never the same for two ("a b" and "a_b"): anything but a letter, digit or "-" is spelled
  // out as _<hex>_, "_" included.
  const optionId = (id: string) => `${uid}-${id.replace(/[^A-Za-z0-9-]/g, (c) => `_${c.charCodeAt(0).toString(16)}_`)}`;

  // Every open starts from an empty search.
  const [seen, setSeen] = useState(open);
  if (seen !== open) {
    setSeen(open);
    if (open) {
      setQuery("");
      pick(null);
      setKeyed(false);
    }
  }

  const latest = useRef({ open, setOpen });
  latest.current = { open, setOpen };
  useEffect(() => {
    if (!shortcut) return;
    const key = (e: globalThis.KeyboardEvent) => {
      // K by the letter it types; by the physical key only when that isn't a Latin letter (a Hangul layout reports "ㅏ"),
      // so Colemak's Ctrl+E (on the K key) stays Ctrl+E.
      const k = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() === "k" : e.code === "KeyK";
      if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || !k) return;
      e.preventDefault();
      latest.current.setOpen(!latest.current.open);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shortcut]);

  const q = query.trim();
  const hits = items.filter((it) => matchQuery(it.label, q) || it.keywords?.some((k) => matchQuery(k, q)));
  const recentItems = q ? [] : recent.map((id) => items.find((it) => it.id === id)).filter((it): it is CommandItem => !!it);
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

  const run = (it: CommandItem | undefined) => {
    if (!it || it.disabled) return;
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
    } else if (e.key === "Escape" && query) {
      // Handled before the dialog's own Escape (React's root listener runs first): the first Escape only clears.
      e.preventDefault();
      setQuery("");
      pick(null);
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
        {SEARCH}
        <input
          data-autofocus
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current ? optionId(current.id) : undefined}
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
          aria-label={label}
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
        {!flat.length && <p className="command-palette-empty">{emptyLabel}</p>}
      </Dialog.Body>
      {hints != null && <div className="command-palette-hints" aria-hidden>{hints}</div>}
      <span role="status" className="command-palette-status">{open && q ? statusLabel(flat.length) : ""}</span>
    </Dialog>
  );
}
