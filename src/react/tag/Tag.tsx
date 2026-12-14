import {
  Children, createContext, Fragment, isValidElement, useContext, useLayoutEffect, useRef, useState,
  type ComponentProps, type KeyboardEvent, type ReactNode, type Ref,
} from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { inlineStep } from "../internal/direction.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { tagMessages } from "./messages.js";

// Bundlers replace process.env.NODE_ENV in an app's build; without one (a plain browser) there is no process: no warning.
declare const process: { env: { NODE_ENV?: string } } | undefined;
const warned = new Set<string>();
/** A console warning in development only, once per message. */
function devWarn(message: string) {
  if (typeof process === "undefined" || process.env.NODE_ENV === "production" || warned.has(message)) return;
  warned.add(message);
  console.warn(`[Stratum] ${message}`);
}

type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

const X = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);
const CHECK = (
  <svg className="tag-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
const textOf = (children: ReactNode, fallback: string) => (typeof children === "string" || typeof children === "number" ? String(children) : fallback);
const toneClass = (tone: Tone) => tone !== "neutral" && `tag-${tone}`;

export interface TagProps extends Omit<ComponentProps<"span">, "onSelect"> {
  /** Colour, as Badge: neutral (default), accent, success, warning, danger. */
  tone?: Tone;
  /** A leading icon (decorative). */
  icon?: ReactNode;
  size?: "md" | "sm";
  /** Adds a remove (×) button that calls this. Not with `selected` (a selectable tag is a button): warns in development. */
  onRemove?: () => void;
  /** Name of the remove button. Default: "<text> 삭제" / "Remove <text>" for a text tag, "삭제" / "Remove" otherwise. */
  removeLabel?: string;
  /**
   * Selectable: the tag is a toggle button (`aria-pressed`) and shows a tick when on. A selectable tag has no remove
   * button (a button can't hold another); for chips that do both, use TagGroup.
   */
  selected?: boolean;
  defaultSelected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  disabled?: boolean;
}

/**
 * A chip: a short label, keyword or filter. Static by default; with `onRemove` it gets a remove button, and with
 * `selected`/`defaultSelected`/`onSelectedChange` it becomes a toggle button. Looks like TagInput's chips.
 */
export function Tag({
  tone = "neutral", icon, size = "md", onRemove, removeLabel, selected: selectedProp, defaultSelected, onSelectedChange, disabled,
  className, children, ref, ...rest
}: TagProps) {
  const m = useMessages(tagMessages);
  const selectable = selectedProp !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined;
  if (selectable && onRemove)
    devWarn("Tag: a selectable tag can't also be removable (a button can't hold another button), so onRemove is ignored. For chips that do both, use TagGroup with selectionMode and onRemove.");
  const [selected, setSelected] = useControllable(selectedProp, !!defaultSelected, onSelectedChange);
  const classes = cx("tag", toneClass(tone), size === "sm" && "tag-sm", selectable && "tag-selectable", className);
  const label = (
    <>
      {selectable && selected && CHECK}
      {icon && <span className="tag-icon" aria-hidden="true">{icon}</span>}
      <span className="tag-label">{children}</span>
    </>
  );
  if (selectable)
    return (
      <button
        ref={ref as unknown as Ref<HTMLButtonElement>}
        type="button"
        className={classes}
        aria-pressed={selected}
        disabled={disabled}
        {...(rest as ComponentProps<"button">)}
        onClick={(e) => {
          (rest as ComponentProps<"button">).onClick?.(e);
          if (!e.defaultPrevented) setSelected(!selected);
        }}
      >
        {label}
      </button>
    );
  const name = removeLabel ?? (typeof children === "string" || typeof children === "number" ? m.remove(String(children)) : m.removeUnnamed);
  return (
    <span ref={ref} className={classes} data-disabled={disabled || undefined} {...rest}>
      {label}
      {onRemove && (
        <button type="button" className="tag-remove" aria-label={name} title={name} disabled={disabled} onClick={onRemove}>
          {X}
        </button>
      )}
    </span>
  );
}

interface GroupContext {
  mode: "none" | "single" | "multiple";
  selected: string[];
  active: string | undefined;
  size: "md" | "sm";
  disabled: boolean;
  removable: boolean;
  removeLabel: (text: string) => string;
  toggle: (value: string) => void;
  remove: (value: string, row: HTMLElement) => void;
  focusOn: (value: string) => void;
}
const Ctx = createContext<GroupContext | null>(null);

export interface TagGroupProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Accessible name of the group (unless aria-labelledby is given). */
  label?: string;
  /** none (default): tags are only shown (and removed). single: one at most. multiple: any number. */
  selectionMode?: "none" | "single" | "multiple";
  /** Selected values (single mode too: an array of at most one). */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /**
   * Makes tags removable: each gets a remove button, and Delete/Backspace removes the focused one. Called with the
   * tag's value; remove it from your items to take it away, at once or later (after a server call): focus then moves to
   * the next tag and the removal is announced.
   */
  onRemove?: (value: string) => void;
  /** Name of each remove button. */
  removeLabel?: (text: string) => string;
  /** Polite announcement after a removal. "" says nothing. */
  removedMessage?: (text: string) => string;
  /** Shown when there are no tags. */
  emptyLabel?: ReactNode;
  size?: "md" | "sm";
  disabled?: boolean;
}

type Item = { value: string; disabled?: boolean; text: string };
/** The items, from the children: TagGroup.Item elements, directly or in arrays and fragments. */
function collect(children: ReactNode, out: Item[] = []): Item[] {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    const p = c.props as { value?: unknown; disabled?: boolean; children?: ReactNode; textValue?: string };
    if (c.type === Fragment) collect(p.children, out);
    else if (typeof p.value === "string") out.push({ value: p.value, disabled: p.disabled, text: p.textValue ?? textOf(p.children, p.value) });
  });
  return out;
}

const rowsOf = (root: HTMLElement | null) => [...(root?.querySelectorAll<HTMLElement>(':scope > [role="row"][data-value]') ?? [])];
const enabled = (rows: HTMLElement[]) => rows.filter((r) => r.getAttribute("aria-disabled") !== "true");

/** A removal asked for and not yet seen through: where everything stood, for the slide and the fade once the row goes. */
interface Pending { text: string; rects: Map<string, DOMRect>; ghost: HTMLElement | null; left: number; top: number; focus: number | null }
const measure = (row: HTMLElement, rows: HTMLElement[], text: string, focused: boolean): Pending => ({
  text,
  rects: new Map(rows.map((r) => [r.dataset.value!, r.getBoundingClientRect()])),
  ghost: reducedMotion() ? null : (row.cloneNode(true) as HTMLElement),
  left: row.offsetLeft,
  top: row.offsetTop,
  // Focus follows only when it was on (or in) the tag going away; it then lands on the tag that takes its place.
  focus: focused ? enabled(rows).indexOf(row) : null,
});

/**
 * A set of tags you move through with the arrow keys (one Tab stop), select (Space/Enter or a click) and remove
 * (Delete/Backspace or the × button), after the React Aria TagGroup: a `grid` whose rows are the tags. ←/→ follow the
 * writing direction, ↑/↓ also step, Home/End go to the ends. A removed tag fades out while the rest slide into place.
 */
function TagGroupRoot(props: TagGroupProps) {
  const m = useMessages(tagMessages);
  const {
    label = m.group, selectionMode = "none", value, defaultValue = [], onValueChange, onRemove, removeLabel = m.remove,
    removedMessage = m.removed, emptyLabel = m.empty, size = "md", disabled = false, className, children, onKeyDown, ref, ...rest
  } = props;
  const [selected, setSelected] = useControllable(value, defaultValue, onValueChange);
  const items = collect(children);
  const [focused, setFocused] = useState<string | undefined>();
  const usable = items.filter((i) => !i.disabled && !disabled);
  // The Tab stop: the tag last focused, else the first selected one, else the first.
  const active = usable.find((i) => i.value === focused)?.value ?? usable.find((i) => selected.includes(i.value))?.value ?? usable[0]?.value;
  const self = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState({ text: "", n: 0 });
  const [, rerender] = useState(0);
  const pending = useRef(new Map<string, Pending>());

  const toggle = (v: string) => {
    if (selectionMode === "none") return;
    if (selectionMode === "single") setSelected(selected.includes(v) ? [] : [v]);
    else setSelected(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  };

  const remove = (v: string, row: HTMLElement) => {
    if (!onRemove) return;
    pending.current.set(v, measure(row, rowsOf(self.current), items.find((i) => i.value === v)?.text ?? v, row.contains(document.activeElement)));
    rerender((n) => n + 1);
    onRemove(v);
  };

  // A removal is seen through when its row goes: in the same render as onRemove, or later (a parent that waits for the
  // server). Until then it is measured again after every render, so the slide, the fade and the focus start from where
  // things stand when it goes; one the parent keeps is simply never seen through.
  useLayoutEffect(() => {
    const waiting = pending.current;
    if (!waiting.size) return;
    const root = self.current;
    const rows = rowsOf(root);
    const gone: Pending[] = [];
    for (const [v, p] of waiting) {
      const row = rows.find((r) => r.dataset.value === v);
      if (!row) {
        waiting.delete(v);
        gone.push(p);
      } else waiting.set(v, measure(row, rows, p.text, p.focus !== null && row.contains(document.activeElement)));
    }
    if (!gone.length) return;
    const message = gone.map((p) => removedMessage(p.text)).filter(Boolean).join(", ");
    if (message) setSaid((s) => ({ text: message, n: s.n + 1 }));
    // The rest slide from where they stood (FLIP); the removed one fades out on a copy where it was.
    const before = gone.at(-1)!.rects;
    if (!reducedMotion()) for (const r of rows) {
      const was = before.get(r.dataset.value!);
      if (!was) continue;
      const now = r.getBoundingClientRect();
      const dx = was.left - now.left, dy = was.top - now.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
        animateOnce(r, "flip", [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: duration("--dur"), easing: easing("--ease-out") });
    }
    for (const p of gone) {
      const g = p.ghost;
      if (!g || !ghosts.current || typeof g.animate !== "function") continue;
      g.removeAttribute("role");
      g.removeAttribute("tabindex");
      g.removeAttribute("id");
      g.style.left = `${p.left}px`;
      g.style.top = `${p.top}px`;
      ghosts.current.append(g);
      const a = g.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], { duration: duration("--dur-fast"), easing: easing("--ease-in"), fill: "forwards" });
      a.finished.then(() => g.remove(), () => g.remove());
    }
    // Only when the focus went with the row (it fell to the page): focus the user has since moved stays where it is.
    const at = gone.find((p) => p.focus !== null)?.focus;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (at != null && lost) {
      const left = enabled(rows);
      (left[Math.min(at, left.length - 1)] ?? root)?.focus();
    }
  });

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    const row = e.target as HTMLElement;
    if (e.defaultPrevented || row.getAttribute("role") !== "row" || !row.dataset.value) return;
    const rows = enabled(rowsOf(self.current));
    const i = rows.indexOf(row);
    const step = inlineStep(e.key, row) || (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0);
    const go = (to: HTMLElement | undefined) => {
      e.preventDefault();
      to?.focus();
    };
    if (step) go(rows[Math.min(rows.length - 1, Math.max(0, i + step))]);
    else if (e.key === "Home") go(rows[0]);
    else if (e.key === "End") go(rows.at(-1));
    else if ((e.key === " " || e.key === "Enter") && selectionMode !== "none" && i >= 0) {
      e.preventDefault();
      toggle(row.dataset.value);
    } else if ((e.key === "Delete" || e.key === "Backspace") && onRemove && i >= 0) {
      e.preventDefault();
      remove(row.dataset.value, row);
    }
  };

  const ctx: GroupContext = {
    mode: selectionMode,
    selected,
    active,
    size,
    disabled,
    removable: !!onRemove,
    removeLabel,
    toggle,
    remove,
    focusOn: setFocused,
  };
  const merged = useMergedRefs(self, ref);
  return (
    <>
      <div
        ref={merged}
        role="grid"
        aria-label={rest["aria-labelledby"] ? undefined : label}
        aria-multiselectable={selectionMode === "multiple" || undefined}
        aria-disabled={disabled || undefined}
        className={cx("tag-group", className)}
        data-selection={selectionMode !== "none" ? selectionMode : undefined}
        // With no tags left, the group itself takes focus (from a removal), so it doesn't fall to the page.
        tabIndex={items.length ? undefined : -1}
        onKeyDown={onKey}
        {...rest}
      >
        <Ctx.Provider value={ctx}>{children}</Ctx.Provider>
        {!items.length && emptyLabel != null && (
          <div role="row" className="tag-group-empty"><div role="gridcell">{emptyLabel}</div></div>
        )}
        <div ref={ghosts} className="tag-ghosts" aria-hidden="true" inert />
      </div>
      <span role="status" className="tag-group-status"><span key={said.n}>{said.text}</span></span>
    </>
  );
}

export interface TagGroupItemProps extends Omit<ComponentProps<"div">, "children"> {
  value: string;
  children: ReactNode;
  /** Plain text of the tag, for the remove button's name and announcements when the children aren't plain text. */
  textValue?: string;
  tone?: Tone;
  icon?: ReactNode;
  /** Skipped by the arrow keys; can't be selected or removed. */
  disabled?: boolean;
}

/** One tag in a TagGroup (a grid row with one cell). */
export function TagGroupItem({ value, textValue, tone = "neutral", icon, disabled, className, children, onClick, onFocus, onMouseDown, ...rest }: TagGroupItemProps) {
  const g = useContext(Ctx);
  if (!g) throw new Error("TagGroup.Item must be inside a TagGroup.");
  const off = !!disabled || g.disabled;
  const on = g.selected.includes(value);
  const text = textValue ?? textOf(children, value);
  return (
    <div
      role="row"
      className={cx("tag", toneClass(tone), g.size === "sm" && "tag-sm", className)}
      data-value={value}
      tabIndex={!off && g.active === value ? 0 : -1}
      aria-selected={g.mode !== "none" ? on : undefined}
      aria-disabled={off || undefined}
      onFocus={(e) => {
        onFocus?.(e);
        if (!off && e.target === e.currentTarget) g.focusOn(value);
      }}
      // A disabled tag doesn't take focus from a click either (the arrow keys skip it).
      onMouseDown={(e) => {
        onMouseDown?.(e);
        if (off) e.preventDefault();
      }}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && !off) g.toggle(value);
      }}
      {...rest}
    >
      <div role="gridcell" className="tag-cell">
        {g.mode !== "none" && on && CHECK}
        {icon && <span className="tag-icon" aria-hidden="true">{icon}</span>}
        <span className="tag-label">{children}</span>
        {g.removable && (
          <button
            type="button"
            className="tag-remove"
            tabIndex={-1}
            aria-label={g.removeLabel(text)}
            title={g.removeLabel(text)}
            disabled={off}
            // A press keeps focus where it is (the button is not a Tab stop; Delete removes from the keyboard).
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              g.remove(value, e.currentTarget.closest<HTMLElement>('[role="row"]')!);
            }}
          >
            {X}
          </button>
        )}
      </div>
    </div>
  );
}

export const TagGroup = Object.assign(TagGroupRoot, { Item: TagGroupItem });
