import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useOpenState } from "../internal/controllable.js";
import { place, useAnchored } from "../popover/place.js";
import { glide } from "./glide.js";

export interface ComboboxOption {
  value: string;
  label: ReactNode;
  /** What the filter matches and the input shows once chosen; defaults to the label when it is a string. */
  textValue?: string;
  /** A second, quieter line under the label. */
  description?: ReactNode;
  disabled?: boolean;
  /** The heading of the group it is listed under. Options of one group are listed together, groups in the order they
   * first appear (ungrouped options first); a group with nothing left after filtering isn't shown. */
  group?: string;
}

export const optionText = (o: ComboboxOption) => o.textValue ?? (typeof o.label === "string" ? o.label : o.value);

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);

export interface ListboxConfig {
  /** The options to show (already filtered). */
  options: ComboboxOption[];
  selected: (value: string) => boolean;
  onPick: (option: ComboboxOption) => void;
  /** Highlight the first option whenever nothing else is, so Enter takes it. Without it, Enter with nothing highlighted
   * is left to the caller. */
  autoActivate: boolean;
  loading?: boolean;
  loadingLabel: ReactNode;
  /** Shown when nothing matches; null closes the list instead. */
  emptyLabel: ReactNode | null;
  /** The polite announcement after the options change ("결과 3개"). */
  statusLabel: (count: number) => string;
  labelledBy?: string;
  label?: string;
  /** Several values may be chosen: the listbox is `aria-multiselectable`. */
  multiple?: boolean;
  /** Controlled: whether the list is wanted open (it still hides while there is nothing to show). */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called once per change of the wanted state, from any path (typing, keys, a pick, Escape, Tab, blur). */
  onOpenChange?: (open: boolean) => void;
}

interface Section {
  group?: string;
  items: { option: ComboboxOption; index: number }[];
}

/** The options in the order they are listed (each group gathered where it first appears, ungrouped ones first), and
 * the sections that list them. */
function sectionsOf(options: ComboboxOption[]) {
  const loose: Section = { items: [] };
  const groups = new Map<string, Section>();
  for (const option of options) {
    const g = option.group;
    if (g == null) loose.items.push({ option, index: 0 });
    else if (!groups.has(g)) groups.set(g, { group: g, items: [{ option, index: 0 }] });
    else groups.get(g)!.items.push({ option, index: 0 });
  }
  const sections = [loose, ...groups.values()].filter((s) => s.items.length);
  const ordered: ComboboxOption[] = [];
  for (const s of sections) for (const it of s.items) it.index = ordered.push(it.option) - 1;
  return { ordered, sections };
}

/**
 * The popup half of an editable combobox (WAI-ARIA APG, list autocomplete): a listbox on a manual popover under the
 * anchor, focus kept in the input (aria-activedescendant), one highlight gliding between options. Options may be
 * grouped under headings (`role="group"` named by its heading); the keys and the highlight pass over the headings.
 * Shared by Combobox and TagInput's suggestions. The caller owns the text and what a pick means.
 */
export function useListbox(c: ListboxConfig) {
  const [want, setWant] = useOpenState(c.open, c.defaultOpen ?? false, c.onOpenChange);
  const [active, setActive] = useState<string | null>(null);
  const nav = useRef(false);
  // The active option came from the pointer: the highlight shows without the accent wash keyboard focus gets.
  const pointed = useRef(false);
  // A key has been pressed since the list opened: until then (opened by a click) the first option is only tinted.
  const keyed = useRef(false);
  const hl = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { id, panelRef, triggerRef, openRef, open, triggerProps } = useAnchored("start", (now) => {
    if (now) return;
    setWant(false);
    setActive(null);
    nav.current = false;
    keyed.current = false;
    glide(hl.current, null, list.current);
  });
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-${i}`;
  const { ordered, sections } = sectionsOf(c.options);
  const enabled = ordered.filter((o) => !o.disabled);
  const current = enabled.find((o) => o.value === active) ?? (c.autoActivate ? enabled[0] : undefined);
  const at = current ? ordered.indexOf(current) : -1;
  const nothing = !c.loading && !c.options.length && c.emptyLabel == null;
  // The anchor's height when the list was last placed: a box that grows while it is open (chips wrapping onto a new
  // row) moves the list with it.
  const placedFor = useRef(0);

  // The popover follows `want` (and closes while there is nothing to show); the highlight follows the active option.
  useLayoutEffect(() => {
    const p = panelRef.current, anchor = triggerRef.current;
    if (!p) return;
    const on = want && !nothing && p.isConnected;
    if (anchor) p.style.width = `${anchor.offsetWidth}px`;
    if (on !== p.matches(":popover-open")) {
      if (on) p.showPopover();
      else p.hidePopover();
      if (anchor) placedFor.current = anchor.offsetHeight;
      // Opening placed it by a measured copy, which drops the inline width set above; placed again at its real width
      // (the anchor's), which lines it up with the anchor's right edge in RTL too.
      if (on && anchor) place(p, anchor, "start", true);
    } else if (on && anchor && anchor.offsetHeight !== placedFor.current) {
      placedFor.current = anchor.offsetHeight;
      place(p, anchor, "start", true);
    }
    const el = at >= 0 && on ? document.getElementById(optionId(at)) : null;
    glide(hl.current, el, list.current);
    hl.current?.toggleAttribute("data-kbd", !!el && !pointed.current && keyed.current);
  });
  useLayoutEffect(() => {
    if (nav.current && at >= 0) document.getElementById(optionId(at))?.scrollIntoView?.({ block: "nearest" });
  }, [at]);

  const keyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    keyed.current = true;
    // A key that ends a Hangul syllable belongs to the IME (Safari reports it as keyCode 229 instead of isComposing).
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const isOpen = openRef.current;
    const n = enabled.length;
    const i = current ? enabled.indexOf(current) : -1;
    const go = (to: number) => {
      e.preventDefault();
      nav.current = true;
      pointed.current = false;
      setActive(enabled[(to + n) % n]?.value ?? null);
    };
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const down = e.key === "ArrowDown";
      if (!isOpen) {
        // Opens on the chosen option, else the first (↓) or last (↑); Alt+↓ only opens.
        e.preventDefault();
        setWant(true);
        if (e.altKey) return;
        nav.current = true;
        pointed.current = false;
        return setActive((enabled.find((o) => c.selected(o.value)) ?? (down ? enabled[0] : enabled.at(-1)))?.value ?? null);
      }
      if (!n) return e.preventDefault();
      // Open with nothing highlighted (opened by a click): start where opening with the arrows would.
      const from = enabled.findIndex((o) => c.selected(o.value));
      return go(i >= 0 ? i + (down ? 1 : -1) : from >= 0 ? from : down ? 0 : n - 1);
    }
    // Home/End move the caret until the arrows have taken the user into the list.
    if ((e.key === "Home" || e.key === "End") && isOpen && nav.current && n) return go(e.key === "Home" ? 0 : n - 1);
    if (e.key === "Enter" && isOpen && current) {
      e.preventDefault();
      // The list stays open after a pick when several may be chosen: the highlight stays on the picked option, even
      // as the options around it change (the text cleared).
      if (c.multiple) setActive(current.value);
      return c.onPick(current);
    }
    if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      return setWant(false);
    }
    if (e.key === "Tab") setWant(false);
  };

  const pick = (el: Element | null) => {
    const o = ordered.find((x) => x.value === el?.closest<HTMLElement>("[role=option]")?.dataset.value);
    if (!o || o.disabled) return;
    if (c.multiple) setActive(o.value);
    c.onPick(o);
  };

  const panel = (
    // Presses inside keep focus (and the caret) in the input.
    <div ref={panelRef} id={id} popover="manual" className="combobox-list" onMouseDown={(e) => e.preventDefault()}>
      <div
        ref={list}
        id={listId}
        role="listbox"
        aria-labelledby={c.labelledBy}
        aria-label={c.labelledBy ? undefined : c.label}
        aria-busy={c.loading || undefined}
        aria-multiselectable={c.multiple || undefined}
        className="combobox-options"
        onPointerMove={(e) => {
          const v = (e.target as Element).closest<HTMLElement>("[role=option]:not([aria-disabled=true])")?.dataset.value;
          if (v !== undefined && v !== current?.value) {
            nav.current = false;
            pointed.current = true;
            setActive(v);
          }
        }}
        onClick={(e) => pick(e.target as Element)}
      >
        <div ref={hl} className="combobox-hl" aria-hidden />
        {sections.map((s, k) => {
          const items = s.items.map(({ option: o, index: i }) => (
            <div
              key={o.value}
              id={optionId(i)}
              role="option"
              aria-selected={c.selected(o.value)}
              aria-disabled={o.disabled || undefined}
              data-value={o.value}
              data-active={o === current ? "" : undefined}
              className="combobox-option"
            >
              <span className="combobox-option-text">
                <span>{o.label}</span>
                {o.description != null && <span className="combobox-option-description">{o.description}</span>}
              </span>
              {CHECK}
            </div>
          ));
          if (s.group == null) return items;
          // Keyed by the heading, so a group keeps its nodes (and the highlight its place) while the filter changes.
          return (
            <div key={`g:${s.group}`} role="group" aria-labelledby={`${id}-g${k}`} className="combobox-group">
              <div id={`${id}-g${k}`} role="presentation" className="combobox-group-label">{s.group}</div>
              {items}
            </div>
          );
        })}
      </div>
      {c.loading ? (
        <div className="combobox-note"><span className="combobox-spinner" aria-hidden />{c.loadingLabel}</div>
      ) : (
        !c.options.length && <div className="combobox-note">{c.emptyLabel}</div>
      )}
    </div>
  );

  return {
    open,
    /** Wanted open (the controllable state); `open` is whether the list is on screen. */
    want,
    /** Whether the list is on screen right now. `open` (for rendering) follows the toggle event the browser queues, so
     *  it lags a list just shown by typing or just hidden by Escape: event handlers read this instead, so a key pressed
     *  right after (Enter, ↓) sees the list as it is. */
    isOpen: () => openRef.current,
    show: () => setWant(true),
    hide: () => setWant(false),
    /** Typing starts over: no option is active (or the first, with autoActivate). */
    reset: () => {
      nav.current = false;
      pointed.current = false;
      setActive(null);
    },
    keyDown,
    /** Ref callback for the element the list lines up under. */
    anchor: triggerProps.ref,
    inputProps: {
      role: "combobox",
      "aria-expanded": open,
      "aria-controls": listId,
      "aria-autocomplete": "list" as const,
      "aria-activedescendant": open && at >= 0 ? optionId(at) : undefined,
    },
    panel,
    /** Text for a polite live region: the result count while open. */
    status: !open || c.loading ? "" : c.statusLabel(c.options.length),
  };
}
