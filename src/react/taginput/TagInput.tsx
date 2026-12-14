import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { useListbox } from "../combobox/listbox.js";
import { matchQuery } from "../combobox/match.js";
import { Reveal, shake, useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { inlineStep } from "../internal/direction.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { tagInputMessages } from "./messages.js";

export interface TagInputProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "size" | "type" | "children" | "prefix" | "required"> {
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (tags: string[]) => void;
  /** Offered as you type (a combobox list): ↓/↑ pick one, Enter adds it. Typed text can still be added as it is. */
  suggestions?: string[];
  /** Asks for at least one tag (the field is invalid without one). */
  required?: boolean;
  requiredMessage?: string;
  /** Name of each chip's remove button. */
  removeLabel?: (tag: string) => string;
  /** Polite announcements. */
  addedMessage?: (tags: string[]) => string;
  removedMessage?: (tag: string) => string;
  duplicateMessage?: (tag: string) => string;
  /** Name of the chip list. */
  listLabel?: string;
  /** The polite announcement of how many suggestions match; "" says nothing. */
  statusLabel?: (count: number) => string;
  /** Most chips. At the limit the input turns read-only (Backspace and the chips still work) and a note under it says why.
      `readOnly` itself is different: the tags can be neither added nor removed. */
  max?: number;
  maxMessage?: (max: number) => string;
  /** Checks each new value: a string is why it is refused. The reason shows under the box like a Field error, the box
      shakes and the text stays in the input to be fixed. Typed, pasted and picked values are all checked. */
  validate?: (value: string) => string | true;
  size?: "md" | "sm";
}

const X = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);
const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
const SPLIT = /[,\n\t]/;
const separators = (s: string) => s.split(SPLIT).length - 1;

/**
 * Several values typed as chips. Enter or a comma adds (a pasted list adds every item), Backspace in the empty input
 * removes the last chip, ← from the start of the input walks into the chips; on a chip ←/→, Home/End move, Backspace/Delete
 * remove, Escape goes back to the input. A duplicate isn't added: its chip shakes. Chips pop in and fade out while the
 * others slide into place. `name` submits one hidden input per tag.
 */
export function TagInput(props: TagInputProps) {
  const m = useMessages(tagInputMessages);
  const {
    value: valueProp, defaultValue = [], onValueChange, suggestions, required, requiredMessage = m.required,
    removeLabel = m.remove, addedMessage = m.added, removedMessage = m.removed,
    duplicateMessage = m.duplicate, listLabel = m.list, statusLabel = m.status, size = "md",
    max, maxMessage = m.max, validate,
    name, form, className, style, onKeyDown, onPaste, onBlur, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, required });
  // Read-only shows the tags but changes none (the browser already blocks typing).
  const readOnly = !!rest.readOnly;
  // What a native form reset goes back to: the tags it mounted with (a controlled one's too).
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [tags, setTags] = useControllable(valueProp, initial, onValueChange);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const full = max != null && tags.length >= max;
  // Read-only at the limit, unless refused text waits in the input: that can still be edited or cleared.
  const locked = full && !text;
  const uid = useId();
  const errorId = `${uid}e`, maxId = `${uid}m`;
  // Each announcement is a new node (keyed), so the same message twice is read twice.
  const [said, setSaid] = useState({ text: "", n: 0 });
  const say = (text: string) => setSaid((s) => ({ text, n: s.n + 1 }));
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLUListElement>(null);
  const focusAfter = useRef<number | "input" | null>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const changed = useRef(false);
  // The chips the last commit showed: only a chip that wasn't there pops in (data-enter), so a page load or a
  // Suspense retry doesn't pop every chip (an effect-set "ready" flag can land before the first style pass).
  const lastChips = useRef<Set<string> | null>(null);
  useEffect(() => void (lastChips.current = new Set(tags)));

  const chip = (tag: string) => box.current?.querySelector<HTMLElement>(`.tag-input-list > [data-tag="${CSS.escape(tag)}"]`);
  const chips = () => [...(box.current?.querySelectorAll<HTMLElement>(".tag-input-list .tag-remove") ?? [])];
  // Where every chip stands now, so the layout effect can slide them from there after the change (FLIP).
  const snapshot = () => {
    if (reducedMotion() || !box.current) return;
    before.current = new Map([...box.current.querySelectorAll<HTMLElement>(".tag-input-list > .tag")].map((el) => [el.dataset.tag!, el.getBoundingClientRect()]));
  };
  const update = (next: string[]) => {
    snapshot();
    changed.current = true;
    setTags(next);
  };

  /** Adds the non-empty, new, valid ones up to `max`; returns the refused ones (invalid or over the limit), which stay in the input. */
  const add = (raw: string[]) => {
    const next = [...tags];
    const added: string[] = [];
    const kept: string[] = [];
    let dup: string | undefined, reason: string | undefined, over = false;
    for (const r of raw) {
      const t = r.trim();
      if (!t) continue;
      const hit = next.find((x) => same(x, t));
      const verdict = hit ? true : (validate?.(t) ?? true);
      if (hit) dup = hit;
      else if (verdict !== true) (kept.push(t), (reason ??= verdict));
      else if (max != null && next.length >= max) (kept.push(t), (over = true));
      else {
        next.push(t);
        added.push(t);
      }
    }
    setError(reason ?? "");
    if (added.length) update(next);
    if (reason !== undefined || over) shake(box.current);
    else if (dup !== undefined && !added.length) shake(chip(dup));
    // The reason is read out by its own alert row; the rest goes through the status line.
    const nowFull = max != null && next.length >= max && (over || added.length > 0);
    const note = [added.length ? addedMessage(added) : !reason && dup !== undefined ? duplicateMessage(dup) : "", nowFull ? maxMessage(max!) : ""].filter(Boolean).join(". ");
    if (note) say(note);
    return kept;
  };

  const remove = (i: number, then: number | "input") => {
    const tag = tags[i];
    const el = chip(tag);
    // The removed chip fades out from where it stood, on a copy outside React's list.
    if (el && ghosts.current && !reducedMotion()) {
      const g = el.cloneNode(true) as HTMLElement;
      g.style.left = `${el.offsetLeft}px`;
      g.style.top = `${el.offsetTop}px`;
      ghosts.current.append(g);
      const a = g.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], { duration: duration("--dur-fast"), easing: easing("--ease-in"), fill: "forwards" });
      a.finished.then(() => g.remove(), () => g.remove());
    }
    focusAfter.current = then;
    update(tags.filter((_, j) => j !== i));
    say(removedMessage(tag));
  };

  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (was && box.current)
      for (const el of box.current.querySelectorAll<HTMLElement>(".tag-input-list > .tag")) {
        const r = was.get(el.dataset.tag!);
        if (!r) continue;
        const now = el.getBoundingClientRect();
        const dx = r.left - now.left, dy = r.top - now.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
          animateOnce(el, "flip", [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: duration("--dur"), easing: easing("--ease-out") });
      }
    const f = focusAfter.current;
    focusAfter.current = null;
    if (f === "input") input.current?.focus();
    else if (f !== null) (chips()[f] ?? input.current)?.focus();
    input.current?.setCustomValidity(field.required && !tags.length ? requiredMessage : "");
    // A change of tags is an `input` on the form, so form-level listeners (a Field, a SaveBar) see it.
    if (changed.current) {
      changed.current = false;
      input.current?.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  // A native form reset puts back the first tags (onValueChange says so when controlled) and clears the text and the error.
  useFormReset(input, () => {
    if (tags.length !== initial.length || tags.some((t, i) => t !== initial[i])) update(initial);
    setText("");
    setError("");
  });

  const shown = suggestions && text.trim() ? suggestions.filter((s) => !tags.some((t) => same(t, s)) && matchQuery(s, text)).map((s) => ({ value: s, label: s })) : [];
  const lb = useListbox({
    options: shown,
    selected: () => false,
    onPick: (o) => {
      if (!add([o.value]).length) setText("");
      lb.hide();
    },
    autoActivate: false,
    loadingLabel: null,
    emptyLabel: null,
    statusLabel,
    labelledBy: rest["aria-labelledby"] ?? ctx?.labelId,
    label: rest["aria-label"],
  });

  const inputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    // A key that ends a Hangul syllable belongs to the IME (Safari reports it as keyCode 229 instead of isComposing).
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (suggestions) lb.keyDown(e);
    if (e.defaultPrevented) return;
    const el = e.currentTarget;
    const atStart = el.selectionStart === 0 && el.selectionEnd === 0;
    if (e.key === "Enter" && text.trim()) {
      e.preventDefault();
      // Split too: refused items from a pasted list wait here, comma-joined.
      setText(add(text.split(SPLIT)).join(", "));
    } else if (locked && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      shake(box.current); // read-only at the limit: a typed character says so
    } else if (e.key === "Backspace" && !text && tags.length && !readOnly) {
      e.preventDefault();
      remove(tags.length - 1, "input");
    } else if (inlineStep(e.key, el) < 0 && atStart && tags.length) {
      // Toward the start (← in LTR, → in RTL) from the start of the text: onto the chips before it.
      e.preventDefault();
      chips().at(-1)?.focus();
    }
  };

  const chipKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = tags.length - 1;
    const to = (j: number | "input") => {
      e.preventDefault();
      if (j === "input" || j > last) input.current?.focus();
      else chips()[Math.max(0, j)]?.focus();
    };
    const step = inlineStep(e.key, e.currentTarget); // ←/→ mirrored in RTL, where the chips run right to left
    if (step) to(i + step);
    else if (e.key === "Home") to(0);
    else if (e.key === "End" || e.key === "Escape") to("input");
    else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      // Backspace lands on the chip before, Delete on the one after (the input past either end).
      const back = e.key === "Backspace";
      remove(i, back ? (i > 0 ? i - 1 : last > 0 ? 0 : "input") : i < last ? i : "input");
    }
  };

  const inputRef = useMergedRefs(input, ref);
  const boxRef = useMergedRefs(box, lb.anchor);
  return (
    <>
      <div
        ref={boxRef}
        className={cx("field-control field-box tag-input", size === "sm" && "control-sm", className)}
        style={style}
        onMouseDown={(e) => {
          if ((e.target as Element).closest("input, button")) return;
          e.preventDefault();
          input.current?.focus();
        }}
      >
        {tags.length > 0 && (
          <ul className="tag-input-list" aria-label={listLabel}>
            {tags.map((t, i) => (
              <li key={t} className="tag" data-tag={t} data-enter={(lastChips.current && !lastChips.current.has(t)) || undefined}>
                <span className="tag-label">{t}</span>
                <button
                  type="button"
                  className="tag-remove"
                  tabIndex={-1}
                  aria-label={removeLabel(t)}
                  title={removeLabel(t)}
                  disabled={field.disabled || readOnly}
                  // A press keeps focus where it is, so a click doesn't pull focus off the input first.
                  onMouseDown={(e) => e.preventDefault()}
                  onKeyDown={(e) => chipKey(e, i)}
                  // A keyboard or assistive-technology click (no pointer) lands on the next chip; a pointer click on the input.
                  onClick={(e) => remove(i, e.detail === 0 && i < tags.length - 1 ? i : "input")}
                >
                  {X}
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          type="text"
          className="field-input"
          autoComplete="off"
          enterKeyHint="enter"
          {...rest}
          {...(suggestions ? lb.inputProps : {})}
          {...field}
          // In the form the tags go to (a `form` attribute too), for its reset and the `required` check; it has no name.
          form={form}
          required={undefined}
          aria-required={field.required || undefined}
          ref={inputRef}
          readOnly={locked || readOnly}
          aria-invalid={error ? true : field["aria-invalid"]}
          aria-describedby={cx(field["aria-describedby"], error && errorId, full && maxId) || undefined}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setError("");
            // A comma ends a tag (typed, or the last key of an IME syllable); what follows stays in the input, after any refused part.
            // Only a new one: refused items wait here comma-joined, and editing them must not check (and add) them on each key.
            if (separators(v) > separators(text)) {
              const parts = v.split(SPLIT);
              const tail = parts.pop()!.trimStart();
              setText([...add(parts), tail].filter(Boolean).join(", "));
            } else setText(v);
            if (suggestions) {
              lb.reset();
              lb.show();
            }
          }}
          onPaste={(e) => {
            onPaste?.(e);
            const pasted = e.clipboardData.getData("text");
            if (e.defaultPrevented || readOnly || !SPLIT.test(pasted)) return;
            e.preventDefault();
            // shortcut: the paste goes after the text already typed, not at the caret; fine for lists pasted into an empty box.
            setText(add((text + pasted).split(SPLIT)).join(", "));
          }}
          onKeyDown={inputKey}
          onBlur={(e) => {
            onBlur?.(e);
            lb.hide();
          }}
        />
        <ul ref={ghosts} className="tag-ghosts" aria-hidden />
      </div>
      {validate && <Reveal open={!!error} tone="danger" id={errorId} role="alert">{error}</Reveal>}
      {max != null && <Reveal open={full} id={maxId}>{maxMessage(max)}</Reveal>}
      {name && tags.map((t) => <input key={t} type="hidden" name={name} form={form} value={t} disabled={field.disabled} />)}
      {suggestions && lb.panel}
      <span role="status" className="combobox-status"><span key={said.n}>{said.text}</span> {lb.status}</span>
    </>
  );
}
