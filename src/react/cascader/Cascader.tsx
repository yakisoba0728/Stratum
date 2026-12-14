import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { matchQuery } from "../combobox/match.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useAnchored } from "../popover/place.js";
import { cascaderMessages } from "./messages.js";

export interface CascaderOption {
  value: string;
  label: ReactNode;
  /** What typeahead and search match; defaults to the label when it is a string. */
  textValue?: string;
  disabled?: boolean;
  /** The next level. An option with children opens a column; one without ends a path. */
  children?: CascaderOption[];
}

export interface CascaderProps extends Omit<ComponentProps<"button">, "value" | "defaultValue" | "onChange" | "children" | "type" | "name" | "form"> {
  options: CascaderOption[];
  /** The chosen path, one value per level (["kr", "seoul", "gangnam"]). */
  value?: string[];
  defaultValue?: string[];
  /** Called with the new path and the options along it. */
  onValueChange?: (value: string[], selected: CascaderOption[]) => void;
  /** Submitted with the form under this name: one entry per level, in order (`formData.getAll(name)`). */
  name?: string;
  form?: string;
  required?: boolean;
  /** The constraint message when `required` and nothing is chosen. */
  requiredMessage?: string;
  placeholder?: ReactNode;
  size?: "md" | "sm";
  /** Controlled: the panel shows while true; the parent updates it from onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called when the user (or the browser: light dismiss, Escape) opens or closes the panel, a choice included. */
  onOpenChange?: (open: boolean) => void;
  /** Choosing an option with children also counts as a value (the panel stays open on its column). Default false:
   * only a path that ends (an option without children) is a value. */
  changeOnSelect?: boolean;
  /** What opens the next column with the pointer: a click (default) or resting on the option. */
  expandTrigger?: "click" | "hover";
  /** A search box above the columns: typing lists the whole paths that match (Hangul initials too: "ㄱㄴ" finds 강남). */
  searchable?: boolean;
  /** Between the labels on the trigger. Default " / ". */
  separator?: string;
  /** What the trigger shows for a chosen path, instead of the labels joined by `separator`. */
  displayRender?: (labels: ReactNode[], selected: CascaderOption[]) => ReactNode;
}

const CHEVRON = (
  <svg className="menu-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);
const NEXT = (
  <svg className="cascader-next" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
);
const CHECK = (
  <svg className="cascader-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);
const SEARCH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);

const textOf = (o: CascaderOption) => o.textValue ?? (typeof o.label === "string" ? o.label : o.value);
const hasKids = (o: CascaderOption | undefined) => !!o?.children?.length;

/** The options along `path`, as far as they exist. */
function walk(options: CascaderOption[], path: string[]) {
  const out: CascaderOption[] = [];
  let level: CascaderOption[] | undefined = options;
  for (const v of path) {
    const o: CascaderOption | undefined = level?.find((x) => x.value === v);
    if (!o) break;
    out.push(o);
    level = o.children;
  }
  return out;
}

interface Hit {
  path: string[];
  nodes: CascaderOption[];
  disabled: boolean;
}

/** Every path a search can offer: each one that ends, and with `changeOnSelect` each step on the way. */
function allPaths(options: CascaderOption[], changeOnSelect: boolean) {
  const out: Hit[] = [];
  const visit = (level: CascaderOption[], nodes: CascaderOption[], off: boolean) => {
    for (const o of level) {
      const here = [...nodes, o], dis = off || !!o.disabled;
      if (!hasKids(o) || changeOnSelect) out.push({ path: here.map((n) => n.value), nodes: here, disabled: dis });
      if (hasKids(o)) visit(o.children!, here, dis);
    }
  };
  visit(options, [], false);
  return out;
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * A multi-level select (as Ant Design's and Mantine's Cascader): a combobox in the field box opens a panel whose columns
 * follow the tree, one level each. ↑/↓ move in a column (the next column shows what's under the option), → or Enter
 * goes in, ← comes back (mirrored right to left), Enter/Space on an option that ends chooses the whole path and closes,
 * Escape closes; typing jumps within a column, or with `searchable` starts a search over the whole paths. The value is
 * the path, one value per level. On a phone the panel is a bottom sheet showing one level at a time, with a back row.
 */
export function Cascader(props: CascaderProps) {
  const m = useMessages(cascaderMessages);
  const {
    options, value: valueProp, defaultValue = [], onValueChange, name, form, required, requiredMessage = m.required, placeholder = m.placeholder,
    size = "md", open: openProp, defaultOpen = false, onOpenChange, changeOnSelect = false, expandTrigger = "click", searchable = false,
    separator = " / ", displayRender, className, onKeyDown, onPointerDown, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, required });
  const [value, setValue] = useControllable(valueProp, defaultValue, (v) => onValueChange?.(v, walk(options, v)));
  const controlled = openProp !== undefined || !!field.disabled;
  const [open, setOpen] = useOpenState(field.disabled ? false : openProp, defaultOpen, onOpenChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  // The path being browsed (what the columns show) and the column the keys work in.
  const [path, setPath] = useState<string[]>([]);
  const [col, setCol] = useState(0);
  // The last move went back a level (the phone's sheet slides the other way).
  const [back, setBack] = useState(false);
  const [query, setQuery] = useState("");
  const [hit, setHit] = useState(0);
  const [kbd, setKbd] = useState(false);
  const native = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });
  /** Focus wanted after the next render: an option in a column, or the search box. */
  const want = useRef<{ col: number; value?: string } | "search" | null>(null);
  const announce = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  const uid = useId();
  const valueId = `${uid}v`;
  const resultsId = `${uid}r`;

  const { id: panelId, panelRef, triggerRef, openRef, triggerProps } = useAnchored("start", (now) => {
    typed.current.text = "";
    if (!now) {
      setQuery("");
      return;
    }
    // Opening shows the chosen path, on the column of its last step (or the first column).
    const start = walk(options, valueRef.current).map((o) => o.value);
    setPath(start);
    setBack(false);
    const c = Math.max(0, start.length - 1);
    setCol(c);
    want.current = searchable ? "search" : { col: c, value: start[c] };
  }, { open: controlled ? open : undefined, defaultOpen, onOpenChange: setOpen });
  const buttonId = field.id ?? triggerProps.id;

  const chosen = walk(options, value);
  const valid = chosen.length === value.length && chosen.length > 0 && (changeOnSelect || !hasKids(chosen[chosen.length - 1]));
  // What the form gets: never a path the options don't hold.
  const sent = valid ? value : [];

  // The columns: the first level, then the children of each step of the browsed path.
  const steps = walk(options, path);
  const columns: { parent?: CascaderOption; items: CascaderOption[] }[] = [{ items: options }];
  for (const s of steps) if (hasKids(s)) columns.push({ parent: s, items: s.children! });

  const paths = useMemo(() => (searchable ? allPaths(options, changeOnSelect) : []), [options, changeOnSelect, searchable]);
  const hits = query.trim() ? paths.filter((p) => matchQuery(p.nodes.map(textOf).join(" "), query)) : [];
  const enabledHits = hits.filter((h) => !h.disabled);
  const activeHit = enabledHits[Math.min(hit, enabledHits.length - 1)];

  useLayoutEffect(() => {
    native.current?.setCustomValidity(field.required && !sent.length ? requiredMessage : "");
    if (announce.current) {
      announce.current = false;
      native.current?.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const w = want.current, panel = panelRef.current;
    if (!w || !panel || !openRef.current) return;
    want.current = null;
    if (w === "search") return search.current?.focus({ preventScroll: true });
    const list = panel.querySelector<HTMLElement>(`[data-col="${w.col}"]`);
    const opts = [...(list?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const el = opts.find((o) => o.dataset.value === w.value) ?? opts.find((o) => o.getAttribute("aria-disabled") !== "true");
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: "nearest" });
  });
  useLayoutEffect(() => {
    if (activeHit) document.getElementById(`${resultsId}-${hits.indexOf(activeHit)}`)?.scrollIntoView?.({ block: "nearest" });
  }, [activeHit]);

  useFormReset(native, () => !same(valueRef.current, initial) && setValue(initial));

  const show = () => {
    if (controlled) return setOpen(true);
    const panel = panelRef.current as (HTMLElement & { showPopover(o?: { source?: HTMLElement }): void }) | null;
    if (panel && triggerRef.current) panel.showPopover({ source: triggerRef.current });
  };
  const hide = () => (controlled ? setOpen(false) : panelRef.current?.hidePopover());
  const commit = (p: string[], close: boolean) => {
    if (!same(p, valueRef.current)) {
      announce.current = true;
      setValue(p);
    }
    if (close && openRef.current) {
      hide();
      triggerRef.current?.focus({ preventScroll: true });
    }
  };

  /** Puts the browsed path at `k` on `v` (the next column shows its children) and focuses it there. */
  const browse = (k: number, v: string, focus = true) => {
    setPath((p) => [...p.slice(0, k), v]);
    setCol(k);
    if (focus) want.current = { col: k, value: v };
  };
  const enter = (k: number, o: CascaderOption) => {
    const first = o.children!.find((c) => !c.disabled);
    setPath((p) => [...p.slice(0, k), o.value]);
    setCol(k + 1);
    setBack(false);
    want.current = { col: k + 1, value: first?.value };
  };
  const leave = (k: number) => {
    if (k === 0) return;
    setPath((p) => p.slice(0, k));
    setCol(k - 1);
    setBack(true);
    want.current = { col: k - 1, value: path[k - 1] };
  };
  /** An option picked (click, Enter, Space): a path that ends is chosen; one with children opens its column. */
  const pick = (k: number, o: CascaderOption) => {
    if (o.disabled) return;
    const p = [...path.slice(0, k), o.value];
    if (!hasKids(o)) {
      setPath(p);
      return commit(p, true);
    }
    if (changeOnSelect) commit(p, false);
    enter(k, o);
  };

  const columnKey = (e: KeyboardEvent<HTMLDivElement>, k: number) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[role=option]");
    if (!target) return;
    const items = columns[k]!.items, enabled = items.filter((o) => !o.disabled);
    const here = items.find((o) => o.value === target.dataset.value)!;
    const at = enabled.indexOf(here);
    const step = inlineStep(e.key, e.currentTarget);
    const to = (o: CascaderOption | undefined) => {
      e.preventDefault();
      setKbd(true);
      if (o) browse(k, o.value);
    };
    if (e.key === "ArrowDown") return to(enabled[Math.min(enabled.length - 1, at + 1)]);
    if (e.key === "ArrowUp") return to(enabled[Math.max(0, at - 1)]);
    if (e.key === "Home") return to(enabled[0]);
    if (e.key === "End") return to(enabled[enabled.length - 1]);
    if (step === 1 && hasKids(here) && !here.disabled) {
      e.preventDefault();
      setKbd(true);
      return enter(k, here);
    }
    if (step === -1 || (e.key === "Backspace" && k > 0)) {
      e.preventDefault();
      setKbd(true);
      return leave(k);
    }
    const typing = e.key === " " && typed.current.text !== "" && performance.now() - typed.current.at < 600;
    if (e.key === "Enter" || (e.key === " " && !typing)) {
      e.preventDefault();
      setKbd(true);
      return pick(k, here);
    }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // With a search box, typing goes there and searches every level.
      if (searchable && e.key !== " ") {
        e.preventDefault();
        setQuery((q) => q + e.key);
        setHit(0);
        want.current = "search";
        return;
      }
      const now = performance.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const fits = (o: CascaderOption) => matchesTypeahead(textOf(o), typed.current.text);
      const found = enabled.find((o, i) => i > at && fits(o)) ?? enabled.find(fits);
      e.preventDefault();
      if (found) to(found);
    }
  };

  const searchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setKbd(true);
      // No search yet: ↓ goes into the columns.
      if (!query.trim()) {
        if (e.key === "ArrowDown") {
          const list = panelRef.current?.querySelector(`[data-col="${Math.min(col, columns.length - 1)}"]`);
          list?.querySelector<HTMLElement>('[role=option][tabindex="0"]')?.focus();
        }
        return;
      }
      const i = activeHit ? enabledHits.indexOf(activeHit) : -1;
      return setHit(Math.max(0, Math.min(enabledHits.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
    }
    if (e.key === "Enter" && query.trim()) {
      e.preventDefault();
      if (activeHit) {
        setPath(activeHit.path);
        commit(activeHit.path, true);
      }
    }
  };

  const setTrigger = useMergedRefs(triggerProps.ref, ref);
  const labels = chosen.map((o) => o.label);
  const shown = valid ? (displayRender ? displayRender(labels, chosen) : labels.map((l, i) => <Fragment key={i}>{i > 0 && separator}{l}</Fragment>)) : placeholder;
  const optionId = (k: number, i: number) => `${panelId}-${k}-${i}`;

  return (
    <>
      <button
        {...triggerProps}
        type="button"
        // A combobox (as Select's trigger) whose popup is a dialog: it takes aria-required, and its name is its label
        // alone (a button would be named by the path it shows, which a label then wouldn't match).
        role="combobox"
        aria-haspopup="dialog"
        aria-labelledby={rest["aria-labelledby"] ?? (ctx?.labelId ? `${ctx.labelId} ${valueId}` : undefined)}
        aria-required={field.required || undefined}
        className={cx("field-control select cascader", size === "sm" && "control-sm", className)}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !openRef.current) {
            e.preventDefault();
            setKbd(true);
            show();
          }
        }}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          setKbd(false);
        }}
        {...rest}
        id={buttonId}
        ref={setTrigger}
        aria-describedby={field["aria-describedby"]}
        aria-invalid={field["aria-invalid"]}
        disabled={field.disabled}
      >
        <span id={valueId} className="select-value" data-placeholder={valid ? undefined : ""}>{shown}</span>
        {CHEVRON}
      </button>
      <input
        ref={native}
        className="select-native"
        tabIndex={-1}
        aria-hidden
        form={form}
        value={sent.join("/")}
        disabled={field.disabled}
        onChange={() => {}}
        onFocus={() => triggerRef.current?.focus()}
      />
      {name != null && sent.map((v, i) => <input key={i} type="hidden" name={name} form={form} value={v} disabled={field.disabled} />)}
      <div
        ref={panelRef}
        id={panelId}
        popover="auto"
        role="dialog"
        aria-labelledby={ctx?.labelId ?? buttonId}
        className="popover cascader-panel"
        data-kbd={kbd || undefined}
        data-searching={query.trim() ? "" : undefined}
        onPointerDown={() => setKbd(false)}
      >
        {searchable && (
          <div className="cascader-search">
            {SEARCH}
            <input
              ref={search}
              type="text"
              role="combobox"
              aria-label={m.search}
              aria-expanded={!!query.trim()}
              aria-controls={resultsId}
              aria-autocomplete="list"
              aria-activedescendant={activeHit ? `${resultsId}-${hits.indexOf(activeHit)}` : undefined}
              placeholder={m.search}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHit(0);
              }}
              onKeyDown={searchKey}
            />
          </div>
        )}
        {query.trim() ? (
          <div id={resultsId} role="listbox" aria-label={m.search} className="cascader-results">
            {hits.length === 0 && <div className="cascader-empty" role="presentation">{m.empty}</div>}
            {hits.map((h, i) => (
              <div
                key={h.path.join("\u0000")}
                id={`${resultsId}-${i}`}
                role="option"
                aria-selected={same(h.path, sent)}
                aria-disabled={h.disabled || undefined}
                data-active={h === activeHit ? "" : undefined}
                className="cascader-option"
                onMouseDown={(e) => e.preventDefault()}
                onPointerMove={() => !h.disabled && h !== activeHit && setHit(enabledHits.indexOf(h))}
                onClick={() => {
                  if (h.disabled) return;
                  setPath(h.path);
                  commit(h.path, true);
                }}
              >
                <span className="cascader-label">
                  {h.nodes.map((n, j) => <Fragment key={j}>{j > 0 && <span className="cascader-sep">{separator}</span>}{n.label}</Fragment>)}
                </span>
                {CHECK}
              </div>
            ))}
          </div>
        ) : (
          <div className="cascader-columns" data-back={back || undefined}>
            {columns.map((c, k) => (
              <div key={`${k}:${c.parent?.value ?? ""}`} className="cascader-column" data-current={k === Math.min(col, columns.length - 1) ? "" : undefined}>
                {c.parent && (
                  // The phone shows one level at a time: this row goes back to the one above.
                  <button type="button" className="cascader-back" aria-label={`${m.back}: ${textOf(c.parent)}`} onClick={() => leave(k)}>
                    {NEXT}
                    <span>{c.parent.label}</span>
                  </button>
                )}
                <div
                  role="listbox"
                  data-col={k}
                  aria-label={c.parent ? textOf(c.parent) : undefined}
                  aria-labelledby={c.parent ? undefined : (ctx?.labelId ?? buttonId)}
                  className="cascader-list"
                  onKeyDown={(e) => columnKey(e, k)}
                >
                  {c.items.map((o, i) => {
                    const on = path[k] === o.value;
                    const stop = (path[k] ?? c.items.find((x) => !x.disabled)?.value) === o.value;
                    return (
                      <div
                        key={o.value}
                        id={optionId(k, i)}
                        role="option"
                        tabIndex={stop ? 0 : -1}
                        aria-selected={sent[k] === o.value && same(sent.slice(0, k), path.slice(0, k))}
                        aria-disabled={o.disabled || undefined}
                        data-value={o.value}
                        data-active={on ? "" : undefined}
                        data-branch={hasKids(o) ? "" : undefined}
                        className="cascader-option"
                        onFocus={() => setCol(k)}
                        onClick={() => {
                          pick(k, o);
                        }}
                        onPointerEnter={(e) => {
                          if (expandTrigger !== "hover" || e.pointerType === "touch" || o.disabled || !hasKids(o) || on) return;
                          browse(k, o.value, false);
                        }}
                      >
                        <span className="cascader-label">{o.label}</span>
                        {hasKids(o) ? NEXT : CHECK}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="sr-only" role="status">{query.trim() ? m.status(enabledHits.length) : ""}</div>
      </div>
    </>
  );
}
