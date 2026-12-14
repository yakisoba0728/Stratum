import { useId, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import type { SelectOption } from "../form/Select.js";
import { sectionsOf } from "./sections.js";
import { listboxMessages } from "./messages.js";

/** An option of a Listbox: the same shape as a Select's (label, textValue, disabled, group, description, icon). */
export type ListboxOption = SelectOption;

export interface ListboxProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  options: ListboxOption[];
  /** single (default): one at most, and the arrow keys select as they move. multiple: any number, Space toggles. */
  selectionMode?: "single" | "multiple";
  /** The selected values (single mode too: an array of at most one). */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Accessible name (unless aria-labelledby is given or it sits in a Field, whose label names it). */
  label?: string;
  /** vertical (default): ↑/↓ move. horizontal: ←/→ (mirrored in RTL), the options in a row. */
  orientation?: "vertical" | "horizontal";
  /** Submitted with the form under this name: one hidden input per selected value. */
  name?: string;
  form?: string;
  disabled?: boolean;
  /** Shown when there are no options. */
  emptyLabel?: ReactNode;
}

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);
const textOf = (o: ListboxOption) => o.textValue ?? (typeof o.label === "string" ? o.label : o.value);

/**
 * A list of options to choose from, always on the page (WAI-ARIA APG listbox): for settings, filters and the two sides
 * of a transfer list. One Tab stop with roving focus: the arrows move it (single: the selection follows), Home/End,
 * typing jumps (a lone Hangul initial matches a first syllable). Multiple: Space toggles, Shift+arrow extends,
 * Ctrl/⌘+A selects all (or none). Options may sit in groups under headings, with a description and an icon, as in
 * Select; inside a Field the label names it.
 */
export function Listbox(props: ListboxProps) {
  const m = useMessages(listboxMessages);
  const {
    options, selectionMode = "single", value, defaultValue = [], onValueChange, label, orientation = "vertical", name, form, disabled,
    emptyLabel = m.empty, className, onKeyDown, onFocus, onClick, onMouseDown, "aria-label": ariaLabel, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ id: rest.id, "aria-describedby": rest["aria-describedby"], disabled });
  const [selected, setSelected] = useControllable(value, defaultValue, onValueChange);
  const [initial] = useState(() => value ?? defaultValue);
  const multiple = selectionMode === "multiple";
  const off = !!field.disabled;
  const { ordered, sections } = sectionsOf(options);
  const enabled = off ? [] : ordered.filter((o) => !o.disabled);
  const [focused, setFocused] = useState<string | undefined>();
  // The Tab stop: the option last focused, else the first selected one, else the first.
  const stop = enabled.find((o) => o.value === focused)?.value ?? enabled.find((o) => selected.includes(o.value))?.value ?? enabled[0]?.value;
  const uid = useId();
  const optionId = (i: number) => `${uid}-${i}`;
  const root = useRef<HTMLDivElement>(null);
  const setRoot = useMergedRefs(root, ref);
  const typed = useRef({ text: "", at: 0 });
  const latest = useRef(selected);
  latest.current = selected;
  // The form the values go to: the one `form` names, else the one around the list.
  const owner = useMemo(() => ({ get current() { return (form && root.current?.ownerDocument.getElementById(form)) || root.current; } }), [form]);
  useFormReset(owner, () => latest.current.join("\u0000") !== initial.join("\u0000") && setSelected(initial));

  const focus = (v: string) => {
    setFocused(v);
    for (const el of root.current?.querySelectorAll<HTMLElement>("[role=option]") ?? []) {
      if (el.dataset.value === v) {
        el.focus({ preventScroll: true });
        el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        return;
      }
    }
  };
  const set = (next: string[]) => {
    // In listed order, so the value doesn't depend on the order of the clicks.
    const keep = ordered.filter((o) => next.includes(o.value)).map((o) => o.value);
    if (keep.join("\u0000") !== selected.join("\u0000")) setSelected(keep);
  };
  const pick = (v: string) => (multiple ? set(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]) : set([v]));
  const add = (v: string) => (multiple ? set(selected.includes(v) ? selected : [...selected, v]) : set([v]));

  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !enabled.length) return;
    const at = enabled.findIndex((o) => o.value === (e.target as HTMLElement).dataset?.value);
    const go = (to: number, extend = false) => {
      e.preventDefault();
      const o = enabled[Math.max(0, Math.min(enabled.length - 1, to))];
      focus(o.value);
      if (!multiple) add(o.value);
      else if (extend) add(o.value);
    };
    const step = orientation === "horizontal"
      ? inlineStep(e.key, e.currentTarget)
      : e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step) return go(at < 0 ? 0 : at + step, e.shiftKey);
    if (e.key === "Home" || e.key === "End") return go(e.key === "Home" ? 0 : enabled.length - 1);
    if (e.key === " " && at >= 0) {
      e.preventDefault();
      return pick(enabled[at].value);
    }
    if (multiple && (e.key === "a" || e.key === "A") && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      const all = enabled.every((o) => selected.includes(o.value));
      return set(all ? selected.filter((v) => !enabled.some((o) => o.value === v)) : [...selected, ...enabled.map((o) => o.value)]);
    }
    // Typeahead: letters typed within 600ms build a prefix. A longer prefix refines the option it is on, so the search
    // starts there ("ba" stays on Banana); one letter, or the same one again ("bb"), moves on to the next that starts with it.
    if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = performance.now();
      const text = (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: now };
      const chars = [...text];
      const cycle = chars.every((c) => c === chars[0]);
      const q = cycle ? chars[0]! : text;
      const fits = (o: ListboxOption) => matchesTypeahead(textOf(o), q);
      const hit = enabled.find((o, i) => (cycle ? i > at : i >= at) && fits(o)) ?? enabled.find(fits);
      if (hit) go(enabled.indexOf(hit));
    }
  };

  const option = (o: ListboxOption, i: number) => {
    const on = selected.includes(o.value);
    const described = o.description != null;
    return (
      <div
        key={o.value}
        id={optionId(i)}
        role="option"
        aria-selected={on}
        aria-disabled={o.disabled || off || undefined}
        tabIndex={o.value === stop ? 0 : -1}
        data-value={o.value}
        className="listbox-option"
      >
        {o.icon != null && <span className="listbox-option-icon">{o.icon}</span>}
        <span className="listbox-option-text">
          <span>{o.label}</span>
          {/* Named by all it shows, the description too (WCAG 2.5.3); the space separates the two in the name. */}
          {described && <>{" "}<span className="listbox-option-description">{o.description}</span></>}
        </span>
        {CHECK}
      </div>
    );
  };

  return (
    <div
      // Native attributes first: the role, state, name and handlers below are the component's own (a user onClick or
      // onMouseDown is called from them, so it can't turn picking off).
      {...rest}
      ref={setRoot}
      role="listbox"
      aria-label={rest["aria-labelledby"] || ctx?.labelId ? undefined : ariaLabel ?? label}
      aria-labelledby={rest["aria-labelledby"] ?? ctx?.labelId}
      aria-multiselectable={multiple || undefined}
      aria-orientation={orientation === "horizontal" ? "horizontal" : undefined}
      aria-disabled={off || undefined}
      data-orientation={orientation === "horizontal" ? "horizontal" : undefined}
      className={cx("listbox", className)}
      onKeyDown={keyDown}
      onFocus={(e) => {
        onFocus?.(e);
        const v = (e.target as HTMLElement).dataset?.value;
        if (v !== undefined && v !== focused) setFocused(v);
      }}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        const el = (e.target as Element).closest<HTMLElement>("[role=option]");
        if (!el || off || el.getAttribute("aria-disabled") === "true") return;
        // A shift-click in a multiple list adds rather than toggles (the pointer's Shift+arrow).
        if (multiple && e.shiftKey) add(el.dataset.value!);
        else pick(el.dataset.value!);
      }}
      // A disabled option isn't focused by a press either (it has a tabindex only to keep the list's focus order).
      onMouseDown={(e) => {
        onMouseDown?.(e);
        if ((e.target as Element).closest("[role=option][aria-disabled=true]")) e.preventDefault();
      }}
      id={field.id}
      aria-describedby={field["aria-describedby"]}
    >
      {sections.map((sec, k) => {
        const items = sec.items.map(({ option: o, index }) => option(o, index));
        if (sec.group == null) return items;
        return (
          <div key={`g:${sec.group}`} role="group" aria-labelledby={`${uid}-g${k}`} className="listbox-group">
            <div id={`${uid}-g${k}`} role="presentation" className="listbox-group-label">{sec.group}</div>
            {items}
          </div>
        );
      })}
      {!options.length && <div className="listbox-empty">{emptyLabel}</div>}
      {name && selected.map((v) => <input key={v} type="hidden" name={name} form={form} value={v} disabled={off} />)}
    </div>
  );
}
