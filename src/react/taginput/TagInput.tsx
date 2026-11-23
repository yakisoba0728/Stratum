import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { useListbox } from "../combobox/listbox.js";
import { matchQuery } from "../combobox/match.js";
import { shake, useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { mergeRefs } from "../internal/refs.js";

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
  size?: "md" | "sm";
}

const X = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);
const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
const SPLIT = /[,\n\t]/;

/**
 * Several values typed as chips. Enter or a comma adds (a pasted list adds every item), Backspace in the empty input
 * removes the last chip, ← from the start of the input walks into the chips; on a chip ←/→, Home/End move, Backspace/Delete
 * remove, Escape goes back to the input. A duplicate isn't added: its chip shakes. Chips pop in and fade out while the
 * others slide into place. `name` submits one hidden input per tag.
 */
export function TagInput({
  value: valueProp, defaultValue = [], onValueChange, suggestions, required, requiredMessage = "하나 이상 입력하세요.",
  removeLabel = (t) => `${t} 삭제`, addedMessage = (t) => `${t.join(", ")} 추가함`, removedMessage = (t) => `${t} 삭제함`,
  duplicateMessage = (t) => `${t}은(는) 이미 있습니다`, listLabel = "입력한 항목", size = "md",
  name, form, className, style, onKeyDown, onPaste, onBlur, ref, ...rest
}: TagInputProps) {
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, required });
  const [tags, setTags] = useControllable(valueProp, defaultValue, onValueChange);
  const [text, setText] = useState("");
  // Each announcement is a new node (keyed), so the same message twice is read twice.
  const [said, setSaid] = useState({ text: "", n: 0 });
  const say = (text: string) => setSaid((s) => ({ text, n: s.n + 1 }));
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLUListElement>(null);
  const focusAfter = useRef<number | "input" | null>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const changed = useRef(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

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

  /** Adds the non-empty, new ones; true when the input should be emptied. */
  const add = (raw: string[]) => {
    const next = [...tags];
    const added: string[] = [];
    let dup: string | undefined;
    for (const r of raw) {
      const t = r.trim();
      if (!t) continue;
      const hit = next.find((x) => same(x, t));
      if (hit) dup = hit;
      else {
        next.push(t);
        added.push(t);
      }
    }
    if (added.length) {
      update(next);
      say(addedMessage(added));
    } else if (dup !== undefined) {
      shake(chip(dup));
      say(duplicateMessage(dup));
    }
    return added.length > 0 || dup !== undefined;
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

  const shown = suggestions && text.trim() ? suggestions.filter((s) => !tags.some((t) => same(t, s)) && matchQuery(s, text)).map((s) => ({ value: s, label: s })) : [];
  const lb = useListbox({
    options: shown,
    selected: () => false,
    onPick: (o) => {
      if (add([o.value])) setText("");
      lb.hide();
    },
    autoActivate: false,
    loadingLabel: null,
    emptyLabel: null,
    statusLabel: (n) => (n ? `제안 ${n}개` : ""),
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
      if (add([text])) setText("");
    } else if (e.key === "Backspace" && !text && tags.length) {
      e.preventDefault();
      remove(tags.length - 1, "input");
    } else if (e.key === "ArrowLeft" && atStart && tags.length) {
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
    if (e.key === "ArrowLeft") to(i - 1);
    else if (e.key === "ArrowRight") to(i + 1);
    else if (e.key === "Home") to(0);
    else if (e.key === "End" || e.key === "Escape") to("input");
    else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      // Backspace lands on the chip before, Delete on the one after (the input past either end).
      const back = e.key === "Backspace";
      remove(i, back ? (i > 0 ? i - 1 : last > 0 ? 0 : "input") : i < last ? i : "input");
    }
  };

  return (
    <>
      <div
        ref={mergeRefs(box, lb.anchor)}
        className={cx("field-control field-box tag-input", size === "sm" && "control-sm", className)}
        style={style}
        data-ready={ready || undefined}
        onMouseDown={(e) => {
          if ((e.target as Element).closest("input, button")) return;
          e.preventDefault();
          input.current?.focus();
        }}
      >
        {tags.length > 0 && (
          <ul className="tag-input-list" aria-label={listLabel}>
            {tags.map((t, i) => (
              <li key={t} className="tag" data-tag={t}>
                <span className="tag-label">{t}</span>
                <button
                  type="button"
                  className="tag-remove"
                  tabIndex={-1}
                  aria-label={removeLabel(t)}
                  title={removeLabel(t)}
                  disabled={field.disabled}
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
          required={undefined}
          aria-required={field.required || undefined}
          ref={mergeRefs(input, ref)}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            // A comma ends a tag (typed, or the last key of an IME syllable); what follows stays in the input.
            if (SPLIT.test(v)) {
              const parts = v.split(SPLIT);
              const tail = parts.pop()!;
              add(parts);
              setText(tail.trimStart());
            } else setText(v);
            if (suggestions) {
              lb.reset();
              lb.show();
            }
          }}
          onPaste={(e) => {
            onPaste?.(e);
            const pasted = e.clipboardData.getData("text");
            if (e.defaultPrevented || !SPLIT.test(pasted)) return;
            e.preventDefault();
            // shortcut: the paste goes after the text already typed, not at the caret; fine for lists pasted into an empty box.
            add((text + pasted).split(SPLIT));
            setText("");
          }}
          onKeyDown={inputKey}
          onBlur={(e) => {
            onBlur?.(e);
            lb.hide();
          }}
        />
        <ul ref={ghosts} className="tag-ghosts" aria-hidden />
      </div>
      {name && tags.map((t) => <input key={t} type="hidden" name={name} form={form} value={t} disabled={field.disabled} />)}
      {suggestions && lb.panel}
      <span role="status" className="combobox-status"><span key={said.n}>{said.text}</span> {lb.status}</span>
    </>
  );
}
